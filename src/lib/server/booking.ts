import 'server-only';

import { ApiError } from './api';
import { FieldValue, db } from './firebase-admin';
import { appointmentsRef, listProfessionals, listServices, upsertCustomerByPhone } from './repository';
import { appointmentFromDoc } from './serialize';
import {
  combineProfessionalSlots,
  computeAvailableSlots,
  type Interval,
  overlaps,
  pickLeastBusyProfessional,
} from '../scheduling/availability';
import {
  addDays,
  daysBetween,
  formatTime,
  isValidDate,
  isValidTime,
  parseTime,
  todayInTimeZone,
  zonedTimeToUtc,
} from '../scheduling/time';
import { amountForKind, paymentReference } from '../payments';
import {
  BLOCKING_STATUSES,
  type Appointment,
  type AppointmentSource,
  type Payment,
  type PaymentKind,
  type PaymentMethod,
  type Professional,
  type Service,
  type Store,
} from '../types';
import { getVertical } from '../verticals';

/** Sentinel used by the public page for "no preference". */
export const ANY_PROFESSIONAL = 'any';

export interface DayAvailability {
  date: string;
  /** Every start time offered, across all eligible professionals. */
  slots: string[];
  /** Who can take each slot — lets the client show "with whom" if it wants. */
  bySlot: Record<string, string[]>;
}

interface BusyByProfessional {
  intervals: Record<string, Interval[]>;
  load: Record<string, number>;
}

/** Turns a day's appointments into busy intervals per professional. */
function busyFromAppointments(appointments: Appointment[]): BusyByProfessional {
  const intervals: Record<string, Interval[]> = {};
  const load: Record<string, number> = {};

  for (const appointment of appointments) {
    if (!BLOCKING_STATUSES.includes(appointment.status)) continue;
    if (!isValidTime(appointment.startTime) || !isValidTime(appointment.endTime)) continue;

    const start = parseTime(appointment.startTime);
    const end = parseTime(appointment.endTime);
    if (end <= start) continue;

    (intervals[appointment.professionalId] ??= []).push({ start, end });
    load[appointment.professionalId] = (load[appointment.professionalId] ?? 0) + 1;
  }

  return { intervals, load };
}

/** Professionals who are active and actually perform the given service. */
export function eligibleProfessionals(
  professionals: Professional[],
  serviceId: string,
): Professional[] {
  return professionals.filter(
    (pro) =>
      pro.active &&
      // An empty list means "does everything" — the sensible default for a
      // one-person shop that never touched the service assignment screen.
      (pro.serviceIds.length === 0 || pro.serviceIds.includes(serviceId)),
  );
}

async function appointmentsOn(storeId: string, date: string): Promise<Appointment[]> {
  const snapshot = await appointmentsRef(storeId).where('date', '==', date).get();
  return snapshot.docs.map((doc) => appointmentFromDoc(doc.id, doc.data()));
}

export interface AvailabilityQuery {
  store: Store;
  serviceId: string;
  /** A professional id, or ANY_PROFESSIONAL. */
  professionalId: string;
  date: string;
  now?: Date;
}

/** Everything the engine needs for a store, read once and reused per day. */
interface AvailabilityContext {
  service: Service;
  candidates: Professional[];
  /** Appointments grouped by date over the requested range. */
  byDate: Map<string, Appointment[]>;
}

async function loadAvailabilityContext(
  store: Store,
  serviceId: string,
  professionalId: string,
  from: string,
  to: string,
): Promise<AvailabilityContext | null> {
  const [services, professionals] = await Promise.all([
    listServices(store.id, { onlyActive: true }),
    listProfessionals(store.id, { onlyActive: true }),
  ]);

  const service = services.find((item) => item.id === serviceId);
  if (!service) {
    throw new ApiError(404, 'Serviço não encontrado ou indisponível.', 'service_not_found');
  }

  let candidates = eligibleProfessionals(professionals, service.id);
  if (professionalId !== ANY_PROFESSIONAL) {
    candidates = candidates.filter((pro) => pro.id === professionalId);
  }
  if (candidates.length === 0) return null;

  // One query for the whole range instead of one per day: a two-week strip on
  // the public page has to be a handful of reads, not a hundred.
  const snapshot = await appointmentsRef(store.id)
    .where('date', '>=', from)
    .where('date', '<=', to)
    .get();

  const byDate = new Map<string, Appointment[]>();
  for (const doc of snapshot.docs) {
    const appointment = appointmentFromDoc(doc.id, doc.data());
    byDate.set(appointment.date, [...(byDate.get(appointment.date) ?? []), appointment]);
  }

  return { service, candidates, byDate };
}

/** Runs the engine for one date against an already-loaded context. */
function availabilityForDate(
  store: Store,
  context: AvailabilityContext,
  date: string,
  now: Date,
): DayAvailability {
  const empty: DayAvailability = { date, slots: [], bySlot: {} };

  const today = todayInTimeZone(store.timezone, now);
  if (date < today) return empty;
  if (daysBetween(today, date) > store.bookingHorizonDays) return empty;

  const busy = busyFromAppointments(context.byDate.get(date) ?? []);

  const perProfessional = context.candidates.map((pro) => ({
    professionalId: pro.id,
    slots: computeAvailableSlots({
      date,
      timeZone: store.timezone,
      businessHours: store.businessHours,
      workingHours: pro.workingHours,
      serviceDurationMinutes: context.service.durationMinutes,
      busy: busy.intervals[pro.id] ?? [],
      slotIntervalMinutes: store.slotIntervalMinutes,
      minLeadTimeMinutes: store.minLeadTimeMinutes,
      now,
    }),
  }));

  const combined = combineProfessionalSlots(perProfessional);
  return { date, slots: combined.slots, bySlot: combined.bySlot };
}

export async function getDayAvailability(query: AvailabilityQuery): Promise<DayAvailability> {
  const { store, date } = query;
  const now = query.now ?? new Date();

  if (!isValidDate(date)) throw new ApiError(400, 'Data inválida.');

  const context = await loadAvailabilityContext(
    store,
    query.serviceId,
    query.professionalId,
    date,
    date,
  );
  if (!context) return { date, slots: [], bySlot: {} };

  return availabilityForDate(store, context, date, now);
}

/**
 * Availability for a stretch of days, used by the public page to grey out the
 * days with nothing free before the customer taps them.
 */
export async function getAvailabilityRange(
  query: Omit<AvailabilityQuery, 'date'> & { from: string; days: number },
): Promise<DayAvailability[]> {
  const now = query.now ?? new Date();

  if (!isValidDate(query.from)) throw new ApiError(400, 'Data inválida.');

  const days = Math.min(Math.max(1, Math.round(query.days) || 1), 31);
  const dates = Array.from({ length: days }, (_, index) => addDays(query.from, index));

  const context = await loadAvailabilityContext(
    query.store,
    query.serviceId,
    query.professionalId,
    dates[0],
    dates[dates.length - 1],
  );
  if (!context) return dates.map((date) => ({ date, slots: [], bySlot: {} }));

  return dates.map((date) => availabilityForDate(query.store, context, date, now));
}

export interface CreateAppointmentInput {
  store: Store;
  serviceId: string;
  professionalId: string;
  date: string;
  startTime: string;
  customer: { name: string; phone: string; email?: string | null };
  notes?: string;
  extraFields?: Record<string, string>;
  source: AppointmentSource;
  /** O que o checkout declarou ter sido pago. O valor é recalculado aqui. */
  payment?: { method: PaymentMethod; kind: PaymentKind } | null;
  /** The panel may book past the lead time and outside opening hours. */
  allowOutsideRules?: boolean;
  now?: Date;
}

export interface CreateAppointmentResult {
  appointment: Appointment;
  service: Service;
  professional: Professional;
}

/**
 * Books a slot.
 *
 * The overlap check and the write happen inside one Firestore transaction, so
 * two customers tapping the same 14:00 at the same moment cannot both get it —
 * the loser is retried by Firestore, sees the new appointment, and is told the
 * slot is gone.
 */
export async function createAppointment(
  input: CreateAppointmentInput,
): Promise<CreateAppointmentResult> {
  const { store } = input;
  const now = input.now ?? new Date();

  if (!isValidDate(input.date)) throw new ApiError(400, 'Data inválida.');
  if (!isValidTime(input.startTime)) throw new ApiError(400, 'Horário inválido.');

  const [services, professionals] = await Promise.all([
    listServices(store.id, { onlyActive: true }),
    listProfessionals(store.id, { onlyActive: true }),
  ]);

  const service = services.find((item) => item.id === input.serviceId);
  if (!service) {
    throw new ApiError(404, 'Serviço não encontrado ou indisponível.', 'service_not_found');
  }

  const candidates = eligibleProfessionals(professionals, service.id);
  if (candidates.length === 0) {
    const terms = getVertical(store.vertical).terms;
    throw new ApiError(
      409,
      `Nenhum ${terms.professional} disponível para este ${terms.service}.`,
      'no_professional',
    );
  }

  /*
   * Resolve who takes the booking and validate the slot in a single
   * availability pass. It is needed either to choose a professional for an
   * "any professional" request, or to check the slot for a named one — and
   * running it twice would double the reads on the hottest path in the app.
   */
  const needsAvailability =
    input.professionalId === ANY_PROFESSIONAL || !input.allowOutsideRules;

  const availability = needsAvailability
    ? await getDayAvailability({
        store,
        serviceId: service.id,
        professionalId: input.professionalId,
        date: input.date,
        now,
      })
    : null;

  let professional: Professional | undefined;

  if (input.professionalId === ANY_PROFESSIONAL) {
    const free = availability?.bySlot[input.startTime] ?? [];

    if (free.length === 0 && !input.allowOutsideRules) {
      throw new ApiError(409, 'Esse horário acabou de ser preenchido.', 'slot_taken');
    }

    // Spread the work: whoever is free with the lightest day takes it. When
    // the owner is forcing a booking outside the rules, everyone is eligible.
    const load = busyFromAppointments(await appointmentsOn(store.id, input.date)).load;
    const pool = free.length > 0 ? free : candidates.map((pro) => pro.id);
    const chosen = pickLeastBusyProfessional(pool, load);

    professional = candidates.find((pro) => pro.id === chosen);
  } else {
    professional = candidates.find((pro) => pro.id === input.professionalId);

    if (professional && availability && !availability.slots.includes(input.startTime)) {
      throw new ApiError(409, 'Esse horário não está mais disponível.', 'slot_taken');
    }
  }

  if (!professional) {
    throw new ApiError(404, 'Profissional não encontrado ou indisponível.', 'professional_not_found');
  }

  const startMinutes = parseTime(input.startTime);
  const endMinutes = startMinutes + service.durationMinutes;
  const endTime = formatTime(Math.min(endMinutes, 24 * 60));

  const customer = await upsertCustomerByPhone(store.id, input.customer);

  /*
   * O valor pago é derivado do preço e do percentual de sinal guardados aqui,
   * nunca do que o navegador enviou: senão bastaria adulterar a requisição
   * para "pagar" um sinal de um centavo.
   */
  const paidAmount = input.payment ? amountForKind(service, input.payment.kind) : 0;
  const payment: Payment | null =
    input.payment && paidAmount > 0
      ? {
          method: input.payment.method,
          kind: input.payment.kind,
          amount: paidAmount,
          total: service.price,
          status: 'pago',
          paidAt: new Date().toISOString(),
          reference: paymentReference(input.payment.method),
        }
      : null;

  const appointmentRef = appointmentsRef(store.id).doc();
  const payload = {
    customerId: customer.id,
    serviceId: service.id,
    professionalId: professional.id,
    customerName: customer.name,
    customerPhone: customer.phone,
    serviceName: service.name,
    professionalName: professional.name,
    servicePrice: service.price,
    date: input.date,
    startTime: input.startTime,
    endTime,
    startAt: zonedTimeToUtc(input.date, input.startTime, store.timezone),
    status: 'agendado' as const,
    notes: input.notes ?? '',
    extraFields: input.extraFields ?? {},
    createdAt: FieldValue.serverTimestamp(),
    source: input.source,
    confirmationSentAt: null,
    reminderSentAt: null,
    payment,
  };

  // Final, atomic guard against the double-booking race.
  await db().runTransaction(async (transaction) => {
    const sameDay = await transaction.get(
      appointmentsRef(store.id).where('date', '==', input.date),
    );

    const candidate: Interval = { start: startMinutes, end: endMinutes };
    for (const doc of sameDay.docs) {
      const existing = appointmentFromDoc(doc.id, doc.data());
      if (existing.professionalId !== professional.id) continue;
      if (!BLOCKING_STATUSES.includes(existing.status)) continue;
      if (!isValidTime(existing.startTime) || !isValidTime(existing.endTime)) continue;

      const taken: Interval = {
        start: parseTime(existing.startTime),
        end: parseTime(existing.endTime),
      };
      if (overlaps(candidate, taken)) {
        throw new ApiError(409, 'Esse horário acabou de ser preenchido.', 'slot_taken');
      }
    }

    transaction.create(appointmentRef, payload);
  });

  const appointment = appointmentFromDoc(appointmentRef.id, {
    ...payload,
    createdAt: new Date(),
    startAt: payload.startAt,
  });

  return { appointment, service, professional };
}

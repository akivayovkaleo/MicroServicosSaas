'use client';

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
  isValidTime,
  parseTime,
  todayInTimeZone,
} from '../scheduling/time';
import { onlyDigits } from '../format';
import { amountForKind, paymentReference } from '../payments';
import {
  BLOCKING_STATUSES,
  type Appointment,
  type AppointmentStatus,
  type Customer,
  type Payment,
  type PaymentKind,
  type PaymentMethod,
  type Professional,
  type Service,
  type Store,
} from '../types';
import {
  DEMO_OWNER_UID,
  seedAppointments,
  seedCustomers,
  seedProfessionals,
  seedServices,
  seedStore,
} from './seed';
import { demoId, readJson, writeJson } from './storage';

/**
 * Banco de dados do modo demonstração.
 *
 * Espelha as operações do repositório do servidor, mas guarda tudo no
 * localStorage. O motor de horários é literalmente o mesmo módulo puro que o
 * backend usa — é isso que garante que a demo e a produção nunca discordem
 * sobre qual horário está livre.
 */

interface DemoData {
  stores: Store[];
  services: Record<string, Service[]>;
  professionals: Record<string, Professional[]>;
  customers: Record<string, Customer[]>;
  appointments: Record<string, Appointment[]>;
}

const DATA_KEY = 'data';

function emptyData(): DemoData {
  return { stores: [], services: {}, professionals: {}, customers: {}, appointments: {} };
}

function seededData(): DemoData {
  const store = seedStore();
  return {
    stores: [store],
    services: { [store.id]: seedServices() },
    professionals: { [store.id]: seedProfessionals() },
    customers: { [store.id]: seedCustomers() },
    appointments: { [store.id]: seedAppointments() },
  };
}

let cache: DemoData | null = null;

function load(): DemoData {
  if (cache) return cache;

  const stored = readJson<DemoData | null>(DATA_KEY, null);
  cache = stored ?? seededData();
  if (!stored) writeJson(DATA_KEY, cache);
  return cache;
}

function save(data: DemoData): void {
  cache = data;
  writeJson(DATA_KEY, data);
}

/** Repõe o conjunto de demonstração, descartando o que o usuário mexeu. */
export function resetDemoData(): void {
  save(seededData());
}

/** Esquece o cache em memória, forçando releitura do navegador. */
export function invalidateDemoCache(): void {
  cache = null;
}

// ---------------------------------------------------------------- lojas

export function demoListStores(ownerUid: string): Store[] {
  return load().stores.filter((store) => store.ownerUid === ownerUid);
}

export function demoGetStore(storeId: string): Store | null {
  return load().stores.find((store) => store.id === storeId) ?? null;
}

export function demoGetStoreBySlug(slug: string): Store | null {
  return load().stores.find((store) => store.slug === slug) ?? null;
}

export function demoSlugTaken(slug: string, exceptStoreId?: string): boolean {
  return load().stores.some((store) => store.slug === slug && store.id !== exceptStoreId);
}

export function demoCreateStore(input: Omit<Store, 'id' | 'createdAt'>): Store {
  const data = load();
  const store: Store = { ...input, id: demoId('loja'), createdAt: new Date().toISOString() };

  data.stores.push(store);
  data.services[store.id] = [];
  data.professionals[store.id] = [];
  data.customers[store.id] = [];
  data.appointments[store.id] = [];
  save(data);

  return store;
}

export function demoUpdateStore(storeId: string, patch: Partial<Store>): Store {
  const data = load();
  const index = data.stores.findIndex((store) => store.id === storeId);
  if (index < 0) throw new Error('Estabelecimento não encontrado.');

  data.stores[index] = { ...data.stores[index], ...patch, id: storeId };
  save(data);
  return data.stores[index];
}

// ------------------------------------------------------- serviços/equipe

export function demoListServices(storeId: string, onlyActive = false): Service[] {
  const list = load().services[storeId] ?? [];
  return list
    .filter((service) => (onlyActive ? service.active : true))
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'pt-BR'));
}

export function demoSaveService(storeId: string, service: Service): Service {
  const data = load();
  const list = data.services[storeId] ?? [];
  const index = list.findIndex((entry) => entry.id === service.id);

  if (index >= 0) list[index] = service;
  else list.push({ ...service, id: service.id || demoId('svc') });

  data.services[storeId] = list;
  save(data);
  return index >= 0 ? list[index] : list[list.length - 1];
}

export function demoDeleteService(
  storeId: string,
  serviceId: string,
  timezone: string,
): { deleted: boolean } {
  const data = load();
  const today = todayInTimeZone(timezone);

  // Mesma regra do servidor: com agenda futura, desativa em vez de excluir.
  const hasFuture = (data.appointments[storeId] ?? []).some(
    (appointment) =>
      appointment.serviceId === serviceId &&
      appointment.date >= today &&
      appointment.status !== 'cancelado',
  );

  if (hasFuture) {
    data.services[storeId] = (data.services[storeId] ?? []).map((service) =>
      service.id === serviceId ? { ...service, active: false } : service,
    );
    save(data);
    return { deleted: false };
  }

  data.services[storeId] = (data.services[storeId] ?? []).filter(
    (service) => service.id !== serviceId,
  );
  data.professionals[storeId] = (data.professionals[storeId] ?? []).map((pro) => ({
    ...pro,
    serviceIds: pro.serviceIds.filter((id) => id !== serviceId),
  }));
  save(data);
  return { deleted: true };
}

export function demoListProfessionals(storeId: string, onlyActive = false): Professional[] {
  const list = load().professionals[storeId] ?? [];
  return list
    .filter((pro) => (onlyActive ? pro.active : true))
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'pt-BR'));
}

export function demoSaveProfessional(storeId: string, professional: Professional): Professional {
  const data = load();
  const list = data.professionals[storeId] ?? [];
  const index = list.findIndex((entry) => entry.id === professional.id);

  if (index >= 0) list[index] = professional;
  else list.push({ ...professional, id: professional.id || demoId('pro') });

  data.professionals[storeId] = list;
  save(data);
  return index >= 0 ? list[index] : list[list.length - 1];
}

export function demoDeleteProfessional(
  storeId: string,
  professionalId: string,
  timezone: string,
): { deleted: boolean } {
  const data = load();
  const today = todayInTimeZone(timezone);

  const hasFuture = (data.appointments[storeId] ?? []).some(
    (appointment) =>
      appointment.professionalId === professionalId &&
      appointment.date >= today &&
      appointment.status !== 'cancelado',
  );

  if (hasFuture) {
    data.professionals[storeId] = (data.professionals[storeId] ?? []).map((pro) =>
      pro.id === professionalId ? { ...pro, active: false } : pro,
    );
    save(data);
    return { deleted: false };
  }

  data.professionals[storeId] = (data.professionals[storeId] ?? []).filter(
    (pro) => pro.id !== professionalId,
  );
  save(data);
  return { deleted: true };
}

// ------------------------------------------------------------- clientes

export function demoListCustomers(storeId: string): Customer[] {
  return [...(load().customers[storeId] ?? [])].sort((a, b) =>
    a.name.localeCompare(b.name, 'pt-BR'),
  );
}

export function demoUpdateCustomer(
  storeId: string,
  customerId: string,
  patch: Partial<Customer>,
): Customer {
  const data = load();
  const list = data.customers[storeId] ?? [];
  const index = list.findIndex((customer) => customer.id === customerId);
  if (index < 0) throw new Error('Cliente não encontrado.');

  list[index] = { ...list[index], ...patch, id: customerId };
  data.customers[storeId] = list;
  save(data);
  return list[index];
}

export function demoUpsertCustomer(
  storeId: string,
  input: { name: string; phone: string; email?: string | null },
): Customer {
  const data = load();
  const list = data.customers[storeId] ?? [];
  const digits = onlyDigits(input.phone);

  const existing = list.find((customer) => onlyDigits(customer.phone) === digits);
  if (existing) {
    existing.name = input.name || existing.name;
    if (input.email) existing.email = input.email;
    data.customers[storeId] = list;
    save(data);
    return existing;
  }

  const customer: Customer = {
    id: demoId('cli'),
    name: input.name,
    phone: input.phone,
    email: input.email ?? null,
    notes: '',
    createdAt: new Date().toISOString(),
    lastVisit: null,
    blocked: false,
  };
  list.push(customer);
  data.customers[storeId] = list;
  save(data);
  return customer;
}

// --------------------------------------------------------- agendamentos

export function demoListAppointments(storeId: string, from: string, to: string): Appointment[] {
  return (load().appointments[storeId] ?? [])
    .filter((appointment) => appointment.date >= from && appointment.date <= to)
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
}

export function demoListAllAppointments(storeId: string): Appointment[] {
  return [...(load().appointments[storeId] ?? [])].sort((a, b) =>
    b.startAt.localeCompare(a.startAt),
  );
}

export function demoSetAppointmentStatus(
  storeId: string,
  appointmentId: string,
  status: AppointmentStatus,
): Appointment {
  const data = load();
  const list = data.appointments[storeId] ?? [];
  const index = list.findIndex((appointment) => appointment.id === appointmentId);
  if (index < 0) throw new Error('Agendamento não encontrado.');

  list[index] = { ...list[index], status };

  if (status === 'concluido') {
    const customers = data.customers[storeId] ?? [];
    const customer = customers.find((entry) => entry.id === list[index].customerId);
    if (customer) customer.lastVisit = list[index].startAt;
  }

  data.appointments[storeId] = list;
  save(data);
  return list[index];
}

export function demoDeleteAppointment(storeId: string, appointmentId: string): void {
  const data = load();
  data.appointments[storeId] = (data.appointments[storeId] ?? []).filter(
    (appointment) => appointment.id !== appointmentId,
  );
  save(data);
}

// ------------------------------------------------------- disponibilidade

function busyByProfessional(appointments: Appointment[]): {
  intervals: Record<string, Interval[]>;
  load: Record<string, number>;
} {
  const intervals: Record<string, Interval[]> = {};
  const counters: Record<string, number> = {};

  for (const appointment of appointments) {
    if (!BLOCKING_STATUSES.includes(appointment.status)) continue;
    if (!isValidTime(appointment.startTime) || !isValidTime(appointment.endTime)) continue;

    const start = parseTime(appointment.startTime);
    const end = parseTime(appointment.endTime);
    if (end <= start) continue;

    (intervals[appointment.professionalId] ??= []).push({ start, end });
    counters[appointment.professionalId] = (counters[appointment.professionalId] ?? 0) + 1;
  }

  return { intervals, load: counters };
}

export interface DemoDayAvailability {
  date: string;
  slots: string[];
  bySlot: Record<string, string[]>;
}

export function demoAvailability(input: {
  store: Store;
  serviceId: string;
  professionalId: string;
  from: string;
  days: number;
  now?: Date;
}): DemoDayAvailability[] {
  const now = input.now ?? new Date();
  const { store } = input;

  const service = demoListServices(store.id, true).find((entry) => entry.id === input.serviceId);
  const dates = Array.from({ length: Math.max(1, input.days) }, (_, index) =>
    addDays(input.from, index),
  );
  const empty = dates.map((date) => ({ date, slots: [], bySlot: {} }));
  if (!service) return empty;

  let candidates = demoListProfessionals(store.id, true).filter(
    (pro) => pro.serviceIds.length === 0 || pro.serviceIds.includes(service.id),
  );
  if (input.professionalId !== 'any') {
    candidates = candidates.filter((pro) => pro.id === input.professionalId);
  }
  if (candidates.length === 0) return empty;

  const all = load().appointments[store.id] ?? [];
  const today = todayInTimeZone(store.timezone, now);

  return dates.map((date) => {
    if (date < today || daysBetween(today, date) > store.bookingHorizonDays) {
      return { date, slots: [], bySlot: {} };
    }

    const busy = busyByProfessional(all.filter((appointment) => appointment.date === date));
    const perProfessional = candidates.map((pro) => ({
      professionalId: pro.id,
      slots: computeAvailableSlots({
        date,
        timeZone: store.timezone,
        businessHours: store.businessHours,
        workingHours: pro.workingHours,
        serviceDurationMinutes: service.durationMinutes,
        busy: busy.intervals[pro.id] ?? [],
        slotIntervalMinutes: store.slotIntervalMinutes,
        minLeadTimeMinutes: store.minLeadTimeMinutes,
        now,
      }),
    }));

    const combined = combineProfessionalSlots(perProfessional);
    return { date, slots: combined.slots, bySlot: combined.bySlot };
  });
}

export interface DemoBookingInput {
  store: Store;
  serviceId: string;
  professionalId: string;
  date: string;
  startTime: string;
  customer: { name: string; phone: string; email?: string | null };
  notes?: string;
  extraFields?: Record<string, string>;
  source: Appointment['source'];
  payment?: { method: PaymentMethod; kind: PaymentKind } | null;
  allowOutsideRules?: boolean;
  now?: Date;
}

export function demoCreateAppointment(input: DemoBookingInput): Appointment {
  const now = input.now ?? new Date();
  const { store } = input;

  const service = demoListServices(store.id, true).find((entry) => entry.id === input.serviceId);
  if (!service) throw new Error('Serviço não encontrado ou indisponível.');

  const eligible = demoListProfessionals(store.id, true).filter(
    (pro) => pro.serviceIds.length === 0 || pro.serviceIds.includes(service.id),
  );
  if (eligible.length === 0) throw new Error('Nenhum profissional disponível para este serviço.');

  const data = load();
  const sameDay = (data.appointments[store.id] ?? []).filter(
    (appointment) => appointment.date === input.date,
  );
  const busy = busyByProfessional(sameDay);

  let professional: Professional | undefined;

  if (input.professionalId === 'any') {
    const [availability] = demoAvailability({
      store,
      serviceId: service.id,
      professionalId: 'any',
      from: input.date,
      days: 1,
      now,
    });
    const free = availability.bySlot[input.startTime] ?? [];

    if (free.length === 0 && !input.allowOutsideRules) {
      throw new Error('Esse horário acabou de ser preenchido.');
    }
    const pool = free.length > 0 ? free : eligible.map((pro) => pro.id);
    const chosen = pickLeastBusyProfessional(pool, busy.load);
    professional = eligible.find((pro) => pro.id === chosen);
  } else {
    professional = eligible.find((pro) => pro.id === input.professionalId);

    if (professional && !input.allowOutsideRules) {
      const [availability] = demoAvailability({
        store,
        serviceId: service.id,
        professionalId: professional.id,
        from: input.date,
        days: 1,
        now,
      });
      if (!availability.slots.includes(input.startTime)) {
        throw new Error('Esse horário não está mais disponível.');
      }
    }
  }

  if (!professional) throw new Error('Profissional não encontrado ou indisponível.');

  const startMinutes = parseTime(input.startTime);
  const endMinutes = startMinutes + service.durationMinutes;

  // Mesmo com encaixe forçado, sobrepor outro atendimento nunca é permitido.
  const candidate: Interval = { start: startMinutes, end: endMinutes };
  const conflict = (busy.intervals[professional.id] ?? []).some((interval) =>
    overlaps(candidate, interval),
  );
  if (conflict) throw new Error('Esse horário acabou de ser preenchido.');

  const customer = demoUpsertCustomer(store.id, input.customer);

  const kind = input.payment?.kind ?? 'nenhum';
  const amount = amountForKind(service, kind);
  const payment: Payment | null =
    input.payment && amount > 0
      ? {
          method: input.payment.method,
          kind,
          amount,
          total: service.price,
          status: 'pago',
          paidAt: new Date().toISOString(),
          reference: paymentReference(input.payment.method),
        }
      : null;

  const appointment: Appointment = {
    id: demoId('apt'),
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
    endTime: formatTime(Math.min(endMinutes, 24 * 60)),
    startAt: new Date(`${input.date}T${input.startTime}:00`).toISOString(),
    status: 'agendado',
    notes: input.notes ?? '',
    extraFields: input.extraFields ?? {},
    createdAt: new Date().toISOString(),
    source: input.source,
    confirmationSentAt: new Date().toISOString(),
    reminderSentAt: null,
    payment,
  };

  const fresh = load();
  fresh.appointments[store.id] = [...(fresh.appointments[store.id] ?? []), appointment];
  save(fresh);

  return appointment;
}

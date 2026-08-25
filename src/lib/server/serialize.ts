import 'server-only';

import { Timestamp } from 'firebase-admin/firestore';

import { DEFAULT_BUSINESS_HOURS, DEFAULT_PRIMARY_COLOR, DEFAULT_TIMEZONE } from '../defaults';
import { clampPercent } from '../payments';
import type {
  Appointment,
  AppointmentSource,
  AppointmentStatus,
  BusinessHours,
  Customer,
  Payment,
  PaymentKind,
  PaymentMethod,
  PaymentStatus,
  Professional,
  Service,
  Store,
  StorePlan,
  TimeRange,
  Vertical,
} from '../types';
import { WEEKDAY_KEYS } from '../types';
import { isValidTime } from '../scheduling/time';

/**
 * Firestore documents cross the wire into React props, so everything is
 * normalised here into plain JSON with defensive defaults: a half-written
 * document from an older schema must render, not crash the page.
 */

type Data = Record<string, unknown>;

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function nullableStr(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function num(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function strArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

/** Timestamps, Dates and ISO strings all become an ISO string. */
export function isoOrNull(value: unknown): string | null {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string' && value.length > 0) return value;
  return null;
}

export function iso(value: unknown, fallback = new Date(0).toISOString()): string {
  return isoOrNull(value) ?? fallback;
}

export function businessHoursFrom(value: unknown): BusinessHours {
  if (!value || typeof value !== 'object') return DEFAULT_BUSINESS_HOURS();

  const source = value as Record<string, unknown>;
  const hours = {} as BusinessHours;

  for (const key of WEEKDAY_KEYS) {
    const raw = source[key];
    const ranges: TimeRange[] = [];

    if (Array.isArray(raw)) {
      for (const entry of raw) {
        if (!entry || typeof entry !== 'object') continue;
        const range = entry as Record<string, unknown>;
        const start = str(range.start);
        const end = str(range.end);
        if (isValidTime(start) && isValidTime(end)) ranges.push({ start, end });
      }
    }
    hours[key] = ranges;
  }
  return hours;
}

const PLANS: StorePlan[] = ['trial', 'ativo', 'inativo'];
const STATUSES: AppointmentStatus[] = [
  'agendado',
  'confirmado',
  'concluido',
  'cancelado',
  'no_show',
];

export function storeFromDoc(id: string, data: Data): Store {
  return {
    id,
    name: str(data.name, 'Meu estabelecimento'),
    slug: str(data.slug, id),
    vertical: str(data.vertical, 'salao') as Vertical,
    logoUrl: nullableStr(data.logoUrl),
    coverPhotoUrl: nullableStr(data.coverPhotoUrl),
    primaryColor: str(data.primaryColor, DEFAULT_PRIMARY_COLOR),
    address: str(data.address),
    phone: str(data.phone),
    whatsapp: str(data.whatsapp),
    timezone: str(data.timezone, DEFAULT_TIMEZONE),
    businessHours: businessHoursFrom(data.businessHours),
    minLeadTimeMinutes: num(data.minLeadTimeMinutes, 60),
    bookingHorizonDays: num(data.bookingHorizonDays, 60),
    slotIntervalMinutes: num(data.slotIntervalMinutes, 15),
    createdAt: iso(data.createdAt),
    ownerUid: str(data.ownerUid),
    plan: PLANS.includes(data.plan as StorePlan) ? (data.plan as StorePlan) : 'trial',
  };
}

export function serviceFromDoc(id: string, data: Data): Service {
  return {
    id,
    name: str(data.name, 'Serviço'),
    description: str(data.description),
    durationMinutes: Math.max(5, num(data.durationMinutes, 30)),
    price: Math.max(0, num(data.price, 0)),
    category: str(data.category),
    active: bool(data.active, true),
    order: num(data.order, 0),
    depositPercent: clampPercent(num(data.depositPercent, 0)),
  };
}

export function professionalFromDoc(id: string, data: Data): Professional {
  const workingHours = data.workingHours ? businessHoursFrom(data.workingHours) : null;
  return {
    id,
    name: str(data.name, 'Profissional'),
    photoUrl: nullableStr(data.photoUrl),
    active: bool(data.active, true),
    serviceIds: strArray(data.serviceIds),
    workingHours,
    order: num(data.order, 0),
  };
}

export function customerFromDoc(id: string, data: Data): Customer {
  return {
    id,
    name: str(data.name, 'Cliente'),
    phone: str(data.phone),
    email: nullableStr(data.email),
    notes: str(data.notes),
    createdAt: iso(data.createdAt),
    lastVisit: isoOrNull(data.lastVisit),
    blocked: bool(data.blocked, false),
  };
}

const PAYMENT_METHODS: PaymentMethod[] = ['pix', 'cartao', 'presencial'];
const PAYMENT_KINDS: PaymentKind[] = ['total', 'sinal', 'nenhum'];
const PAYMENT_STATUSES: PaymentStatus[] = ['pendente', 'pago', 'expirado', 'estornado'];

/** Um pagamento malformado vira null: a agenda renderiza, o valor some. */
export function paymentFrom(value: unknown): Payment | null {
  if (!value || typeof value !== 'object') return null;
  const data = value as Data;

  const method = str(data.method) as PaymentMethod;
  const kind = str(data.kind) as PaymentKind;
  const status = str(data.status) as PaymentStatus;
  if (!PAYMENT_METHODS.includes(method)) return null;

  return {
    method,
    kind: PAYMENT_KINDS.includes(kind) ? kind : 'nenhum',
    amount: Math.max(0, num(data.amount, 0)),
    total: Math.max(0, num(data.total, 0)),
    status: PAYMENT_STATUSES.includes(status) ? status : 'pendente',
    paidAt: isoOrNull(data.paidAt),
    reference: str(data.reference),
  };
}

export function appointmentFromDoc(id: string, data: Data): Appointment {
  const extra = data.extraFields;
  const extraFields: Record<string, string> = {};
  if (extra && typeof extra === 'object') {
    for (const [key, value] of Object.entries(extra as Data)) {
      if (typeof value === 'string') extraFields[key] = value;
    }
  }

  return {
    id,
    customerId: str(data.customerId),
    serviceId: str(data.serviceId),
    professionalId: str(data.professionalId),
    customerName: str(data.customerName, 'Cliente'),
    customerPhone: str(data.customerPhone),
    serviceName: str(data.serviceName, 'Serviço'),
    professionalName: str(data.professionalName),
    servicePrice: num(data.servicePrice, 0),
    date: str(data.date),
    startTime: str(data.startTime),
    endTime: str(data.endTime),
    startAt: iso(data.startAt),
    status: STATUSES.includes(data.status as AppointmentStatus)
      ? (data.status as AppointmentStatus)
      : 'agendado',
    notes: str(data.notes),
    extraFields,
    createdAt: iso(data.createdAt),
    source: (str(data.source, 'painel') as AppointmentSource) === 'link_publico'
      ? 'link_publico'
      : 'painel',
    confirmationSentAt: isoOrNull(data.confirmationSentAt),
    reminderSentAt: isoOrNull(data.reminderSentAt),
    payment: paymentFrom(data.payment),
  };
}

/**
 * Domain types shared by the whole platform.
 *
 * These names are deliberately generic ("service", "professional") so the same
 * engine serves every vertical. Human-facing wording lives in lib/verticals.ts
 * and never leaks into the data model.
 */

export type Vertical = 'salao' | 'barbearia' | 'construtora';

export type StorePlan = 'trial' | 'ativo' | 'inativo';

export type AppointmentStatus =
  | 'agendado'
  | 'confirmado'
  | 'concluido'
  | 'cancelado'
  | 'no_show';

export type AppointmentSource = 'painel' | 'link_publico';

/** Como o cliente pagou (ou vai pagar) o agendamento. */
export type PaymentMethod = 'pix' | 'cartao' | 'presencial';

/** Quanto foi cobrado no ato: o valor cheio ou apenas o sinal de reserva. */
export type PaymentKind = 'total' | 'sinal' | 'nenhum';

export type PaymentStatus = 'pendente' | 'pago' | 'expirado' | 'estornado';

export interface Payment {
  method: PaymentMethod;
  kind: PaymentKind;
  /** Valor cobrado agora. */
  amount: number;
  /** Valor cheio do serviço, para o painel saber o que ainda falta receber. */
  total: number;
  status: PaymentStatus;
  paidAt: string | null;
  /** Identificador da transação — txid no Pix, autorização no cartão. */
  reference: string;
}

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pendente: 'Pagamento pendente',
  pago: 'Pago',
  expirado: 'Pagamento expirado',
  estornado: 'Estornado',
};

/** Weekday keys, aligned with JS getDay(): 0 = domingo. */
export type WeekdayKey = 'dom' | 'seg' | 'ter' | 'qua' | 'qui' | 'sex' | 'sab';

export const WEEKDAY_KEYS: WeekdayKey[] = [
  'dom',
  'seg',
  'ter',
  'qua',
  'qui',
  'sex',
  'sab',
];

export const WEEKDAY_LABELS: Record<WeekdayKey, string> = {
  dom: 'Domingo',
  seg: 'Segunda',
  ter: 'Terça',
  qua: 'Quarta',
  qui: 'Quinta',
  sex: 'Sexta',
  sab: 'Sábado',
};

export const WEEKDAY_SHORT: Record<WeekdayKey, string> = {
  dom: 'Dom',
  seg: 'Seg',
  ter: 'Ter',
  qua: 'Qua',
  qui: 'Qui',
  sex: 'Sex',
  sab: 'Sáb',
};

/** A half-open interval of wall-clock time, "HH:mm" in the store timezone. */
export interface TimeRange {
  start: string;
  end: string;
}

/** Opening hours per weekday. An empty array means closed that day. */
export type BusinessHours = Record<WeekdayKey, TimeRange[]>;

export interface Store {
  id: string;
  name: string;
  slug: string;
  vertical: Vertical;
  logoUrl: string | null;
  coverPhotoUrl: string | null;
  primaryColor: string;
  address: string;
  phone: string;
  whatsapp: string;
  timezone: string;
  businessHours: BusinessHours;
  /** Minimum notice, in minutes, between "now" and the start of a booking. */
  minLeadTimeMinutes: number;
  /** How far ahead the public page lets a customer book. */
  bookingHorizonDays: number;
  /** Grid granularity for offered start times. */
  slotIntervalMinutes: number;
  createdAt: string;
  ownerUid: string;
  plan: StorePlan;
}

export interface Service {
  id: string;
  name: string;
  description: string;
  durationMinutes: number;
  price: number;
  category: string;
  active: boolean;
  order: number;
  /**
   * Percentual do preço cobrado como sinal para segurar a reserva (0 = sem
   * sinal). É a principal arma contra no-show: quem pagou aparece.
   */
  depositPercent: number;
}

export interface Professional {
  id: string;
  name: string;
  photoUrl: string | null;
  active: boolean;
  serviceIds: string[];
  /** Overrides the store hours when set; null means "inherit from the store". */
  workingHours: BusinessHours | null;
  order: number;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  notes: string;
  createdAt: string;
  lastVisit: string | null;
  /**
   * Cliente marcado como inadimplente/problemático. O link público exige
   * pagamento integral antecipado de quem está bloqueado.
   */
  blocked: boolean;
}

export interface Appointment {
  id: string;
  customerId: string;
  serviceId: string;
  professionalId: string;
  /** Denormalised so the agenda renders without N extra reads. */
  customerName: string;
  customerPhone: string;
  serviceName: string;
  professionalName: string;
  servicePrice: number;
  /** "YYYY-MM-DD" in the store timezone. */
  date: string;
  /** "HH:mm" in the store timezone. */
  startTime: string;
  endTime: string;
  /** Absolute instant of startTime, for range queries and reminders. */
  startAt: string;
  status: AppointmentStatus;
  notes: string;
  /** Vertical-specific answers, keyed by the field ids in lib/verticals.ts. */
  extraFields: Record<string, string>;
  createdAt: string;
  source: AppointmentSource;
  confirmationSentAt: string | null;
  reminderSentAt: string | null;
  /** null quando o serviço não exige sinal e o cliente paga no balcão. */
  payment: Payment | null;
}

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  agendado: 'Agendado',
  confirmado: 'Confirmado',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
  no_show: 'Não compareceu',
};

/** Statuses that still occupy a slot on the professional's agenda. */
export const BLOCKING_STATUSES: AppointmentStatus[] = [
  'agendado',
  'confirmado',
  'concluido',
];

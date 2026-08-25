import type { Vertical } from './types';

/**
 * Every word the customer or the shop owner reads comes from here.
 *
 * Adding a vertical means adding an entry to VERTICALS — no engine, schema or
 * route change. Fields declared in `extraBookingFields` are stored generically
 * in `appointment.extraFields` and rendered generically by the booking form.
 */

export interface ExtraFieldDef {
  id: string;
  label: string;
  placeholder: string;
  type: 'text' | 'textarea';
  required: boolean;
}

export interface VerticalConfig {
  id: Vertical;
  /** Name of the business type, as the owner would say it. */
  label: string;
  /** Shown while picking a vertical during onboarding. */
  description: string;
  /** Available to sign up today. Phase 2 verticals stay modelled but hidden. */
  available: boolean;
  terms: {
    service: string;
    services: string;
    servicePlural: string;
    professional: string;
    professionals: string;
    customer: string;
    customers: string;
    appointment: string;
    appointments: string;
    /** Call to action on the public page. */
    bookCta: string;
    /** Headline above the professional step. */
    professionalStep: string;
    /** Copy for the "no preference" option. */
    anyProfessional: string;
    /** Where the appointment happens, used in confirmation copy. */
    locationNoun: string;
  };
  /** Extra questions asked on the public booking form for this vertical. */
  extraBookingFields: ExtraFieldDef[];
  defaults: {
    slotIntervalMinutes: number;
    minLeadTimeMinutes: number;
    bookingHorizonDays: number;
    sampleServices: Array<{
      name: string;
      durationMinutes: number;
      price: number;
      category: string;
    }>;
  };
}

export const VERTICALS: Record<Vertical, VerticalConfig> = {
  salao: {
    id: 'salao',
    label: 'Salão de beleza',
    description: 'Cabelo, unhas, estética e procedimentos com hora marcada.',
    available: true,
    terms: {
      service: 'serviço',
      services: 'serviços',
      servicePlural: 'Serviços',
      professional: 'profissional',
      professionals: 'Profissionais',
      customer: 'cliente',
      customers: 'Clientes',
      appointment: 'agendamento',
      appointments: 'Agendamentos',
      bookCta: 'Agendar horário',
      professionalStep: 'Com quem você quer ser atendido?',
      anyProfessional: 'Qualquer profissional disponível',
      locationNoun: 'no salão',
    },
    extraBookingFields: [],
    defaults: {
      slotIntervalMinutes: 15,
      minLeadTimeMinutes: 60,
      bookingHorizonDays: 60,
      sampleServices: [
        { name: 'Corte feminino', durationMinutes: 60, price: 90, category: 'Cabelo' },
        { name: 'Escova', durationMinutes: 45, price: 70, category: 'Cabelo' },
        { name: 'Coloração', durationMinutes: 120, price: 220, category: 'Cabelo' },
        { name: 'Manicure', durationMinutes: 45, price: 50, category: 'Unhas' },
      ],
    },
  },

  barbearia: {
    id: 'barbearia',
    label: 'Barbearia',
    description: 'Corte, barba e combos com hora marcada.',
    available: true,
    terms: {
      service: 'serviço',
      services: 'serviços',
      servicePlural: 'Serviços',
      professional: 'barbeiro',
      professionals: 'Barbeiros',
      customer: 'cliente',
      customers: 'Clientes',
      appointment: 'agendamento',
      appointments: 'Agendamentos',
      bookCta: 'Agendar horário',
      professionalStep: 'Com qual barbeiro?',
      anyProfessional: 'Qualquer barbeiro disponível',
      locationNoun: 'na barbearia',
    },
    extraBookingFields: [],
    defaults: {
      slotIntervalMinutes: 15,
      minLeadTimeMinutes: 30,
      bookingHorizonDays: 45,
      sampleServices: [
        { name: 'Corte masculino', durationMinutes: 30, price: 45, category: 'Cabelo' },
        { name: 'Barba', durationMinutes: 30, price: 35, category: 'Barba' },
        { name: 'Corte + barba', durationMinutes: 60, price: 70, category: 'Combo' },
      ],
    },
  },

  /**
   * Phase 2. Modelled here on purpose: the visit type is just a "service" with
   * a duration, the technician is just a "professional", and the job-site
   * address rides along in `appointment.extraFields`. Nothing in the engine,
   * the schema or the API needs to change to switch it on — flip `available`.
   */
  construtora: {
    id: 'construtora',
    label: 'Construtora / Engenharia',
    description: 'Visitas técnicas, vistorias e medições agendadas no endereço da obra.',
    available: false,
    terms: {
      service: 'tipo de visita',
      services: 'tipos de visita',
      servicePlural: 'Tipos de visita',
      professional: 'responsável técnico',
      professionals: 'Responsáveis técnicos',
      customer: 'solicitante',
      customers: 'Solicitantes',
      appointment: 'visita',
      appointments: 'Visitas',
      bookCta: 'Agendar visita',
      professionalStep: 'Qual responsável técnico?',
      anyProfessional: 'Qualquer responsável disponível',
      locationNoun: 'no endereço da obra',
    },
    extraBookingFields: [
      {
        id: 'siteAddress',
        label: 'Endereço da obra',
        placeholder: 'Rua, número, bairro, cidade',
        type: 'text',
        required: true,
      },
      {
        id: 'siteNotes',
        label: 'Informações de acesso',
        placeholder: 'Portaria, contato no local, restrições de horário…',
        type: 'textarea',
        required: false,
      },
    ],
    defaults: {
      slotIntervalMinutes: 30,
      minLeadTimeMinutes: 24 * 60,
      bookingHorizonDays: 90,
      sampleServices: [
        { name: 'Visita de orçamento', durationMinutes: 60, price: 0, category: 'Comercial' },
        { name: 'Vistoria técnica', durationMinutes: 90, price: 0, category: 'Técnico' },
        { name: 'Medição', durationMinutes: 60, price: 0, category: 'Técnico' },
      ],
    },
  },
};

export const DEFAULT_VERTICAL: Vertical = 'salao';

export function getVertical(vertical: string | undefined | null): VerticalConfig {
  if (vertical && vertical in VERTICALS) {
    return VERTICALS[vertical as Vertical];
  }
  return VERTICALS[DEFAULT_VERTICAL];
}

export function availableVerticals(): VerticalConfig[] {
  return Object.values(VERTICALS).filter((v) => v.available);
}

export function isVertical(value: unknown): value is Vertical {
  return typeof value === 'string' && value in VERTICALS;
}

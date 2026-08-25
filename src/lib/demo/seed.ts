import { DEFAULT_TIMEZONE } from '../defaults';
import { addDays, todayInTimeZone } from '../scheduling/time';
import type {
  Appointment,
  BusinessHours,
  Customer,
  Professional,
  Service,
  Store,
} from '../types';

/**
 * Dados de demonstração.
 *
 * Um salão já em funcionamento, com histórico e agenda cheia — não um cadastro
 * vazio. É o que permite abrir o produto e ver a Vila, o painel e o link
 * público com conteúdo de verdade no primeiro segundo.
 */

const WEEK: BusinessHours = {
  dom: [],
  seg: [{ start: '09:00', end: '19:00' }],
  ter: [{ start: '09:00', end: '19:00' }],
  qua: [{ start: '09:00', end: '19:00' }],
  qui: [{ start: '09:00', end: '20:00' }],
  sex: [{ start: '09:00', end: '20:00' }],
  sab: [{ start: '09:00', end: '17:00' }],
};

export const DEMO_STORE_ID = 'loja-demo';
export const DEMO_SLUG = 'studio-bela-hair';
export const DEMO_OWNER_UID = 'demo-user';

export function seedStore(): Store {
  return {
    id: DEMO_STORE_ID,
    name: 'Studio Bela Hair',
    slug: DEMO_SLUG,
    vertical: 'salao',
    logoUrl: null,
    coverPhotoUrl: null,
    primaryColor: '#DB2777',
    address: 'Rua das Flores, 123 — Centro, São Paulo',
    phone: '(11) 3333-4444',
    whatsapp: '(11) 98888-7777',
    timezone: DEFAULT_TIMEZONE,
    businessHours: WEEK,
    minLeadTimeMinutes: 60,
    bookingHorizonDays: 60,
    slotIntervalMinutes: 15,
    createdAt: new Date().toISOString(),
    ownerUid: DEMO_OWNER_UID,
    plan: 'trial',
  };
}

export function seedServices(): Service[] {
  const base = { description: '', active: true };
  return [
    {
      ...base,
      id: 'svc-corte',
      name: 'Corte feminino',
      description: 'Lavagem, corte e finalização.',
      durationMinutes: 60,
      price: 90,
      category: 'Cabelo',
      order: 0,
      depositPercent: 30,
    },
    {
      ...base,
      id: 'svc-escova',
      name: 'Escova',
      durationMinutes: 45,
      price: 70,
      category: 'Cabelo',
      order: 1,
      depositPercent: 0,
    },
    {
      ...base,
      id: 'svc-coloracao',
      name: 'Coloração',
      description: 'Inclui tratamento pós-química. Consulta prévia recomendada.',
      durationMinutes: 120,
      price: 220,
      category: 'Cabelo',
      order: 2,
      // Serviço longo e caro: sem sinal, um no-show custa a tarde inteira.
      depositPercent: 40,
    },
    {
      ...base,
      id: 'svc-manicure',
      name: 'Manicure',
      durationMinutes: 45,
      price: 50,
      category: 'Unhas',
      order: 3,
      depositPercent: 0,
    },
    {
      ...base,
      id: 'svc-pedicure',
      name: 'Pedicure',
      durationMinutes: 60,
      price: 60,
      category: 'Unhas',
      order: 4,
      depositPercent: 0,
    },
    {
      ...base,
      id: 'svc-hidratacao',
      name: 'Hidratação profunda',
      durationMinutes: 90,
      price: 160,
      category: 'Tratamentos',
      order: 5,
      depositPercent: 30,
    },
  ];
}

export function seedProfessionals(): Professional[] {
  const all = seedServices().map((service) => service.id);
  return [
    {
      id: 'pro-ana',
      name: 'Ana Paula',
      photoUrl: null,
      active: true,
      serviceIds: all,
      workingHours: null,
      order: 0,
    },
    {
      id: 'pro-bianca',
      name: 'Bianca Rocha',
      photoUrl: null,
      active: true,
      serviceIds: ['svc-corte', 'svc-escova', 'svc-coloracao', 'svc-hidratacao'],
      workingHours: null,
      order: 1,
    },
    {
      id: 'pro-carla',
      name: 'Carla Menezes',
      photoUrl: null,
      active: true,
      serviceIds: ['svc-manicure', 'svc-pedicure'],
      // Trabalha só de manhã: exercita o horário próprio no motor.
      workingHours: {
        dom: [],
        seg: [{ start: '09:00', end: '13:00' }],
        ter: [{ start: '09:00', end: '13:00' }],
        qua: [{ start: '09:00', end: '13:00' }],
        qui: [{ start: '09:00', end: '13:00' }],
        sex: [{ start: '09:00', end: '13:00' }],
        sab: [{ start: '09:00', end: '13:00' }],
      },
      order: 2,
    },
  ];
}

interface SeedPerson {
  id: string;
  name: string;
  phone: string;
  blocked?: boolean;
  notes?: string;
}

const PEOPLE: SeedPerson[] = [
  { id: 'cli-carla', name: 'Carla Dias', phone: '(11) 97777-6666' },
  { id: 'cli-joana', name: 'Joana Reis', phone: '(11) 96666-5555' },
  { id: 'cli-marina', name: 'Marina Alves', phone: '(11) 95555-4444', notes: 'Alergia a amônia.' },
  {
    id: 'cli-patricia',
    name: 'Patrícia Lima',
    phone: '(11) 94444-3333',
    blocked: true,
    notes: 'Faltou duas vezes sem avisar. Cobrar valor integral antecipado.',
  },
  { id: 'cli-renata', name: 'Renata Souza', phone: '(11) 93333-2222' },
];

export function seedCustomers(now = new Date()): Customer[] {
  return PEOPLE.map((person, index) => ({
    id: person.id,
    name: person.name,
    phone: person.phone,
    email: null,
    notes: person.notes ?? '',
    createdAt: new Date(now.getTime() - (90 - index * 10) * 86_400_000).toISOString(),
    lastVisit: null,
    blocked: Boolean(person.blocked),
  }));
}

/**
 * Agenda com passado e futuro: histórico suficiente para os clientes terem
 * contadores reais, e horários adiante para o painel ter o que mostrar.
 */
export function seedAppointments(now = new Date()): Appointment[] {
  const timezone = DEFAULT_TIMEZONE;
  const today = todayInTimeZone(timezone, now);
  const services = seedServices();
  const professionals = seedProfessionals();

  const plan: Array<{
    dayOffset: number;
    time: string;
    serviceId: string;
    professionalId: string;
    customerId: string;
    status: Appointment['status'];
    paid?: 'sinal' | 'total';
  }> = [
    { dayOffset: -21, time: '10:00', serviceId: 'svc-corte', professionalId: 'pro-ana', customerId: 'cli-carla', status: 'concluido', paid: 'sinal' },
    { dayOffset: -14, time: '14:00', serviceId: 'svc-coloracao', professionalId: 'pro-bianca', customerId: 'cli-joana', status: 'concluido', paid: 'sinal' },
    { dayOffset: -10, time: '09:30', serviceId: 'svc-manicure', professionalId: 'pro-carla', customerId: 'cli-marina', status: 'concluido' },
    { dayOffset: -7, time: '16:00', serviceId: 'svc-corte', professionalId: 'pro-ana', customerId: 'cli-patricia', status: 'no_show' },
    { dayOffset: -6, time: '11:00', serviceId: 'svc-escova', professionalId: 'pro-bianca', customerId: 'cli-renata', status: 'concluido' },
    { dayOffset: -3, time: '15:00', serviceId: 'svc-hidratacao', professionalId: 'pro-ana', customerId: 'cli-carla', status: 'concluido', paid: 'sinal' },
    { dayOffset: -2, time: '10:00', serviceId: 'svc-corte', professionalId: 'pro-bianca', customerId: 'cli-patricia', status: 'no_show' },
    { dayOffset: 1, time: '09:00', serviceId: 'svc-corte', professionalId: 'pro-ana', customerId: 'cli-carla', status: 'confirmado', paid: 'sinal' },
    { dayOffset: 1, time: '10:30', serviceId: 'svc-escova', professionalId: 'pro-bianca', customerId: 'cli-joana', status: 'agendado' },
    { dayOffset: 1, time: '11:00', serviceId: 'svc-manicure', professionalId: 'pro-carla', customerId: 'cli-marina', status: 'agendado' },
    { dayOffset: 2, time: '14:00', serviceId: 'svc-coloracao', professionalId: 'pro-bianca', customerId: 'cli-renata', status: 'confirmado', paid: 'sinal' },
    { dayOffset: 3, time: '16:00', serviceId: 'svc-hidratacao', professionalId: 'pro-ana', customerId: 'cli-joana', status: 'agendado', paid: 'sinal' },
  ];

  const customers = seedCustomers(now);

  return plan.map((item, index) => {
    const service = services.find((entry) => entry.id === item.serviceId)!;
    const professional = professionals.find((entry) => entry.id === item.professionalId)!;
    const customer = customers.find((entry) => entry.id === item.customerId)!;

    const date = addDays(today, item.dayOffset);
    const [hours, minutes] = item.time.split(':').map(Number);
    const endMinutes = hours * 60 + minutes + service.durationMinutes;
    const endTime = `${String(Math.floor(endMinutes / 60)).padStart(2, '0')}:${String(endMinutes % 60).padStart(2, '0')}`;

    const deposit = Math.round(service.price * service.depositPercent) / 100;
    const amount = item.paid === 'total' ? service.price : deposit;

    return {
      id: `apt-demo-${index}`,
      customerId: customer.id,
      serviceId: service.id,
      professionalId: professional.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      serviceName: service.name,
      professionalName: professional.name,
      servicePrice: service.price,
      date,
      startTime: item.time,
      endTime,
      startAt: new Date(`${date}T${item.time}:00-03:00`).toISOString(),
      status: item.status,
      notes: '',
      extraFields: {},
      createdAt: new Date(Date.now() - (30 - index) * 86_400_000).toISOString(),
      source: index % 3 === 0 ? 'painel' : 'link_publico',
      confirmationSentAt: null,
      reminderSentAt: null,
      payment:
        item.paid && amount > 0
          ? {
              method: 'pix' as const,
              kind: item.paid,
              amount,
              total: service.price,
              status: 'pago' as const,
              paidAt: new Date().toISOString(),
              reference: `PIX${index}DEMO`,
            }
          : null,
    };
  });
}

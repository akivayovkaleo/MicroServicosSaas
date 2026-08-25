import { z } from 'zod';

import { isValidDate, isValidTime } from '../scheduling/time';
import { isValidHexColor, isValidPhoneBR, isValidSlug } from '../format';
import { WEEKDAY_KEYS } from '../types';
import { VERTICALS } from '../verticals';

/** Request validation. Messages are shown to the user as-is. */

const timeString = z.string().refine(isValidTime, 'horário inválido (use HH:mm)');
const dateString = z.string().refine(isValidDate, 'data inválida (use AAAA-MM-DD)');

export const timeRangeSchema = z
  .object({ start: timeString, end: timeString })
  .refine((range) => range.start < range.end || range.end === '00:00', {
    message: 'o horário final deve ser maior que o inicial',
  });

export const businessHoursSchema = z.object(
  Object.fromEntries(
    WEEKDAY_KEYS.map((key) => [key, z.array(timeRangeSchema).max(4)]),
  ) as Record<(typeof WEEKDAY_KEYS)[number], z.ZodArray<typeof timeRangeSchema>>,
);

const phoneSchema = z
  .string()
  .trim()
  .refine((value) => value === '' || isValidPhoneBR(value), 'telefone inválido');

export const createStoreSchema = z.object({
  name: z.string().trim().min(2, 'informe o nome do estabelecimento').max(80),
  slug: z.string().trim().refine(isValidSlug, 'link inválido: use letras, números e hífens'),
  vertical: z.enum(Object.keys(VERTICALS) as [string, ...string[]]),
  address: z.string().trim().max(200).default(''),
  phone: phoneSchema.default(''),
  whatsapp: phoneSchema.default(''),
  timezone: z.string().trim().min(3).default('America/Sao_Paulo'),
  primaryColor: z.string().refine(isValidHexColor, 'cor inválida').default('#7C3AED'),
  businessHours: businessHoursSchema,
  seedSampleServices: z.boolean().default(false),
});

export const updateStoreSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  slug: z.string().trim().refine(isValidSlug, 'link inválido').optional(),
  address: z.string().trim().max(200).optional(),
  phone: phoneSchema.optional(),
  whatsapp: phoneSchema.optional(),
  timezone: z.string().trim().min(3).optional(),
  primaryColor: z.string().refine(isValidHexColor, 'cor inválida').optional(),
  logoUrl: z.string().url().nullable().optional(),
  coverPhotoUrl: z.string().url().nullable().optional(),
  businessHours: businessHoursSchema.optional(),
  minLeadTimeMinutes: z.number().int().min(0).max(60 * 24 * 30).optional(),
  bookingHorizonDays: z.number().int().min(1).max(365).optional(),
  slotIntervalMinutes: z.number().int().min(5).max(120).optional(),
});

export const serviceSchema = z.object({
  name: z.string().trim().min(2, 'informe o nome do serviço').max(80),
  description: z.string().trim().max(300).default(''),
  durationMinutes: z.number().int().min(5, 'mínimo de 5 minutos').max(600, 'máximo de 10 horas'),
  price: z.number().min(0, 'preço inválido').max(1_000_000),
  category: z.string().trim().max(40).default(''),
  active: z.boolean().default(true),
  order: z.number().int().min(0).max(9999).default(0),
  depositPercent: z.number().int().min(0, 'mínimo 0%').max(100, 'máximo 100%').default(0),
});

export const serviceUpdateSchema = serviceSchema.partial();

export const professionalSchema = z.object({
  name: z.string().trim().min(2, 'informe o nome').max(80),
  photoUrl: z.string().url().nullable().default(null),
  active: z.boolean().default(true),
  serviceIds: z.array(z.string().min(1)).max(200).default([]),
  workingHours: businessHoursSchema.nullable().default(null),
  order: z.number().int().min(0).max(9999).default(0),
});

export const professionalUpdateSchema = professionalSchema.partial();

/** O que o checkout informa. O valor é recalculado no servidor, nunca aceito. */
export const paymentIntentSchema = z.object({
  method: z.enum(['pix', 'cartao', 'presencial']),
  kind: z.enum(['total', 'sinal', 'nenhum']),
});

export const publicBookingSchema = z.object({
  slug: z.string().trim().min(1),
  serviceId: z.string().trim().min(1, 'escolha um serviço'),
  professionalId: z.string().trim().min(1),
  date: dateString,
  startTime: timeString,
  customerName: z.string().trim().min(2, 'informe seu nome').max(80),
  customerPhone: z.string().trim().refine(isValidPhoneBR, 'informe um telefone válido com DDD'),
  customerEmail: z.string().trim().email('e-mail inválido').or(z.literal('')).default(''),
  notes: z.string().trim().max(500).default(''),
  extraFields: z.record(z.string().max(500)).default({}),
  payment: paymentIntentSchema.nullish(),
});

export const manualBookingSchema = z.object({
  serviceId: z.string().trim().min(1, 'escolha um serviço'),
  professionalId: z.string().trim().min(1, 'escolha um profissional'),
  date: dateString,
  startTime: timeString,
  customerName: z.string().trim().min(2, 'informe o nome do cliente').max(80),
  customerPhone: z.string().trim().refine(isValidPhoneBR, 'informe um telefone válido com DDD'),
  customerEmail: z.string().trim().email('e-mail inválido').or(z.literal('')).default(''),
  notes: z.string().trim().max(500).default(''),
  extraFields: z.record(z.string().max(500)).default({}),
  /** The panel can override the lead time for a customer standing at the desk. */
  force: z.boolean().default(false),
  notify: z.boolean().default(true),
});

export const appointmentStatusSchema = z.object({
  status: z.enum(['agendado', 'confirmado', 'concluido', 'cancelado', 'no_show']),
});

export const customerUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().email().nullable().optional(),
  notes: z.string().trim().max(1000).optional(),
  blocked: z.boolean().optional(),
});

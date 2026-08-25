import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * WhatsApp Cloud API (Meta, official).
 *
 * Two things shape this module:
 *
 * 1. A message that fails to send must never lose an appointment. Every send
 *    resolves to a result object instead of throwing, and the caller records
 *    what happened.
 * 2. Meta only lets a business open a conversation with a pre-approved
 *    template. A booking confirmation is business-initiated — the customer
 *    never messaged us — so `sendTemplate` is the real path in production and
 *    `sendText` only reaches someone who wrote to the number in the last 24h.
 *
 * See the README for creating the app, the number and the templates.
 */

export interface WhatsAppConfig {
  phoneNumberId: string;
  accessToken: string;
  apiVersion: string;
  templateLanguage: string;
  confirmationTemplate: string;
  reminderTemplate: string;
}

export type WhatsAppResult =
  | { ok: true; messageId: string | null; skipped?: false }
  | { ok: false; skipped: true; reason: string }
  | { ok: false; skipped?: false; error: string };

export function getWhatsAppConfig(): WhatsAppConfig | null {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  if (!phoneNumberId || !accessToken) return null;

  return {
    phoneNumberId,
    accessToken,
    apiVersion: process.env.WHATSAPP_API_VERSION || 'v21.0',
    templateLanguage: process.env.WHATSAPP_TEMPLATE_LANGUAGE || 'pt_BR',
    confirmationTemplate: process.env.WHATSAPP_TEMPLATE_CONFIRMATION || '',
    reminderTemplate: process.env.WHATSAPP_TEMPLATE_REMINDER || '',
  };
}

export function isWhatsAppConfigured(): boolean {
  return getWhatsAppConfig() !== null;
}

/** Digits only, with the Brazilian country code when none is present. */
export function normalizeRecipient(phone: string, defaultCountry = '55'): string {
  const digits = phone.replace(/\D+/g, '');
  if (!digits) return '';
  return digits.length <= 11 ? `${defaultCountry}${digits}` : digits;
}

async function callGraph(
  config: WhatsAppConfig,
  payload: Record<string, unknown>,
): Promise<WhatsAppResult> {
  const url = `https://graph.facebook.com/${config.apiVersion}/${config.phoneNumberId}/messages`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ messaging_product: 'whatsapp', ...payload }),
      // A slow Meta must not hold a booking request open.
      signal: AbortSignal.timeout(10_000),
    });

    const body = (await response.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string; code?: number };
    };

    if (!response.ok) {
      const message = body.error?.message ?? `HTTP ${response.status}`;
      console.error('[whatsapp] envio falhou:', message);
      return { ok: false, error: message };
    }

    return { ok: true, messageId: body.messages?.[0]?.id ?? null };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'erro desconhecido';
    console.error('[whatsapp] envio falhou:', message);
    return { ok: false, error: message };
  }
}

/** Free-form text. Only delivered inside an open 24h customer service window. */
export async function sendText(to: string, body: string): Promise<WhatsAppResult> {
  const config = getWhatsAppConfig();
  if (!config) {
    console.info('[whatsapp] não configurado, mensagem não enviada:', body);
    return { ok: false, skipped: true, reason: 'not_configured' };
  }

  const recipient = normalizeRecipient(to);
  if (!recipient) return { ok: false, skipped: true, reason: 'invalid_recipient' };

  return callGraph(config, {
    to: recipient,
    type: 'text',
    text: { preview_url: false, body },
  });
}

/**
 * Pre-approved template message — the only way to start a conversation.
 * `parameters` fill {{1}}, {{2}}… in the template body, in order.
 */
export async function sendTemplate(
  to: string,
  templateName: string,
  parameters: string[],
): Promise<WhatsAppResult> {
  const config = getWhatsAppConfig();
  if (!config) {
    console.info('[whatsapp] não configurado, template não enviado:', templateName, parameters);
    return { ok: false, skipped: true, reason: 'not_configured' };
  }
  if (!templateName) {
    return { ok: false, skipped: true, reason: 'template_not_configured' };
  }

  const recipient = normalizeRecipient(to);
  if (!recipient) return { ok: false, skipped: true, reason: 'invalid_recipient' };

  return callGraph(config, {
    to: recipient,
    type: 'template',
    template: {
      name: templateName,
      language: { code: config.templateLanguage },
      components:
        parameters.length > 0
          ? [
              {
                type: 'body',
                parameters: parameters.map((text) => ({ type: 'text', text })),
              },
            ]
          : [],
    },
  });
}

export interface AppointmentMessageData {
  customerName: string;
  storeName: string;
  serviceName: string;
  professionalName: string;
  /** Already formatted for a human, e.g. "14/03/2025". */
  date: string;
  /** "14:30" */
  time: string;
  /** Public page URL, so the customer can reach the shop again. */
  storeUrl?: string;
}

/**
 * Fallback wording used when no template is registered yet (development, or a
 * customer already inside the 24h window). The production templates should say
 * the same thing — the README carries the exact bodies to register.
 */
export function confirmationText(data: AppointmentMessageData): string {
  return [
    `Olá, ${data.customerName}! Seu agendamento em *${data.storeName}* está confirmado. ✅`,
    '',
    `*Serviço:* ${data.serviceName}`,
    `*Profissional:* ${data.professionalName}`,
    `*Data:* ${data.date} às ${data.time}`,
    '',
    'Se precisar remarcar ou cancelar, é só responder esta mensagem.',
  ].join('\n');
}

export function reminderText(data: AppointmentMessageData): string {
  return [
    `Olá, ${data.customerName}! Passando para lembrar do seu horário em *${data.storeName}*. ⏰`,
    '',
    `*Serviço:* ${data.serviceName}`,
    `*Hoje às ${data.time}* com ${data.professionalName}`,
    '',
    'Até já!',
  ].join('\n');
}

/** Template parameters, in the order the registered template expects them. */
export function confirmationParameters(data: AppointmentMessageData): string[] {
  return [
    data.customerName,
    data.storeName,
    data.serviceName,
    `${data.date} às ${data.time}`,
    data.professionalName,
  ];
}

export function reminderParameters(data: AppointmentMessageData): string[] {
  return [data.customerName, data.storeName, data.serviceName, data.time];
}

/**
 * Sends through the approved template, falling back to free-form text when no
 * template is registered. In production the template is what gets delivered;
 * the fallback keeps local development and the 24h window working.
 */
export async function sendAppointmentConfirmation(
  to: string,
  data: AppointmentMessageData,
): Promise<WhatsAppResult> {
  const config = getWhatsAppConfig();
  if (config?.confirmationTemplate) {
    const result = await sendTemplate(to, config.confirmationTemplate, confirmationParameters(data));
    if (result.ok) return result;
  }
  return sendText(to, confirmationText(data));
}

export async function sendAppointmentReminder(
  to: string,
  data: AppointmentMessageData,
): Promise<WhatsAppResult> {
  const config = getWhatsAppConfig();
  if (config?.reminderTemplate) {
    const result = await sendTemplate(to, config.reminderTemplate, reminderParameters(data));
    if (result.ok) return result;
  }
  return sendText(to, reminderText(data));
}

/**
 * Verifies the X-Hub-Signature-256 header Meta sends with every webhook POST.
 * Without this anyone who learns the URL can post fake events at it.
 */
export function verifyWebhookSignature(rawBody: string, signatureHeader: string | null): boolean {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret) {
    // Nothing to verify against; the caller decides whether to accept.
    return false;
  }
  if (!signatureHeader?.startsWith('sha256=')) return false;

  const expected = createHmac('sha256', appSecret).update(rawBody, 'utf8').digest('hex');
  const received = signatureHeader.slice('sha256='.length);
  if (received.length !== expected.length) return false;

  try {
    return timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(received, 'hex'));
  } catch {
    return false;
  }
}

export interface InboundMessage {
  from: string;
  messageId: string;
  timestamp: string;
  type: string;
  text: string | null;
  contactName: string | null;
  phoneNumberId: string | null;
}

/**
 * Flattens Meta's nested webhook payload into the messages it carries.
 * Today the webhook only logs these; the conversational booking bot is a
 * later phase and will read from the same shape.
 */
export function extractInboundMessages(payload: unknown): InboundMessage[] {
  const messages: InboundMessage[] = [];
  if (!payload || typeof payload !== 'object') return messages;

  const entries = (payload as { entry?: unknown }).entry;
  if (!Array.isArray(entries)) return messages;

  for (const entry of entries) {
    const changes = (entry as { changes?: unknown }).changes;
    if (!Array.isArray(changes)) continue;

    for (const change of changes) {
      const value = (change as { value?: Record<string, unknown> }).value;
      if (!value) continue;

      const phoneNumberId =
        (value.metadata as { phone_number_id?: string } | undefined)?.phone_number_id ?? null;
      const contacts = Array.isArray(value.contacts) ? value.contacts : [];
      const contactName =
        (contacts[0] as { profile?: { name?: string } } | undefined)?.profile?.name ?? null;

      const list = Array.isArray(value.messages) ? value.messages : [];
      for (const raw of list) {
        const message = raw as Record<string, unknown>;
        messages.push({
          from: String(message.from ?? ''),
          messageId: String(message.id ?? ''),
          timestamp: String(message.timestamp ?? ''),
          type: String(message.type ?? 'unknown'),
          text: (message.text as { body?: string } | undefined)?.body ?? null,
          contactName,
          phoneNumberId,
        });
      }
    }
  }

  return messages;
}

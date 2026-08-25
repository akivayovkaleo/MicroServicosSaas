import 'server-only';

import { FieldValue } from './firebase-admin';
import { appointmentsRef } from './repository';
import { formatDateBR } from '../scheduling/time';
import type { Appointment, Store } from '../types';
import {
  type AppointmentMessageData,
  sendAppointmentConfirmation,
  sendAppointmentReminder,
  type WhatsAppResult,
} from '../whatsapp';

/**
 * Notification side effects.
 *
 * Sending is deliberately best-effort: a WhatsApp outage must never roll back
 * a booking the customer already saw succeed. What did happen is recorded on
 * the appointment, which is also what makes the reminder job idempotent.
 */

function publicStoreUrl(store: Store): string {
  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') ?? '';
  return base ? `${base}/loja/${store.slug}` : '';
}

export function messageDataFor(store: Store, appointment: Appointment): AppointmentMessageData {
  return {
    customerName: appointment.customerName.split(' ')[0] || appointment.customerName,
    storeName: store.name,
    serviceName: appointment.serviceName,
    professionalName: appointment.professionalName,
    date: formatDateBR(appointment.date),
    time: appointment.startTime,
    storeUrl: publicStoreUrl(store),
  };
}

export async function notifyConfirmation(
  store: Store,
  appointment: Appointment,
): Promise<WhatsAppResult> {
  const result = await sendAppointmentConfirmation(
    appointment.customerPhone,
    messageDataFor(store, appointment),
  );

  if (result.ok) {
    await appointmentsRef(store.id)
      .doc(appointment.id)
      .update({ confirmationSentAt: FieldValue.serverTimestamp() })
      .catch((error) => console.error('[notifications] confirmationSentAt', error));
  }

  return result;
}

export async function notifyReminder(
  store: Store,
  appointment: Appointment,
): Promise<WhatsAppResult> {
  const result = await sendAppointmentReminder(
    appointment.customerPhone,
    messageDataFor(store, appointment),
  );

  // Marked either way: a permanently undeliverable number must not make the
  // job retry the same appointment every hour.
  if (result.ok || !('skipped' in result && result.skipped)) {
    await appointmentsRef(store.id)
      .doc(appointment.id)
      .update({ reminderSentAt: FieldValue.serverTimestamp() })
      .catch((error) => console.error('[notifications] reminderSentAt', error));
  }

  return result;
}

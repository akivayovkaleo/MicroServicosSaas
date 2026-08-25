import { NextResponse } from 'next/server';

import { Timestamp } from 'firebase-admin/firestore';

import { notifyReminder } from '@/lib/server/notifications';
import { appointmentsRef, storesRef } from '@/lib/server/repository';
import { appointmentFromDoc, storeFromDoc } from '@/lib/server/serialize';
import { isAdminConfigured } from '@/lib/server/firebase-admin';
import { BLOCKING_STATUSES } from '@/lib/types';

/**
 * Scheduled reminder job (see the `crons` entry in vercel.json).
 *
 * Runs hourly and messages every customer whose appointment starts inside the
 * lead window and has not been reminded yet. `reminderSentAt` makes it
 * idempotent, so a double firing or a manual re-run never double-messages.
 */

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const DEFAULT_LEAD_MINUTES = 120;

function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  // Without a secret configured the job only runs in development, so a public
  // deployment can never have its reminders triggered by a stranger.
  if (!secret) return process.env.NODE_ENV !== 'production';

  const header = request.headers.get('authorization') ?? '';
  if (header === `Bearer ${secret}`) return true;

  return new URL(request.url).searchParams.get('secret') === secret;
}

export async function GET(request: Request): Promise<NextResponse> {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  if (!isAdminConfigured()) {
    return NextResponse.json({ error: 'firebase admin não configurado' }, { status: 500 });
  }

  const leadMinutes = Number(process.env.REMINDER_LEAD_MINUTES) || DEFAULT_LEAD_MINUTES;
  const now = new Date();
  const until = new Date(now.getTime() + leadMinutes * 60_000);

  let scanned = 0;
  let sent = 0;
  let failed = 0;

  // One query per store keeps this on Firestore's automatic single-field
  // indexes — nothing to configure by hand. Worth revisiting with a collection
  // group query once the number of stores makes the fan-out expensive.
  const stores = await storesRef().where('plan', 'in', ['trial', 'ativo']).get();

  for (const storeDoc of stores.docs) {
    const store = storeFromDoc(storeDoc.id, storeDoc.data());

    const upcoming = await appointmentsRef(store.id)
      .where('startAt', '>=', Timestamp.fromDate(now))
      .where('startAt', '<=', Timestamp.fromDate(until))
      .get();

    for (const doc of upcoming.docs) {
      const appointment = appointmentFromDoc(doc.id, doc.data());
      scanned += 1;

      if (appointment.reminderSentAt) continue;
      if (!BLOCKING_STATUSES.includes(appointment.status)) continue;
      if (appointment.status === 'concluido') continue;
      if (!appointment.customerPhone) continue;

      // A booking made inside the reminder window already got a confirmation
      // minutes ago; reminding it immediately would just be noise.
      const startsAt = new Date(appointment.startAt).getTime();
      const createdAt = new Date(appointment.createdAt).getTime();
      if (Number.isFinite(createdAt) && createdAt > startsAt - leadMinutes * 60_000) continue;

      const result = await notifyReminder(store, appointment);
      if (result.ok) sent += 1;
      else failed += 1;
    }
  }

  console.info(`[cron/reminders] ${scanned} analisados, ${sent} enviados, ${failed} falharam`);
  return NextResponse.json({ ok: true, scanned, sent, failed, leadMinutes });
}

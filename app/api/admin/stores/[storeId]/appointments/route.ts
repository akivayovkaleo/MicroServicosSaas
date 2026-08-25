import { ApiError, jsonOk, parseBody, requireStoreOwner, route } from '@/lib/server/api';
import { createAppointment } from '@/lib/server/booking';
import { notifyConfirmation } from '@/lib/server/notifications';
import { listAppointmentsInRange } from '@/lib/server/repository';
import { manualBookingSchema } from '@/lib/server/schemas';
import { isValidDate, todayInTimeZone } from '@/lib/scheduling/time';
import { getVertical } from '@/lib/verticals';

type Context = { params: Promise<{ storeId: string }> };

/** GET ?from=YYYY-MM-DD&to=YYYY-MM-DD — the agenda for a day or a week. */
export const GET = route(async (request: Request, context: Context) => {
  const { storeId } = await context.params;
  const { store } = await requireStoreOwner(request, storeId);

  const params = new URL(request.url).searchParams;
  const today = todayInTimeZone(store.timezone);
  const from = params.get('from') ?? today;
  const to = params.get('to') ?? from;

  if (!isValidDate(from) || !isValidDate(to)) throw new ApiError(400, 'Período inválido.');
  if (to < from) throw new ApiError(400, 'O fim do período é anterior ao início.');

  return jsonOk({ appointments: await listAppointmentsInRange(storeId, from, to) });
});

/**
 * Manual booking from the panel — the customer who phoned or walked in.
 *
 * `force` lets the owner book inside the lead time or outside opening hours,
 * because the person is standing at the counter and the rule is there to shape
 * the public link, not to overrule the owner.
 */
export const POST = route(async (request: Request, context: Context) => {
  const { storeId } = await context.params;
  const { store } = await requireStoreOwner(request, storeId);
  const body = await parseBody(request, manualBookingSchema);

  const extraDefs = getVertical(store.vertical).extraBookingFields;
  const extraFields: Record<string, string> = {};
  for (const field of extraDefs) {
    const value = (body.extraFields[field.id] ?? '').trim();
    if (value) extraFields[field.id] = value;
  }

  const { appointment } = await createAppointment({
    store,
    serviceId: body.serviceId,
    professionalId: body.professionalId,
    date: body.date,
    startTime: body.startTime,
    customer: {
      name: body.customerName,
      phone: body.customerPhone,
      email: body.customerEmail || null,
    },
    notes: body.notes,
    extraFields,
    source: 'painel',
    // Even when forcing, the overlap check inside the transaction still runs:
    // the owner may book off-hours, never on top of another appointment.
    allowOutsideRules: body.force,
  });

  const notification = body.notify ? await notifyConfirmation(store, appointment) : null;

  return jsonOk(
    { appointment, whatsappSent: notification?.ok ?? false },
    { status: 201 },
  );
});

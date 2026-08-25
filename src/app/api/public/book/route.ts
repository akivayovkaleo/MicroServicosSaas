import { ApiError, jsonOk, parseBody, route } from '@/lib/server/api';
import { createAppointment } from '@/lib/server/booking';
import { notifyConfirmation } from '@/lib/server/notifications';
import { getStoreBySlug } from '@/lib/server/repository';
import { publicBookingSchema } from '@/lib/server/schemas';
import { getVertical } from '@/lib/verticals';

/**
 * The one write the public page performs.
 *
 * Everything the browser sent is re-checked here against live data — the slot
 * is re-derived, not trusted — and the confirmation message is sent after the
 * appointment is safely written, so a WhatsApp failure never costs a booking.
 */
export const POST = route(async (request: Request) => {
  const body = await parseBody(request, publicBookingSchema);

  const store = await getStoreBySlug(body.slug);
  if (!store) throw new ApiError(404, 'Estabelecimento não encontrado.', 'store_not_found');

  if (store.plan === 'inativo') {
    throw new ApiError(
      403,
      'Os agendamentos online deste estabelecimento estão desativados no momento.',
      'store_inactive',
    );
  }

  // Only the fields this vertical declares are accepted, and required ones
  // must actually be filled — the browser is not the authority on either.
  const extraDefs = getVertical(store.vertical).extraBookingFields;
  const extraFields: Record<string, string> = {};
  for (const field of extraDefs) {
    const value = (body.extraFields[field.id] ?? '').trim();
    if (field.required && !value) {
      throw new ApiError(400, `Preencha o campo "${field.label}".`);
    }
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
    source: 'link_publico',
  });

  const notification = await notifyConfirmation(store, appointment);

  return jsonOk(
    {
      appointment: {
        id: appointment.id,
        date: appointment.date,
        startTime: appointment.startTime,
        endTime: appointment.endTime,
        serviceName: appointment.serviceName,
        professionalName: appointment.professionalName,
        customerName: appointment.customerName,
      },
      whatsappSent: notification.ok,
    },
    { status: 201 },
  );
});

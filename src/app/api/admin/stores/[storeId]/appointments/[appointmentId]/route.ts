import { ApiError, jsonOk, parseBody, requireStoreOwner, route } from '@/lib/server/api';
import { appointmentsRef, setAppointmentStatus } from '@/lib/server/repository';
import { appointmentStatusSchema } from '@/lib/server/schemas';
import { appointmentFromDoc } from '@/lib/server/serialize';

type Context = { params: Promise<{ storeId: string; appointmentId: string }> };

/** Concluído / cancelado / no-show — the three taps that run the day. */
export const PATCH = route(async (request: Request, context: Context) => {
  const { storeId, appointmentId } = await context.params;
  await requireStoreOwner(request, storeId);
  const body = await parseBody(request, appointmentStatusSchema);

  const ref = appointmentsRef(storeId).doc(appointmentId);
  if (!(await ref.get()).exists) throw new ApiError(404, 'Agendamento não encontrado.');

  await setAppointmentStatus(storeId, appointmentId, body.status);
  const updated = await ref.get();

  return jsonOk({ appointment: appointmentFromDoc(updated.id, updated.data() ?? {}) });
});

export const DELETE = route(async (request: Request, context: Context) => {
  const { storeId, appointmentId } = await context.params;
  await requireStoreOwner(request, storeId);

  const ref = appointmentsRef(storeId).doc(appointmentId);
  if (!(await ref.get()).exists) throw new ApiError(404, 'Agendamento não encontrado.');

  await ref.delete();
  return jsonOk({ deleted: true });
});

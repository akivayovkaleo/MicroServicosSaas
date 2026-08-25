import { ApiError, jsonOk, parseBody, requireStoreOwner, route } from '@/lib/server/api';
import { customersRef, listAppointmentsForCustomer } from '@/lib/server/repository';
import { customerUpdateSchema } from '@/lib/server/schemas';
import { customerFromDoc } from '@/lib/server/serialize';

type Context = { params: Promise<{ storeId: string; customerId: string }> };

/** One customer plus their full history — what the owner opens before a visit. */
export const GET = route(async (request: Request, context: Context) => {
  const { storeId, customerId } = await context.params;
  await requireStoreOwner(request, storeId);

  const snapshot = await customersRef(storeId).doc(customerId).get();
  if (!snapshot.exists) throw new ApiError(404, 'Cliente não encontrado.');

  return jsonOk({
    customer: customerFromDoc(snapshot.id, snapshot.data() ?? {}),
    appointments: await listAppointmentsForCustomer(storeId, customerId),
  });
});

export const PATCH = route(async (request: Request, context: Context) => {
  const { storeId, customerId } = await context.params;
  await requireStoreOwner(request, storeId);
  const body = await parseBody(request, customerUpdateSchema);

  const ref = customersRef(storeId).doc(customerId);
  if (!(await ref.get()).exists) throw new ApiError(404, 'Cliente não encontrado.');

  await ref.update({ ...body });
  const updated = await ref.get();

  return jsonOk({ customer: customerFromDoc(updated.id, updated.data() ?? {}) });
});

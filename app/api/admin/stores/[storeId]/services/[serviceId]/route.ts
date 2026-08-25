import { ApiError, jsonOk, parseBody, requireStoreOwner, route } from '@/lib/server/api';
import { appointmentsRef, professionalsRef, servicesRef } from '@/lib/server/repository';
import { serviceUpdateSchema } from '@/lib/server/schemas';
import { serviceFromDoc } from '@/lib/server/serialize';
import { FieldValue } from '@/lib/server/firebase-admin';
import { todayInTimeZone } from '@/lib/scheduling/time';

type Context = { params: Promise<{ storeId: string; serviceId: string }> };

export const PATCH = route(async (request: Request, context: Context) => {
  const { storeId, serviceId } = await context.params;
  await requireStoreOwner(request, storeId);
  const body = await parseBody(request, serviceUpdateSchema);

  const ref = servicesRef(storeId).doc(serviceId);
  const existing = await ref.get();
  if (!existing.exists) throw new ApiError(404, 'Serviço não encontrado.');

  await ref.update({ ...body });
  const updated = await ref.get();

  return jsonOk({ service: serviceFromDoc(updated.id, updated.data() ?? {}) });
});

/**
 * Deleting a service must not orphan a booked appointment, so a service with
 * appointments still ahead of it is deactivated instead of removed. The past
 * agenda keeps reading correctly either way, since appointments carry their
 * own copy of the service name and price.
 */
export const DELETE = route(async (request: Request, context: Context) => {
  const { storeId, serviceId } = await context.params;
  const { store } = await requireStoreOwner(request, storeId);

  const ref = servicesRef(storeId).doc(serviceId);
  const existing = await ref.get();
  if (!existing.exists) throw new ApiError(404, 'Serviço não encontrado.');

  const today = todayInTimeZone(store.timezone);
  const upcoming = await appointmentsRef(storeId)
    .where('serviceId', '==', serviceId)
    .where('date', '>=', today)
    .limit(1)
    .get();

  if (!upcoming.empty) {
    await ref.update({ active: false });
    return jsonOk({
      deleted: false,
      deactivated: true,
      message:
        'Este serviço tem agendamentos futuros, então foi desativado em vez de excluído. Ele não aparece mais no link público.',
    });
  }

  await ref.delete();

  // Drop the reference from every professional that performed it.
  const performers = await professionalsRef(storeId)
    .where('serviceIds', 'array-contains', serviceId)
    .get();

  if (!performers.empty) {
    const batch = professionalsRef(storeId).firestore.batch();
    for (const doc of performers.docs) {
      batch.update(doc.ref, { serviceIds: FieldValue.arrayRemove(serviceId) });
    }
    await batch.commit();
  }

  return jsonOk({ deleted: true });
});

import { ApiError, jsonOk, parseBody, requireStoreOwner, route } from '@/lib/server/api';
import { appointmentsRef, professionalsRef } from '@/lib/server/repository';
import { professionalUpdateSchema } from '@/lib/server/schemas';
import { professionalFromDoc } from '@/lib/server/serialize';
import { todayInTimeZone } from '@/lib/scheduling/time';

type Context = { params: Promise<{ storeId: string; professionalId: string }> };

export const PATCH = route(async (request: Request, context: Context) => {
  const { storeId, professionalId } = await context.params;
  await requireStoreOwner(request, storeId);
  const body = await parseBody(request, professionalUpdateSchema);

  const ref = professionalsRef(storeId).doc(professionalId);
  const existing = await ref.get();
  if (!existing.exists) throw new ApiError(404, 'Profissional não encontrado.');

  await ref.update({ ...body });
  const updated = await ref.get();

  return jsonOk({ professional: professionalFromDoc(updated.id, updated.data() ?? {}) });
});

/** Same rule as services: someone with a future agenda is deactivated, not lost. */
export const DELETE = route(async (request: Request, context: Context) => {
  const { storeId, professionalId } = await context.params;
  const { store } = await requireStoreOwner(request, storeId);

  const ref = professionalsRef(storeId).doc(professionalId);
  const existing = await ref.get();
  if (!existing.exists) throw new ApiError(404, 'Profissional não encontrado.');

  const today = todayInTimeZone(store.timezone);
  const upcoming = await appointmentsRef(storeId)
    .where('professionalId', '==', professionalId)
    .where('date', '>=', today)
    .limit(1)
    .get();

  if (!upcoming.empty) {
    await ref.update({ active: false });
    return jsonOk({
      deleted: false,
      deactivated: true,
      message:
        'Este profissional tem agendamentos futuros, então foi desativado em vez de excluído. Ele não aparece mais no link público.',
    });
  }

  await ref.delete();
  return jsonOk({ deleted: true });
});

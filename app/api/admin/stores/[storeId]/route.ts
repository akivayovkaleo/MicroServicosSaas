import { ApiError, jsonOk, parseBody, requireStoreOwner, route } from '@/lib/server/api';
import { db } from '@/lib/server/firebase-admin';
import { isSlugTaken, slugRef, storeRef } from '@/lib/server/repository';
import { updateStoreSchema } from '@/lib/server/schemas';
import { storeFromDoc } from '@/lib/server/serialize';

type Context = { params: Promise<{ storeId: string }> };

export const GET = route(async (request: Request, context: Context) => {
  const { storeId } = await context.params;
  const { store } = await requireStoreOwner(request, storeId);
  return jsonOk({ store });
});

export const PATCH = route(async (request: Request, context: Context) => {
  const { storeId } = await context.params;
  const { store } = await requireStoreOwner(request, storeId);
  const body = await parseBody(request, updateStoreSchema);

  const slugChanged = body.slug !== undefined && body.slug !== store.slug;
  if (slugChanged && (await isSlugTaken(body.slug!, storeId))) {
    throw new ApiError(409, 'Esse link já está em uso. Escolha outro.', 'slug_taken');
  }

  // The slug pointer and the store move together, or the public link breaks.
  await db().runTransaction(async (transaction) => {
    if (slugChanged) {
      const pointer = await transaction.get(slugRef(body.slug!));
      if (pointer.exists && pointer.data()?.storeId !== storeId) {
        throw new ApiError(409, 'Esse link já está em uso. Escolha outro.', 'slug_taken');
      }
      transaction.set(slugRef(body.slug!), { storeId, ownerUid: store.ownerUid });
      transaction.delete(slugRef(store.slug));
    }
    transaction.update(storeRef(storeId), { ...body });
  });

  const updated = await storeRef(storeId).get();
  return jsonOk({ store: storeFromDoc(updated.id, updated.data() ?? {}) });
});

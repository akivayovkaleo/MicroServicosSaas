import { ApiError, jsonOk, parseBody, requireUser, route } from '@/lib/server/api';
import { FieldValue, db } from '@/lib/server/firebase-admin';
import { isSlugTaken, listStoresForOwner, servicesRef, slugRef, storesRef } from '@/lib/server/repository';
import { createStoreSchema } from '@/lib/server/schemas';
import { storeFromDoc } from '@/lib/server/serialize';
import { getVertical } from '@/lib/verticals';

/** The stores the signed-in owner has. */
export const GET = route(async (request: Request) => {
  const user = await requireUser(request);
  return jsonOk({ stores: await listStoresForOwner(user.uid) });
});

/**
 * Onboarding.
 *
 * The slug is claimed through a document id in `slugs/`, which is the only
 * uniqueness guarantee Firestore offers: two owners racing for "studio-bela"
 * cannot both win, because the second `create` fails.
 */
export const POST = route(async (request: Request) => {
  const user = await requireUser(request);
  const body = await parseBody(request, createStoreSchema);

  if (await isSlugTaken(body.slug)) {
    throw new ApiError(409, 'Esse link já está em uso. Escolha outro.', 'slug_taken');
  }

  const vertical = getVertical(body.vertical);
  const storeRef = storesRef().doc();

  const payload = {
    name: body.name,
    slug: body.slug,
    vertical: vertical.id,
    logoUrl: null,
    coverPhotoUrl: null,
    primaryColor: body.primaryColor,
    address: body.address,
    phone: body.phone,
    whatsapp: body.whatsapp || body.phone,
    timezone: body.timezone,
    businessHours: body.businessHours,
    minLeadTimeMinutes: vertical.defaults.minLeadTimeMinutes,
    bookingHorizonDays: vertical.defaults.bookingHorizonDays,
    slotIntervalMinutes: vertical.defaults.slotIntervalMinutes,
    createdAt: FieldValue.serverTimestamp(),
    ownerUid: user.uid,
    plan: 'trial' as const,
  };

  try {
    await db().runTransaction(async (transaction) => {
      const pointer = await transaction.get(slugRef(body.slug));
      if (pointer.exists) {
        throw new ApiError(409, 'Esse link já está em uso. Escolha outro.', 'slug_taken');
      }
      transaction.create(storeRef, payload);
      transaction.create(slugRef(body.slug), { storeId: storeRef.id, ownerUid: user.uid });
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(500, 'Não foi possível criar o estabelecimento. Tente novamente.');
  }

  // A brand-new panel with an empty service list has nothing to demonstrate,
  // so the vertical's starter list is offered during onboarding.
  if (body.seedSampleServices) {
    const batch = db().batch();
    vertical.defaults.sampleServices.forEach((service, index) => {
      batch.create(servicesRef(storeRef.id).doc(), {
        ...service,
        description: '',
        active: true,
        order: index,
      });
    });
    await batch.commit().catch((error) => console.error('[stores] seed de serviços falhou', error));
  }

  const store = storeFromDoc(storeRef.id, { ...payload, createdAt: new Date() });
  return jsonOk({ store }, { status: 201 });
});

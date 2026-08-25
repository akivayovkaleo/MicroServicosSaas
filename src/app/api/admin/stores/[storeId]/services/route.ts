import { jsonOk, parseBody, requireStoreOwner, route } from '@/lib/server/api';
import { listServices, servicesRef } from '@/lib/server/repository';
import { serviceSchema } from '@/lib/server/schemas';
import { serviceFromDoc } from '@/lib/server/serialize';

type Context = { params: Promise<{ storeId: string }> };

export const GET = route(async (request: Request, context: Context) => {
  const { storeId } = await context.params;
  await requireStoreOwner(request, storeId);
  return jsonOk({ services: await listServices(storeId) });
});

export const POST = route(async (request: Request, context: Context) => {
  const { storeId } = await context.params;
  await requireStoreOwner(request, storeId);
  const body = await parseBody(request, serviceSchema);

  const ref = servicesRef(storeId).doc();
  await ref.set(body);

  return jsonOk({ service: serviceFromDoc(ref.id, body) }, { status: 201 });
});

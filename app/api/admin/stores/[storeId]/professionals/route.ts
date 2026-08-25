import { jsonOk, parseBody, requireStoreOwner, route } from '@/lib/server/api';
import { listProfessionals, professionalsRef } from '@/lib/server/repository';
import { professionalSchema } from '@/lib/server/schemas';
import { professionalFromDoc } from '@/lib/server/serialize';

type Context = { params: Promise<{ storeId: string }> };

export const GET = route(async (request: Request, context: Context) => {
  const { storeId } = await context.params;
  await requireStoreOwner(request, storeId);
  return jsonOk({ professionals: await listProfessionals(storeId) });
});

export const POST = route(async (request: Request, context: Context) => {
  const { storeId } = await context.params;
  await requireStoreOwner(request, storeId);
  const body = await parseBody(request, professionalSchema);

  const ref = professionalsRef(storeId).doc();
  await ref.set(body);

  return jsonOk({ professional: professionalFromDoc(ref.id, body) }, { status: 201 });
});

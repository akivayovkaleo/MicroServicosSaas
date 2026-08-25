import { jsonOk, requireUser, route } from '@/lib/server/api';
import { isSlugTaken } from '@/lib/server/repository';
import { isValidSlug } from '@/lib/format';

/** Live feedback while the owner types their public link. */
export const GET = route(async (request: Request) => {
  await requireUser(request);

  const params = new URL(request.url).searchParams;
  const slug = (params.get('slug') ?? '').trim();
  const exceptStoreId = params.get('storeId')?.trim() || undefined;

  if (!isValidSlug(slug)) {
    return jsonOk({
      available: false,
      reason: 'Use de 3 a 48 caracteres: letras, números e hífens.',
    });
  }

  const taken = await isSlugTaken(slug, exceptStoreId);
  return jsonOk({
    available: !taken,
    reason: taken ? 'Esse link já está em uso.' : null,
  });
});

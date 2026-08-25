import { randomUUID } from 'node:crypto';

import { ApiError, jsonOk, requireStoreOwner, route } from '@/lib/server/api';
import { bucket, storageBucketName } from '@/lib/server/firebase-admin';

type Context = { params: Promise<{ storeId: string }> };

const MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const KINDS = ['logo', 'cover', 'professional'] as const;
type Kind = (typeof KINDS)[number];

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * Image upload for the store logo, the cover photo and professional portraits.
 *
 * The file goes through the server rather than straight from the browser on
 * purpose: Storage rules cannot read Firestore, so they cannot tell whether
 * the signed-in user owns the store the path names. Here the ownership check
 * is the same one every other admin route runs.
 *
 * The returned URL carries a Firebase download token, which works whether or
 * not the bucket has uniform access enabled — no console setting required.
 */
export const POST = route(async (request: Request, context: Context) => {
  const { storeId } = await context.params;
  await requireStoreOwner(request, storeId);

  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  const kindValue = String(form?.get('kind') ?? 'logo');

  if (!(file instanceof File)) throw new ApiError(400, 'Nenhum arquivo enviado.');
  if (!KINDS.includes(kindValue as Kind)) throw new ApiError(400, 'Tipo de imagem inválido.');
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new ApiError(400, 'Formato não suportado. Envie uma imagem JPG, PNG ou WebP.');
  }
  if (file.size > MAX_BYTES) {
    throw new ApiError(413, 'Imagem muito grande. O limite é 4 MB.');
  }

  const extension = EXTENSIONS[file.type] ?? 'jpg';
  const objectPath = `stores/${storeId}/${kindValue}-${Date.now()}-${randomUUID().slice(0, 8)}.${extension}`;
  const token = randomUUID();

  const buffer = Buffer.from(await file.arrayBuffer());
  await bucket()
    .file(objectPath)
    .save(buffer, {
      resumable: false,
      contentType: file.type,
      metadata: {
        cacheControl: 'public, max-age=31536000, immutable',
        metadata: { firebaseStorageDownloadTokens: token },
      },
    });

  const url =
    `https://firebasestorage.googleapis.com/v0/b/${storageBucketName()}` +
    `/o/${encodeURIComponent(objectPath)}?alt=media&token=${token}`;

  return jsonOk({ url, path: objectPath }, { status: 201 });
});

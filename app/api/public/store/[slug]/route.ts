import { NextResponse } from 'next/server';

import { ApiError, jsonOk, route } from '@/lib/server/api';
import { publicStorePayload } from '@/lib/server/public-store';

/**
 * Everything the public booking page needs, in one request: the store's
 * branding, its active services and its active professionals. Nothing
 * sensitive — no customers, no appointments, no owner data — ever leaves here.
 */
export const GET = route(
  async (_request: Request, context: { params: Promise<{ slug: string }> }) => {
    const { slug } = await context.params;
    const payload = await publicStorePayload(slug);

    if (!payload) {
      throw new ApiError(404, 'Estabelecimento não encontrado.', 'store_not_found');
    }

    const response: NextResponse = jsonOk(payload);
    response.headers.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    return response;
  },
);

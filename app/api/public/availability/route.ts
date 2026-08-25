import { ApiError, jsonOk, route } from '@/lib/server/api';
import { ANY_PROFESSIONAL, getAvailabilityRange, getDayAvailability } from '@/lib/server/booking';
import { getStoreBySlug } from '@/lib/server/repository';
import { isValidDate, todayInTimeZone } from '@/lib/scheduling/time';

/**
 * Free slots for one day, or a strip of days when `days` is given — the strip
 * is what lets the date picker grey out full days before they are tapped.
 *
 * GET /api/public/availability?slug=…&serviceId=…&professionalId=any&date=…
 */
export const GET = route(async (request: Request) => {
  const params = new URL(request.url).searchParams;

  const slug = params.get('slug')?.trim();
  const serviceId = params.get('serviceId')?.trim();
  const professionalId = params.get('professionalId')?.trim() || ANY_PROFESSIONAL;

  if (!slug || !serviceId) {
    throw new ApiError(400, 'Informe a loja e o serviço.');
  }

  const store = await getStoreBySlug(slug);
  if (!store) throw new ApiError(404, 'Estabelecimento não encontrado.', 'store_not_found');

  const days = Number(params.get('days') ?? '1');
  const date = params.get('date')?.trim() || todayInTimeZone(store.timezone);
  if (!isValidDate(date)) throw new ApiError(400, 'Data inválida.');

  if (Number.isFinite(days) && days > 1) {
    const range = await getAvailabilityRange({
      store,
      serviceId,
      professionalId,
      from: date,
      days,
    });
    return jsonOk({ days: range });
  }

  const availability = await getDayAvailability({ store, serviceId, professionalId, date });
  return jsonOk({ days: [availability] });
});

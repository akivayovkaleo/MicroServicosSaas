import { ApiError, jsonOk, requireStoreOwner, route } from '@/lib/server/api';
import { ANY_PROFESSIONAL, getDayAvailability } from '@/lib/server/booking';
import { isValidDate, todayInTimeZone } from '@/lib/scheduling/time';

type Context = { params: Promise<{ storeId: string }> };

/** Same engine the public page uses, so the manual booking form agrees with it. */
export const GET = route(async (request: Request, context: Context) => {
  const { storeId } = await context.params;
  const { store } = await requireStoreOwner(request, storeId);

  const params = new URL(request.url).searchParams;
  const serviceId = params.get('serviceId')?.trim();
  if (!serviceId) throw new ApiError(400, 'Informe o serviço.');

  const date = params.get('date')?.trim() || todayInTimeZone(store.timezone);
  if (!isValidDate(date)) throw new ApiError(400, 'Data inválida.');

  const availability = await getDayAvailability({
    store,
    serviceId,
    professionalId: params.get('professionalId')?.trim() || ANY_PROFESSIONAL,
    date,
  });

  return jsonOk(availability);
});

import { jsonOk, requireStoreOwner, route } from '@/lib/server/api';
import { listCustomers, listRecentAppointments } from '@/lib/server/repository';

type Context = { params: Promise<{ storeId: string }> };

/**
 * The customer list, each row carrying the visit counters the owner actually
 * looks at. Counting happens here rather than in the browser so the panel
 * stays a single request.
 */
export const GET = route(async (request: Request, context: Context) => {
  const { storeId } = await context.params;
  await requireStoreOwner(request, storeId);

  const [customers, appointments] = await Promise.all([
    listCustomers(storeId),
    listRecentAppointments(storeId),
  ]);

  const stats = new Map<string, { total: number; completed: number; noShow: number; last: string | null }>();
  for (const appointment of appointments) {
    const entry = stats.get(appointment.customerId) ?? {
      total: 0,
      completed: 0,
      noShow: 0,
      last: null,
    };
    entry.total += 1;
    if (appointment.status === 'concluido') entry.completed += 1;
    if (appointment.status === 'no_show') entry.noShow += 1;
    if (!entry.last || appointment.startAt > entry.last) entry.last = appointment.startAt;
    stats.set(appointment.customerId, entry);
  }

  return jsonOk({
    customers: customers.map((customer) => ({
      ...customer,
      stats: stats.get(customer.id) ?? { total: 0, completed: 0, noShow: 0, last: null },
    })),
  });
});

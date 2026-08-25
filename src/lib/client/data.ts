'use client';

import { isDemoMode } from '../demo/config';
import {
  demoAvailability,
  demoCreateAppointment,
  demoCreateStore,
  demoDeleteAppointment,
  demoDeleteProfessional,
  demoDeleteService,
  demoGetStore,
  demoGetStoreBySlug,
  demoListAllAppointments,
  demoListAppointments,
  demoListCustomers,
  demoListProfessionals,
  demoListServices,
  demoListStores,
  demoSaveProfessional,
  demoSaveService,
  demoSetAppointmentStatus,
  demoSlugTaken,
  demoUpdateCustomer,
  demoUpdateStore,
} from '../demo/db';
import { getVertical } from '../verticals';
import type {
  DayAvailability,
  PublicStorePayload,
} from '../public-types';
import type {
  Appointment,
  AppointmentStatus,
  Customer,
  PaymentKind,
  PaymentMethod,
  Professional,
  Service,
  Store,
} from '../types';
import { ApiClientError, apiDelete, apiGet, apiPatch, apiPost, publicFetch } from './api';

/**
 * Camada única de acesso a dados do navegador.
 *
 * Cada função tem dois caminhos: o modo demonstração, que resolve tudo no
 * localStorage, e o modo real, que chama as rotas /api. Nenhuma tela sabe qual
 * dos dois está ativo — é o que permite prototipar sem banco e publicar sem
 * reescrever componente nenhum.
 */

const demo = isDemoMode;

function fail(message: string): never {
  throw new ApiClientError(400, message);
}

/** Executa a operação simulada convertendo erro em algo que a tela mostra. */
function attempt<T>(operation: () => T): Promise<T> {
  try {
    return Promise.resolve(operation());
  } catch (error) {
    return Promise.reject(
      error instanceof Error ? new ApiClientError(409, error.message) : error,
    );
  }
}

// ----------------------------------------------------------------- lojas

export async function fetchStores(uid: string): Promise<Store[]> {
  if (demo()) return attempt(() => demoListStores(uid));
  return (await apiGet<{ stores: Store[] }>('/api/admin/stores')).stores;
}

export async function fetchStore(storeId: string): Promise<Store> {
  if (demo()) {
    return attempt(() => demoGetStore(storeId) ?? fail('Estabelecimento não encontrado.'));
  }
  return (await apiGet<{ store: Store }>(`/api/admin/stores/${storeId}`)).store;
}

export async function createStore(input: Record<string, unknown>): Promise<Store> {
  if (demo()) {
    return attempt(() => {
      if (demoSlugTaken(String(input.slug))) fail('Esse link já está em uso. Escolha outro.');
      const vertical = getVertical(String(input.vertical));

      return demoCreateStore({
        name: String(input.name),
        slug: String(input.slug),
        vertical: vertical.id,
        logoUrl: null,
        coverPhotoUrl: null,
        primaryColor: String(input.primaryColor ?? '#7C3AED'),
        address: String(input.address ?? ''),
        phone: String(input.phone ?? ''),
        whatsapp: String(input.whatsapp ?? input.phone ?? ''),
        timezone: String(input.timezone ?? 'America/Sao_Paulo'),
        businessHours: input.businessHours as Store['businessHours'],
        minLeadTimeMinutes: vertical.defaults.minLeadTimeMinutes,
        bookingHorizonDays: vertical.defaults.bookingHorizonDays,
        slotIntervalMinutes: vertical.defaults.slotIntervalMinutes,
        ownerUid: String(input.ownerUid),
        plan: 'trial',
      });
    });
  }
  return (await apiPost<{ store: Store }>('/api/admin/stores', input)).store;
}

export async function updateStore(storeId: string, patch: Partial<Store>): Promise<Store> {
  if (demo()) return attempt(() => demoUpdateStore(storeId, patch));
  return (await apiPatch<{ store: Store }>(`/api/admin/stores/${storeId}`, patch)).store;
}

export async function checkSlug(
  slug: string,
  storeId?: string,
): Promise<{ available: boolean; reason: string | null }> {
  if (demo()) {
    const taken = demoSlugTaken(slug, storeId);
    return { available: !taken, reason: taken ? 'Esse link já está em uso.' : null };
  }

  const query = new URLSearchParams({ slug, ...(storeId ? { storeId } : {}) });
  return apiGet<{ available: boolean; reason: string | null }>(
    `/api/admin/slug-check?${query.toString()}`,
  );
}

// -------------------------------------------------------------- catálogo

export async function fetchServices(storeId: string): Promise<Service[]> {
  if (demo()) return attempt(() => demoListServices(storeId));
  return (await apiGet<{ services: Service[] }>(`/api/admin/stores/${storeId}/services`)).services;
}

export async function saveService(
  storeId: string,
  service: Omit<Service, 'id'> & { id?: string },
): Promise<Service> {
  if (demo()) return attempt(() => demoSaveService(storeId, service as Service));

  const path = `/api/admin/stores/${storeId}/services`;
  const response = service.id
    ? await apiPatch<{ service: Service }>(`${path}/${service.id}`, service)
    : await apiPost<{ service: Service }>(path, service);
  return response.service;
}

export async function deleteService(
  storeId: string,
  serviceId: string,
  timezone: string,
): Promise<{ deleted: boolean; message?: string }> {
  if (demo()) {
    return attempt(() => {
      const result = demoDeleteService(storeId, serviceId, timezone);
      return result.deleted
        ? result
        : {
            deleted: false,
            message:
              'Este serviço tem agendamentos futuros, então foi desativado em vez de excluído. Ele não aparece mais no link público.',
          };
    });
  }
  return apiDelete(`/api/admin/stores/${storeId}/services/${serviceId}`);
}

export async function fetchProfessionals(storeId: string): Promise<Professional[]> {
  if (demo()) return attempt(() => demoListProfessionals(storeId));
  return (
    await apiGet<{ professionals: Professional[] }>(`/api/admin/stores/${storeId}/professionals`)
  ).professionals;
}

export async function saveProfessional(
  storeId: string,
  professional: Omit<Professional, 'id'> & { id?: string },
): Promise<Professional> {
  if (demo()) return attempt(() => demoSaveProfessional(storeId, professional as Professional));

  const path = `/api/admin/stores/${storeId}/professionals`;
  const response = professional.id
    ? await apiPatch<{ professional: Professional }>(`${path}/${professional.id}`, professional)
    : await apiPost<{ professional: Professional }>(path, professional);
  return response.professional;
}

export async function deleteProfessional(
  storeId: string,
  professionalId: string,
  timezone: string,
): Promise<{ deleted: boolean; message?: string }> {
  if (demo()) {
    return attempt(() => {
      const result = demoDeleteProfessional(storeId, professionalId, timezone);
      return result.deleted
        ? result
        : {
            deleted: false,
            message:
              'Este profissional tem agendamentos futuros, então foi desativado em vez de excluído.',
          };
    });
  }
  return apiDelete(`/api/admin/stores/${storeId}/professionals/${professionalId}`);
}

// -------------------------------------------------------------- clientes

export interface CustomerStats {
  total: number;
  completed: number;
  noShow: number;
  last: string | null;
  spent: number;
}

export interface CustomerWithStats extends Customer {
  stats: CustomerStats;
}

/** Contadores por cliente, calculados a partir do histórico de agendamentos. */
export function buildCustomerStats(appointments: Appointment[]): Map<string, CustomerStats> {
  const stats = new Map<string, CustomerStats>();

  for (const appointment of appointments) {
    const entry = stats.get(appointment.customerId) ?? {
      total: 0,
      completed: 0,
      noShow: 0,
      last: null,
      spent: 0,
    };

    entry.total += 1;
    if (appointment.status === 'concluido') {
      entry.completed += 1;
      entry.spent += appointment.servicePrice;
    }
    if (appointment.status === 'no_show') entry.noShow += 1;
    if (!entry.last || appointment.startAt > entry.last) entry.last = appointment.startAt;

    stats.set(appointment.customerId, entry);
  }

  return stats;
}

export async function fetchCustomers(storeId: string): Promise<CustomerWithStats[]> {
  if (demo()) {
    return attempt(() => {
      const stats = buildCustomerStats(demoListAllAppointments(storeId));
      return demoListCustomers(storeId).map((customer) => ({
        ...customer,
        stats: stats.get(customer.id) ?? { total: 0, completed: 0, noShow: 0, last: null, spent: 0 },
      }));
    });
  }
  return (
    await apiGet<{ customers: CustomerWithStats[] }>(`/api/admin/stores/${storeId}/customers`)
  ).customers;
}

export async function fetchCustomerHistory(
  storeId: string,
  customerId: string,
): Promise<{ customer: Customer; appointments: Appointment[] }> {
  if (demo()) {
    return attempt(() => {
      const customer =
        demoListCustomers(storeId).find((entry) => entry.id === customerId) ??
        fail('Cliente não encontrado.');
      const appointments = demoListAllAppointments(storeId).filter(
        (appointment) => appointment.customerId === customerId,
      );
      return { customer, appointments };
    });
  }
  return apiGet(`/api/admin/stores/${storeId}/customers/${customerId}`);
}

export async function updateCustomer(
  storeId: string,
  customerId: string,
  patch: Partial<Customer>,
): Promise<Customer> {
  if (demo()) return attempt(() => demoUpdateCustomer(storeId, customerId, patch));
  return (
    await apiPatch<{ customer: Customer }>(
      `/api/admin/stores/${storeId}/customers/${customerId}`,
      patch,
    )
  ).customer;
}

// ---------------------------------------------------------- agendamentos

export async function fetchAppointments(
  storeId: string,
  from: string,
  to: string,
): Promise<Appointment[]> {
  if (demo()) return attempt(() => demoListAppointments(storeId, from, to));
  return (
    await apiGet<{ appointments: Appointment[] }>(
      `/api/admin/stores/${storeId}/appointments?from=${from}&to=${to}`,
    )
  ).appointments;
}

export async function fetchAllAppointments(storeId: string): Promise<Appointment[]> {
  if (demo()) return attempt(() => demoListAllAppointments(storeId));
  return (
    await apiGet<{ appointments: Appointment[] }>(
      `/api/admin/stores/${storeId}/appointments?from=0000-01-01&to=9999-12-31`,
    )
  ).appointments;
}

export async function setAppointmentStatus(
  storeId: string,
  appointmentId: string,
  status: AppointmentStatus,
): Promise<Appointment> {
  if (demo()) return attempt(() => demoSetAppointmentStatus(storeId, appointmentId, status));
  return (
    await apiPatch<{ appointment: Appointment }>(
      `/api/admin/stores/${storeId}/appointments/${appointmentId}`,
      { status },
    )
  ).appointment;
}

export async function deleteAppointment(storeId: string, appointmentId: string): Promise<void> {
  if (demo()) {
    await attempt(() => demoDeleteAppointment(storeId, appointmentId));
    return;
  }
  await apiDelete(`/api/admin/stores/${storeId}/appointments/${appointmentId}`);
}

export interface ManualBookingInput {
  serviceId: string;
  professionalId: string;
  date: string;
  startTime: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  notes?: string;
  extraFields?: Record<string, string>;
  force?: boolean;
  notify?: boolean;
}

export async function createManualAppointment(
  store: Store,
  input: ManualBookingInput,
): Promise<Appointment> {
  if (demo()) {
    return attempt(() =>
      demoCreateAppointment({
        store,
        serviceId: input.serviceId,
        professionalId: input.professionalId,
        date: input.date,
        startTime: input.startTime,
        customer: {
          name: input.customerName,
          phone: input.customerPhone,
          email: input.customerEmail || null,
        },
        notes: input.notes,
        extraFields: input.extraFields,
        source: 'painel',
        allowOutsideRules: input.force,
      }),
    );
  }
  return (
    await apiPost<{ appointment: Appointment }>(
      `/api/admin/stores/${store.id}/appointments`,
      input,
    )
  ).appointment;
}

// ------------------------------------------------------- disponibilidade

export async function fetchAdminAvailability(
  store: Store,
  serviceId: string,
  professionalId: string,
  date: string,
): Promise<DayAvailability> {
  if (demo()) {
    const [day] = demoAvailability({
      store,
      serviceId,
      professionalId,
      from: date,
      days: 1,
    });
    return day;
  }

  const query = new URLSearchParams({ serviceId, professionalId, date });
  return apiGet<DayAvailability>(
    `/api/admin/stores/${store.id}/availability?${query.toString()}`,
  );
}

// -------------------------------------------------------- link público

export async function fetchPublicStore(slug: string): Promise<PublicStorePayload | null> {
  if (demo()) {
    const store = demoGetStoreBySlug(slug);
    if (!store) return null;

    const vertical = getVertical(store.vertical);
    return {
      store: {
        id: store.id,
        name: store.name,
        slug: store.slug,
        vertical: store.vertical,
        logoUrl: store.logoUrl,
        coverPhotoUrl: store.coverPhotoUrl,
        primaryColor: store.primaryColor,
        address: store.address,
        phone: store.phone,
        whatsapp: store.whatsapp,
        timezone: store.timezone,
        businessHours: store.businessHours,
        bookingHorizonDays: store.bookingHorizonDays,
      },
      services: demoListServices(store.id, true).map((service) => ({
        id: service.id,
        name: service.name,
        description: service.description,
        durationMinutes: service.durationMinutes,
        price: service.price,
        category: service.category,
        depositPercent: service.depositPercent,
      })),
      professionals: demoListProfessionals(store.id, true).map((pro) => ({
        id: pro.id,
        name: pro.name,
        photoUrl: pro.photoUrl,
        serviceIds: pro.serviceIds,
      })),
      terms: vertical.terms,
      extraFields: vertical.extraBookingFields,
    };
  }

  try {
    return await publicFetch<PublicStorePayload>(`/api/public/store/${encodeURIComponent(slug)}`);
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 404) return null;
    throw error;
  }
}

export async function fetchPublicAvailability(input: {
  slug: string;
  serviceId: string;
  professionalId: string;
  date: string;
  days: number;
}): Promise<DayAvailability[]> {
  if (demo()) {
    const store = demoGetStoreBySlug(input.slug);
    if (!store) return [];
    return demoAvailability({
      store,
      serviceId: input.serviceId,
      professionalId: input.professionalId,
      from: input.date,
      days: input.days,
    });
  }

  const query = new URLSearchParams({
    slug: input.slug,
    serviceId: input.serviceId,
    professionalId: input.professionalId,
    date: input.date,
    days: String(input.days),
  });
  return (await publicFetch<{ days: DayAvailability[] }>(
    `/api/public/availability?${query.toString()}`,
  )).days;
}

export interface PublicBookingInput {
  slug: string;
  serviceId: string;
  professionalId: string;
  date: string;
  startTime: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  notes?: string;
  extraFields?: Record<string, string>;
  payment?: { method: PaymentMethod; kind: PaymentKind } | null;
}

export interface PublicBookingResult {
  appointment: Appointment;
  whatsappSent: boolean;
}

export async function submitPublicBooking(
  input: PublicBookingInput,
): Promise<PublicBookingResult> {
  if (demo()) {
    return attempt(() => {
      const store = demoGetStoreBySlug(input.slug) ?? fail('Estabelecimento não encontrado.');
      const appointment = demoCreateAppointment({
        store,
        serviceId: input.serviceId,
        professionalId: input.professionalId,
        date: input.date,
        startTime: input.startTime,
        customer: {
          name: input.customerName,
          phone: input.customerPhone,
          email: input.customerEmail || null,
        },
        notes: input.notes,
        extraFields: input.extraFields,
        source: 'link_publico',
        payment: input.payment ?? null,
      });
      // Na demo o envio é simulado: a confirmação aparece no console do navegador.
      console.info('[demo] WhatsApp simulado para', appointment.customerPhone);
      return { appointment, whatsappSent: true };
    });
  }

  return publicFetch<PublicBookingResult>('/api/public/book', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

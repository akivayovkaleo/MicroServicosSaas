import 'server-only';

import { getStoreBySlug, listProfessionals, listServices } from './repository';
import type { Professional, Service, Store, Vertical } from '../types';
import { getVertical, type ExtraFieldDef } from '../verticals';

/**
 * The public projection of a store.
 *
 * A separate shape, not the internal one: `ownerUid`, `plan` and the WhatsApp
 * settings must not reach a page anyone on the internet can open.
 */
export interface PublicStore {
  id: string;
  name: string;
  slug: string;
  vertical: Vertical;
  logoUrl: string | null;
  coverPhotoUrl: string | null;
  primaryColor: string;
  address: string;
  phone: string;
  whatsapp: string;
  timezone: string;
  businessHours: Store['businessHours'];
  bookingHorizonDays: number;
}

export interface PublicService {
  id: string;
  name: string;
  description: string;
  durationMinutes: number;
  price: number;
  category: string;
}

export interface PublicProfessional {
  id: string;
  name: string;
  photoUrl: string | null;
  serviceIds: string[];
}

export interface PublicStorePayload {
  store: PublicStore;
  services: PublicService[];
  professionals: PublicProfessional[];
  terms: ReturnType<typeof getVertical>['terms'];
  extraFields: ExtraFieldDef[];
}

export function toPublicStore(store: Store): PublicStore {
  return {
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
  };
}

function toPublicService(service: Service): PublicService {
  return {
    id: service.id,
    name: service.name,
    description: service.description,
    durationMinutes: service.durationMinutes,
    price: service.price,
    category: service.category,
  };
}

function toPublicProfessional(professional: Professional): PublicProfessional {
  return {
    id: professional.id,
    name: professional.name,
    photoUrl: professional.photoUrl,
    serviceIds: professional.serviceIds,
  };
}

export async function publicStorePayload(slug: string): Promise<PublicStorePayload | null> {
  const store = await getStoreBySlug(slug);
  if (!store) return null;

  const [services, professionals] = await Promise.all([
    listServices(store.id, { onlyActive: true }),
    listProfessionals(store.id, { onlyActive: true }),
  ]);

  const vertical = getVertical(store.vertical);

  return {
    store: toPublicStore(store),
    services: services.map(toPublicService),
    professionals: professionals.map(toPublicProfessional),
    terms: vertical.terms,
    extraFields: vertical.extraBookingFields,
  };
}

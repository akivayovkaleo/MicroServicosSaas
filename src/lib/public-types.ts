import type { BusinessHours, Vertical } from './types';
import type { ExtraFieldDef, VerticalConfig } from './verticals';

/**
 * Projeção pública de uma loja.
 *
 * Um tipo separado do interno, de propósito: `ownerUid`, `plan` e as
 * configurações de WhatsApp não podem chegar a uma página que qualquer pessoa
 * abre. Vive fora de lib/server para que o modo demonstração, que roda no
 * navegador, possa montar a mesma estrutura.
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
  businessHours: BusinessHours;
  bookingHorizonDays: number;
}

export interface PublicService {
  id: string;
  name: string;
  description: string;
  durationMinutes: number;
  price: number;
  category: string;
  /** Percentual cobrado como sinal para segurar a reserva. */
  depositPercent: number;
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
  terms: VerticalConfig['terms'];
  extraFields: ExtraFieldDef[];
}

export interface DayAvailability {
  date: string;
  slots: string[];
  /** Quais profissionais estão livres em cada horário. */
  bySlot: Record<string, string[]>;
}

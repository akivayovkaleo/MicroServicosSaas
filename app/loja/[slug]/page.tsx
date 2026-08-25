import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { publicStorePayload, type PublicStorePayload } from '@/lib/server/public-store';
import { isAdminConfigured } from '@/lib/server/firebase-admin';
import { BookingFlow } from './booking-flow';
import { ConfigMissing } from './config-missing';

/**
 * The public booking page — the product's shop window.
 *
 * Rendered on the server so the first paint already carries the store's
 * branding, services and team; only the live availability is fetched from the
 * browser. Revalidated rather than fully dynamic, because this page has to be
 * quick on a phone with a mediocre connection.
 */

export const revalidate = 60;

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string): Promise<PublicStorePayload | null> {
  try {
    return await publicStorePayload(slug);
  } catch (error) {
    console.error('[loja] falha ao carregar', slug, error);
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!isAdminConfigured()) return { title: 'Agendamento' };

  const payload = await load(slug);
  if (!payload) return { title: 'Estabelecimento não encontrado' };

  const { store, terms } = payload;
  const description = store.address
    ? `${terms.bookCta} em ${store.name} — ${store.address}.`
    : `${terms.bookCta} em ${store.name} online, em poucos toques.`;

  return {
    title: `${store.name} — ${terms.bookCta}`,
    description,
    openGraph: {
      title: `${store.name} — ${terms.bookCta}`,
      description,
      type: 'website',
      images: store.coverPhotoUrl ? [store.coverPhotoUrl] : undefined,
    },
    robots: { index: true, follow: true },
  };
}

export default async function StorePage({ params }: Props) {
  const { slug } = await params;

  // A missing backend must explain itself, not render an empty page.
  if (!isAdminConfigured()) return <ConfigMissing />;

  const payload = await load(slug);
  if (!payload) notFound();

  return <BookingFlow payload={payload} />;
}

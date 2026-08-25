import type { Metadata } from 'next';

import { StoreScreen } from './store-screen';
import { isDemoMode } from '@/lib/demo/config';
import { isAdminConfigured } from '@/lib/server/firebase-admin';
import { publicStorePayload, type PublicStorePayload } from '@/lib/server/public-store';

/**
 * Link público do estabelecimento — a vitrine do produto.
 *
 * Com backend configurado, a página já sai do servidor com a marca, os
 * serviços e a equipe no HTML: é rápida no celular e indexável. No modo
 * demonstração os dados moram no navegador, então o servidor entrega a casca
 * e o cliente preenche.
 */

export const revalidate = 60;

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string): Promise<PublicStorePayload | null> {
  // Sem Admin SDK não há o que ler no servidor; a demo resolve no cliente.
  if (isDemoMode() || !isAdminConfigured()) return null;

  try {
    return await publicStorePayload(slug);
  } catch (error) {
    console.error('[loja] falha ao carregar', slug, error);
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const payload = await load(slug);

  if (!payload) {
    return {
      title: 'Agendar horário',
      description: 'Escolha o serviço, veja os horários livres e agende em menos de um minuto.',
    };
  }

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
  return <StoreScreen slug={slug} initialPayload={await load(slug)} />;
}

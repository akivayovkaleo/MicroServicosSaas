import type { Metadata } from 'next';

import { VillageDashboard } from './village-dashboard';

export const metadata: Metadata = {
  title: 'A Vila — controle financeiro',
  description:
    'Seu mês vira uma vila: cada categoria de gasto é uma construção, e o orçamento decide se ela prospera, entra em obras ou pega fogo.',
};

export default function VilaPage() {
  return <VillageDashboard />;
}

export interface RewardCatalogItem {
  id: string; // la app asocia una imagen a cada id
  title: string;
  sponsor: string;
  validityLabel: string;
}

export const REWARD_CATALOG: readonly RewardCatalogItem[] = [
  {
    id: 'rew-andar-10',
    title: '10 % en zapatos para caminar',
    sponsor: 'Ofrecido por Andar',
    validityLabel: 'Ofrecido por Andar. Vence en 30 días.',
  },
  {
    id: 'rew-gota-50',
    title: 'Botella de agua a mitad de precio',
    sponsor: 'Ofrecido por Gota',
    validityLabel: 'Ofrecido por Gota. Vence en 30 días.',
  },
  {
    id: 'rew-farmacia-bp',
    title: 'Toma de presión gratis',
    sponsor: 'En farmacias aliadas',
    validityLabel: 'En farmacias aliadas. Vence en 30 días.',
  },
];

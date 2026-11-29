// Dados da importação inicial. Mês atual do seed: novembro/2026.
export const SEED_MONTH = '2026-11-01';

export const SEED_CATEGORIES = [
  'Roupas e calçados',
  'Eletrônicos',
  'Lazer',
  'Viagem',
  'Assinaturas',
  'Seguros',
  'Telefonia',
  'Mercado',
  'Compras online',
  'Transporte',
  'Taxas',
] as const;

type Cat = (typeof SEED_CATEGORIES)[number];

/** [descrição, valor da parcela, parcela atual, total, categoria] */
export const SEED_PLANS: [string, number, number, number, Cat][] = [
  ['Renner', 116.6, 2, 3, 'Roupas e calçados'],
  ['Bershka', 142.55, 2, 3, 'Roupas e calçados'],
  ['Computador vovô', 60.0, 7, 10, 'Eletrônicos'],
  ['Ticket Master', 151.23, 2, 4, 'Lazer'],
  ['New Balance', 99.99, 5, 8, 'Roupas e calçados'],
  ['Latam', 218.75, 2, 4, 'Viagem'],
  ['Airbnb', 94.0, 2, 4, 'Viagem'],
  ['Zerezes', 160.0, 4, 5, 'Roupas e calçados'],
  ['Celular vovó', 82.0, 4, 6, 'Eletrônicos'],
  ['Bershka', 63.48, 1, 3, 'Roupas e calçados'],
  ['Zara', 93.0, 1, 3, 'Roupas e calçados'],
  ['Clickbus', 58.58, 1, 3, 'Viagem'],
];

export const SEED_RECURRING: [string, number, Cat][] = [
  ['YouTube', 53.9, 'Assinaturas'],
  ['Seguro de vida', 17.34, 'Seguros'],
  ['Claude', 114.0, 'Assinaturas'],
  ['Seguro celular', 56.29, 'Seguros'],
  ['Google One', 4.5, 'Assinaturas'],
  ['Plano celular', 42.59, 'Telefonia'],
];

export const SEED_AVULSOS: [string, number, Cat][] = [
  ['Mercado', 70.0, 'Mercado'],
  ['Mercado Livre', 54.31, 'Compras online'],
  ['IOF internacional', 4.0, 'Taxas'],
  ['Uber', 11.94, 'Transporte'],
  ['Shopee', 89.17, 'Compras online'],
  ['Mercado', 132.0, 'Mercado'],
  ['Renner', 59.6, 'Roupas e calçados'],
];

// Conferência (em centavos)
export const EXPECTED_NOV_CENTS = 204982;
export const EXPECTED_DEC_CENTS = 162880;

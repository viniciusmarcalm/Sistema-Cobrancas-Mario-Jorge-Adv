// ─── Aging ────────────────────────────────────────────────────────────────────
export const AGING_KEYS = [
  'Vencimento futuro',
  '1–30 dias',
  '31–60 dias',
  '61–90 dias',
  '91–120 dias',
  '121–180 dias',
  '181–360 dias',
  '360+ dias',
];

export const AGING_COLORS = {
  'Vencimento futuro': '#94a3b8',
  '1–30 dias':         '#ca8a04',
  '31–60 dias':        '#f97316',
  '61–90 dias':        '#ea580c',
  '91–120 dias':       '#dc2626',
  '121–180 dias':      '#b91c1c',
  '181–360 dias':      '#991b1b',
  '360+ dias':         '#7f1d1d',
};

export const AGING_LABELS = {
  'Vencimento futuro': 'Futuro',
  '1–30 dias':         '1–30d',
  '31–60 dias':        '31–60d',
  '61–90 dias':        '61–90d',
  '91–120 dias':       '91–120d',
  '121–180 dias':      '121–180d',
  '181–360 dias':      '181–360d',
  '360+ dias':         '360+d',
};

// ─── Prioridade ───────────────────────────────────────────────────────────────
/** Limiares usados em formatters.js (getPriority) e dataProcessor.js */
export const PRIORITY_THRESHOLDS = {
  valorAlta:  10000,
  diasAlta:      60,
  valorMedia:  3000,
  diasMedia:     30,
};

export const PRIORITY_CONFIG = {
  alta:  { label: '🔴 Alta',  cls: 'badge-red',    order: 0 },
  media: { label: '🟡 Média', cls: 'badge-yellow', order: 1 },
  baixa: { label: '🟢 Baixa', cls: 'badge-green',  order: 2 },
};

// ─── Composição do Recebimento (Novo vs Velho) ────────────────────────────────
export const COMPOSITION_BUCKETS = [
  { key: 'novo', label: 'Mesmo mês (no prazo)',  color: '#16a34a', textColor: 'text-green-700',  bg: 'bg-green-100'  },
  { key: '1m',   label: '1 mês de atraso',        color: '#ca8a04', textColor: 'text-yellow-700', bg: 'bg-yellow-100' },
  { key: '2m',   label: '2 meses de atraso',       color: '#ea580c', textColor: 'text-orange-700', bg: 'bg-orange-100' },
  { key: '3m',   label: '3+ meses de atraso',      color: '#dc2626', textColor: 'text-red-700',    bg: 'bg-red-100'    },
];

import { useState, useMemo } from 'react';
import {
  PhoneMissed, PhoneCall, HandCoins, BadgeCheck, CalendarClock, Banknote,
  TrendingUp, Users, Target, Clock, DollarSign, ChevronDown, ChevronUp,
  CheckCircle2, AlertCircle, Edit3, Save, BarChart2,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { fmtBRL, fmtPct } from '../utils/formatters';

// ─── Period helpers ───────────────────────────────────────────────────────────

const mesAtual = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const mesAnterior = () => {
  const d = new Date();
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

function getPeriodFilter(periodo) {
  const now = Date.now();
  const mes = mesAtual();
  const mesAnt = mesAnterior();
  return (isoDate) => {
    if (periodo === 'tudo') return true;
    const d = new Date(isoDate);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (periodo === 'mes_atual')    return key === mes;
    if (periodo === 'mes_anterior') return key === mesAnt;
    if (periodo === 'ultimos_30')   return (now - d.getTime()) <= 30 * 86400000;
    return true;
  };
}

// ─── Compute funil data ───────────────────────────────────────────────────────

function computeFunil(clientes, periodo) {
  const inPeriod = getPeriodFilter(periodo);

  const allInt = clientes.flatMap(c =>
    c.interacoes
      .filter(i => inPeriod(i.data))
      .map(i => ({ ...i, clienteNome: c.nome, clienteId: c.id }))
  );

  const byTipo = (tipo) => allInt.filter(i => i.tipo === tipo);

  const tentativas       = byTipo('tentativa_contato');
  const cpcs             = byTipo('cpc');
  const propostas        = byTipo('proposta');
  const acordos          = byTipo('acordo');
  const promessas        = byTipo('promessa_pagamento');
  const liquidacoes      = byTipo('liquidacao');

  const totalContatos    = tentativas.length + cpcs.length;
  const taxaCPC          = totalContatos > 0 ? (cpcs.length / totalContatos) * 100 : 0;
  const taxaConversao    = cpcs.length > 0 ? (acordos.length / cpcs.length) * 100 : 0;
  const taxaProposta     = cpcs.length > 0 ? (propostas.length / cpcs.length) * 100 : 0;
  const ppa              = acordos.length > 0 ? (liquidacoes.length / acordos.length) * 100 : 0;

  const valorAcordado    = acordos.reduce((s, i) => s + (i.metadados?.valorAcordado || 0), 0);
  const valorLiquidado   = liquidacoes.reduce((s, i) => s + (i.metadados?.valorLiquidado || 0), 0);
  const ticketMedio      = acordos.length > 0 ? valorAcordado / acordos.length : 0;

  const cpcComDuracao    = cpcs.filter(i => i.metadados?.duracao > 0);
  const talkTimeTotal    = cpcComDuracao.reduce((s, i) => s + (i.metadados.duracao || 0), 0);
  const talkTimeMedia    = cpcComDuracao.length > 0 ? talkTimeTotal / cpcComDuracao.length : 0;

  // Por operador
  const byOp = {};
  allInt.forEach(i => {
    const op = i.metadados?.operador?.trim() || 'Sem operador';
    if (!byOp[op]) byOp[op] = { operador: op, tentativas: 0, cpcs: 0, propostas: 0, acordos: 0, liquidacoes: 0, valorAcordado: 0, valorLiquidado: 0, talkTotal: 0, talkCount: 0 };
    const e = byOp[op];
    if (i.tipo === 'tentativa_contato') e.tentativas++;
    if (i.tipo === 'cpc') { e.cpcs++; if (i.metadados?.duracao > 0) { e.talkTotal += i.metadados.duracao; e.talkCount++; } }
    if (i.tipo === 'proposta') e.propostas++;
    if (i.tipo === 'acordo') { e.acordos++; e.valorAcordado += i.metadados?.valorAcordado || 0; }
    if (i.tipo === 'liquidacao') { e.liquidacoes++; e.valorLiquidado += i.metadados?.valorLiquidado || 0; }
  });

  const operadores = Object.values(byOp)
    .map(e => ({
      ...e,
      taxaCPC:       (e.tentativas + e.cpcs) > 0 ? e.cpcs / (e.tentativas + e.cpcs) * 100 : 0,
      taxaConv:      e.cpcs > 0 ? e.acordos / e.cpcs * 100 : 0,
      ppa:           e.acordos > 0 ? e.liquidacoes / e.acordos * 100 : 0,
      talkMedia:     e.talkCount > 0 ? e.talkTotal / e.talkCount : 0,
    }))
    .sort((a, b) => b.valorAcordado - a.valorAcordado);

  return {
    tentativas: tentativas.length,
    cpcs: cpcs.length,
    propostas: propostas.length,
    acordos: acordos.length,
    promessas: promessas.length,
    liquidacoes: liquidacoes.length,
    totalContatos,
    taxaCPC,
    taxaConversao,
    taxaProposta,
    ppa,
    valorAcordado,
    valorLiquidado,
    ticketMedio,
    talkTimeMedia,
    operadores,
    hasData: allInt.length > 0,
  };
}

// ─── Daily effort config ──────────────────────────────────────────────────────

const ESFORCO_TIPOS = [
  { key: 'tentativa_contato', label: 'Tentativa',  color: '#94a3b8' },
  { key: 'cpc',               label: 'CPC',         color: '#3b82f6' },
  { key: 'whatsapp',          label: 'WhatsApp',    color: '#22c55e' },
  { key: 'asaas_cobranca',    label: 'Asaas',       color: '#6366f1' },
  { key: 'ligacao',           label: 'Ligação',     color: '#0ea5e9' },
  { key: 'proposta',          label: 'Proposta',    color: '#8b5cf6' },
  { key: 'acordo',            label: 'Acordo',      color: '#f59e0b' },
  { key: 'promessa_pagamento',label: 'Promessa',    color: '#f97316' },
  { key: 'liquidacao',        label: 'Liquidação',  color: '#16a34a' },
  { key: 'nota',              label: 'Nota',        color: '#64748b' },
  { key: 'email',             label: 'E-mail',      color: '#a855f7' },
];

const ESFORCO_COLOR = Object.fromEntries(ESFORCO_TIPOS.map(t => [t.key, t.color]));

function computeEsforcoDiario(clientes, dias) {
  const cutoff = Date.now() - dias * 86400000;

  // Build ordered list of dates (YYYY-MM-DD)
  const dateSet = new Set();
  clientes.forEach(c =>
    c.interacoes.forEach(i => {
      const ts = new Date(i.data).getTime();
      if (ts >= cutoff) dateSet.add(i.data.slice(0, 10));
    })
  );

  // Ensure we have all days in range
  for (let d = 0; d <= dias; d++) {
    const dd = new Date(Date.now() - d * 86400000);
    dateSet.add(`${dd.getFullYear()}-${String(dd.getMonth() + 1).padStart(2, '0')}-${String(dd.getDate()).padStart(2, '0')}`);
  }

  const byDay = {};
  dateSet.forEach(dk => { byDay[dk] = { date: dk }; });

  clientes.forEach(c =>
    c.interacoes.forEach(i => {
      const ts = new Date(i.data).getTime();
      if (ts < cutoff) return;
      const dk = i.data.slice(0, 10);
      if (!byDay[dk]) byDay[dk] = { date: dk };
      byDay[dk][i.tipo] = (byDay[dk][i.tipo] || 0) + 1;
    })
  );

  return Object.values(byDay)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(row => ({
      ...row,
      label: (() => {
        const [y, m, d] = row.date.split('-');
        return `${d}/${m}`;
      })(),
    }));
}

// Custom tooltip for daily effort chart
function EsforcoDiarioTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((s, p) => s + (p.value || 0), 0);
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg px-3 py-2.5 text-xs min-w-[140px]">
      <p className="font-semibold text-slate-700 mb-1.5">{label} — {total} atividade{total !== 1 ? 's' : ''}</p>
      {payload.filter(p => p.value > 0).map(p => (
        <div key={p.dataKey} className="flex items-center justify-between gap-3 py-0.5">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: p.fill }} />
            <span className="text-slate-600">{p.name}</span>
          </span>
          <span className="font-semibold text-slate-800">{p.value}</span>
        </div>
      ))}
    </div>
  );
}

// ─── Funil Stage Row ──────────────────────────────────────────────────────────

const STAGE_CONFIG = [
  { key: 'tentativas',  Icon: PhoneMissed,   label: 'Tentativas de Contato', sub: 'Acionamentos sem resposta ou com resposta',     color: 'bg-slate-400',   text: 'text-slate-600',   commercial: 'Prospecção / Cold Calls'      },
  { key: 'cpcs',        Icon: PhoneCall,      label: 'Contato (CPC)',          sub: 'Conversa com o tomador de decisão',             color: 'bg-blue-500',    text: 'text-blue-700',    commercial: 'Lead Qualificado (MQL/SQL)'    },
  { key: 'propostas',   Icon: HandCoins,      label: 'Propostas Apresentadas', sub: 'Oferta de acordo ou parcelamento apresentada',  color: 'bg-violet-500',  text: 'text-violet-700',  commercial: 'Proposta Comercial'            },
  { key: 'acordos',     Icon: BadgeCheck,     label: 'Acordos Fechados',       sub: 'Acordo assinado — equivalente ao contrato',     color: 'bg-amber-500',   text: 'text-amber-700',   commercial: 'Contrato Fechado'             },
  { key: 'promessas',   Icon: CalendarClock,  label: 'Promessas de Pagamento', sub: 'Compromisso do devedor — monitorar PPA',        color: 'bg-orange-500',  text: 'text-orange-700',  commercial: 'Pedido / Contrato Assinado'   },
  { key: 'liquidacoes', Icon: Banknote,       label: 'Liquidações no Caixa',   sub: 'Dinheiro efetivamente recebido — o real output', color: 'bg-green-500',  text: 'text-green-700',   commercial: 'Faturamento (Receita Real)'  },
];

function FunilStageRow({ stage, count, maxCount, rate, rateLabel, isLast }) {
  const { Icon, label, sub, color, text } = stage;
  const pct = maxCount > 0 ? (count / maxCount) * 100 : 0;

  return (
    <div className="group">
      <div className="flex items-center gap-4">
        {/* Icon + label */}
        <div className="w-52 shrink-0 flex items-center gap-2.5">
          <div className={`w-8 h-8 rounded-lg ${color} bg-opacity-15 flex items-center justify-center shrink-0`}>
            <Icon className={`w-4 h-4 ${text}`} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-700 leading-tight truncate">{label}</p>
            <p className="text-xs text-slate-400 leading-tight truncate">{sub}</p>
          </div>
        </div>

        {/* Bar */}
        <div className="flex-1 relative h-9 bg-slate-50 rounded-lg overflow-hidden">
          <div
            className={`h-full ${color} bg-opacity-80 rounded-lg transition-all duration-500 flex items-center justify-end pr-3`}
            style={{ width: `${Math.max(pct, count > 0 ? 4 : 0)}%` }}
          >
            {pct >= 15 && (
              <span className="text-white text-xs font-bold">{count}</span>
            )}
          </div>
          {pct < 15 && count > 0 && (
            <span className={`absolute left-[${Math.max(pct, 4)}%] top-1/2 -translate-y-1/2 ml-2 text-xs font-bold ${text} translate-x-1`}
              style={{ left: `${Math.max(pct, 4)}%`, marginLeft: '8px' }}>
              {count}
            </span>
          )}
        </div>

        {/* Count + rate */}
        <div className="w-32 shrink-0 text-right">
          <p className={`text-lg font-bold ${count > 0 ? text : 'text-slate-300'}`}>{count}</p>
          <p className="text-xs text-slate-400">{fmtPct(pct, 0)} do topo</p>
        </div>
      </div>

      {/* Conversion rate arrow */}
      {!isLast && (
        <div className="flex items-center gap-4 py-1 pl-[268px]">
          <div className={`text-xs font-semibold ${rate > 0 ? (rate >= 30 ? 'text-green-600' : rate >= 15 ? 'text-amber-600' : 'text-red-500') : 'text-slate-300'} flex items-center gap-1`}>
            <ChevronDown className="w-3 h-3" />
            {rateLabel}: <span>{fmtPct(rate, 1)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────

function KPICard({ icon: Icon, label, value, sub, color = 'text-slate-700', bgColor = 'bg-slate-100' }) {
  return (
    <div className="card flex items-center gap-4">
      <div className={`w-10 h-10 rounded-xl ${bgColor} flex items-center justify-center shrink-0`}>
        <Icon className={`w-5 h-5 ${color}`} />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-slate-400 truncate">{label}</p>
        <p className={`text-xl font-bold ${color} leading-tight`}>{value}</p>
        {sub && <p className="text-xs text-slate-400 truncate">{sub}</p>}
      </div>
    </div>
  );
}

// ─── Meta Progress ────────────────────────────────────────────────────────────

function MetaProgress({ meta, valorLiquidado, onSetMeta }) {
  const [editing, setEditing] = useState(false);
  const [input, setInput] = useState(meta > 0 ? meta.toString() : '');

  const pct = meta > 0 ? Math.min((valorLiquidado / meta) * 100, 100) : 0;
  const color = pct >= 100 ? 'bg-green-500' : pct >= 70 ? 'bg-blue-500' : pct >= 40 ? 'bg-amber-500' : 'bg-red-500';
  const textColor = pct >= 100 ? 'text-green-600' : pct >= 70 ? 'text-blue-600' : pct >= 40 ? 'text-amber-600' : 'text-red-600';

  const handleSave = () => {
    onSetMeta(parseFloat(input) || 0);
    setEditing(false);
  };

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-slate-500" />
          <h3 className="text-sm font-semibold text-slate-700">Meta de Recuperação — Mês Atual</h3>
        </div>
        {editing ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">R$</span>
            <input
              type="number"
              value={input}
              onChange={e => setInput(e.target.value)}
              className="w-32 text-sm rounded-lg border border-blue-300 px-2 py-1 outline-none focus:ring-2 focus:ring-blue-200"
              placeholder="0,00"
              autoFocus
              onKeyDown={e => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') setEditing(false); }}
            />
            <button onClick={handleSave} className="p-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer">
              <Save className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button onClick={() => setEditing(true)} className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 cursor-pointer">
            <Edit3 className="w-3.5 h-3.5" />
            {meta > 0 ? 'Editar meta' : 'Definir meta'}
          </button>
        )}
      </div>

      {meta <= 0 ? (
        <p className="text-sm text-slate-400">Defina uma meta mensal para acompanhar o progresso da equipe.</p>
      ) : (
        <>
          <div className="flex items-end justify-between mb-2">
            <div>
              <p className="text-xs text-slate-400">Liquidado</p>
              <p className={`text-2xl font-bold ${textColor}`}>{fmtBRL(valorLiquidado)}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-400">Meta</p>
              <p className="text-lg font-semibold text-slate-500">{fmtBRL(meta)}</p>
            </div>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
            <div className={`h-full ${color} rounded-full transition-all duration-700`} style={{ width: `${pct}%` }} />
          </div>
          <div className="flex items-center justify-between mt-2">
            <p className={`text-sm font-bold ${textColor}`}>{fmtPct(pct, 1)} atingido</p>
            {pct < 100 && (
              <p className="text-xs text-slate-400">Faltam {fmtBRL(meta - valorLiquidado)}</p>
            )}
            {pct >= 100 && (
              <div className="flex items-center gap-1 text-xs text-green-600 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Meta atingida!
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ─── Comparativo Comercial × Cobrança ─────────────────────────────────────────

function TabelaComparativa() {
  const rows = [
    { comercial: 'Prospecção / Cold Calls',     cobranca: 'Tentativas de Contato (Ligações/Zaps)', avalia: 'Esforço bruto diário da equipe' },
    { comercial: 'Lead Qualificado (MQL/SQL)',   cobranca: 'CPC — Contato com a Pessoa Certa',      avalia: 'Qualidade do mailing e localização do devedor' },
    { comercial: 'Contorno de Objeções',         cobranca: 'Tempo de Linha / Argumentação',         avalia: 'Habilidade do operador em negociar' },
    { comercial: 'Taxa de Fechamento (Close Rate)', cobranca: 'Taxa de Conversão (CPC → Acordo)',    avalia: 'Eficácia do roteiro e das propostas' },
    { comercial: 'Faturamento (Receita)',         cobranca: 'Valor Líquido Recuperado (Caixa)',      avalia: 'Resultado real que entrou na conta' },
  ];

  return (
    <div className="card">
      <div className="flex items-center gap-2 mb-4">
        <TrendingUp className="w-4 h-4 text-slate-500" />
        <h3 className="text-sm font-semibold text-slate-700">Comparativo: Comercial × Cobrança</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-100">
              <th className="py-2.5 px-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Métrica Comercial</th>
              <th className="py-2.5 px-4 text-left text-xs font-semibold text-blue-600 uppercase tracking-wide">Equivalente de Cobrança</th>
              <th className="py-2.5 px-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">O que avalia</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-slate-50 hover:bg-slate-50/60">
                <td className="py-2.5 px-4 text-slate-600 text-xs">{r.comercial}</td>
                <td className="py-2.5 px-4 text-blue-700 text-xs font-semibold">{r.cobranca}</td>
                <td className="py-2.5 px-4 text-slate-500 text-xs">{r.avalia}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 bg-amber-50 border border-amber-100 rounded-lg px-4 py-3 flex items-start gap-3">
        <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
        <div>
          <p className="text-xs font-semibold text-amber-700 mb-1">O "Churn" da Cobrança — PPA (Promessa de Pagamento Atingida)</p>
          <p className="text-xs text-amber-600">
            Um operador pode ser excelente em fechar acordos, mas se o boleto vencer e o cliente não pagar, a "venda" caiu.
            O resultado final deve ser medido pelo <strong>dinheiro liquidado no caixa</strong>, não pelo valor dos acordos assinados.
            Monitore o PPA no funil para identificar operadores que precisam de apoio no follow-up pós-acordo.
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

const PERIODOS = [
  { key: 'mes_atual',    label: 'Mês atual'     },
  { key: 'mes_anterior', label: 'Mês anterior'  },
  { key: 'ultimos_30',   label: 'Últimos 30 dias' },
  { key: 'tudo',         label: 'Todo o período' },
];

export default function FunilCobranca({ clientes, metas = {}, onSetMeta }) {
  const [periodo, setPeriodo] = useState('mes_atual');
  const [sortOp, setSortOp] = useState('valorAcordado');
  const [sortAsc, setSortAsc] = useState(false);
  const [diasPeriodo, setDiasPeriodo] = useState(7);

  const mesKey = mesAtual();
  const metaAtual = metas[mesKey] ?? 0;

  const funil = useMemo(() => computeFunil(clientes, periodo), [clientes, periodo]);
  const esforcoDiario = useMemo(() => computeEsforcoDiario(clientes, diasPeriodo), [clientes, diasPeriodo]);
  const tiposAtivos = useMemo(() =>
    ESFORCO_TIPOS.filter(t => esforcoDiario.some(row => (row[t.key] || 0) > 0)),
    [esforcoDiario]
  );

  const stages = useMemo(() => [
    { stage: STAGE_CONFIG[0], count: funil.tentativas + funil.cpcs, rate: funil.taxaCPC,       rateLabel: 'Taxa CPC'        },
    { stage: STAGE_CONFIG[1], count: funil.cpcs,                    rate: funil.taxaProposta,   rateLabel: 'Taxa Proposta'   },
    { stage: STAGE_CONFIG[2], count: funil.propostas,               rate: funil.taxaConversao,  rateLabel: 'Taxa Conversão'  },
    { stage: STAGE_CONFIG[3], count: funil.acordos,                 rate: funil.ppa,            rateLabel: 'PPA'             },
    { stage: STAGE_CONFIG[4], count: funil.promessas,               rate: 0,                    rateLabel: ''                },
    { stage: STAGE_CONFIG[5], count: funil.liquidacoes,             rate: 0,                    rateLabel: ''                },
  ], [funil]);

  const maxCount = stages[0]?.count ?? 1;

  const sortedOps = useMemo(() => [...funil.operadores].sort((a, b) => {
    const va = a[sortOp] ?? 0, vb = b[sortOp] ?? 0;
    return sortAsc ? va - vb : vb - va;
  }), [funil.operadores, sortOp, sortAsc]);

  const handleSortOp = (field) => {
    if (sortOp === field) setSortAsc(a => !a);
    else { setSortOp(field); setSortAsc(false); }
  };

  const SortTh = ({ field, children, cls = '' }) => (
    <th onClick={() => handleSortOp(field)}
      className={`py-2.5 px-3 text-xs font-semibold text-slate-500 uppercase tracking-wide cursor-pointer hover:text-slate-700 select-none ${cls}`}>
      <span className="inline-flex items-center gap-1">
        {children}
        {sortOp === field ? (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />) : null}
      </span>
    </th>
  );

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-xl font-bold text-slate-800 leading-tight">Funil Comercial de Cobrança</h2>
          <p className="text-sm text-slate-400 mt-0.5">Medir a cobrança como um time de vendas: esforço (input) × resultado (output)</p>
        </div>
        <div className="flex gap-1 bg-slate-100 rounded-xl p-1">
          {PERIODOS.map(p => (
            <button key={p.key} onClick={() => setPeriodo(p.key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors ${
                periodo === p.key ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}>
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Meta progress */}
      <MetaProgress
        meta={metaAtual}
        valorLiquidado={funil.valorLiquidado}
        onSetMeta={(v) => onSetMeta(mesKey, v)}
      />

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KPICard icon={PhoneCall}     label="Taxa CPC"           value={fmtPct(funil.taxaCPC, 1)}      sub={`${funil.cpcs} CPCs de ${funil.totalContatos} acionamentos`} color="text-blue-600" bgColor="bg-blue-50" />
        <KPICard icon={Clock}         label="Talk Time médio"     value={funil.talkTimeMedia > 0 ? `${funil.talkTimeMedia.toFixed(1)}min` : '—'} sub="Duração média por CPC" color="text-purple-600" bgColor="bg-purple-50" />
        <KPICard icon={TrendingUp}    label="Taxa de Conversão"   value={fmtPct(funil.taxaConversao, 1)} sub={`${funil.acordos} acordos de ${funil.cpcs} CPCs`} color="text-amber-600" bgColor="bg-amber-50" />
        <KPICard icon={Banknote}      label="PPA (Churn Cobrança)" value={fmtPct(funil.ppa, 1)}         sub={`${funil.liquidacoes} liq. de ${funil.acordos} acordos`} color={funil.ppa >= 70 ? 'text-green-600' : 'text-red-600'} bgColor={funil.ppa >= 70 ? 'bg-green-50' : 'bg-red-50'} />
        <KPICard icon={DollarSign}    label="Ticket Médio Acordado" value={fmtBRL(funil.ticketMedio)}   sub={`${funil.acordos} acordo${funil.acordos !== 1 ? 's' : ''} fechado${funil.acordos !== 1 ? 's' : ''}`} color="text-amber-700" bgColor="bg-amber-50" />
        <KPICard icon={BadgeCheck}    label="Valor Total Acordado"  value={fmtBRL(funil.valorAcordado)} sub="Soma de todos os acordos" color="text-amber-600" bgColor="bg-amber-50" />
        <KPICard icon={CheckCircle2}  label="Valor Liquidado"       value={fmtBRL(funil.valorLiquidado)} sub="Dinheiro real no caixa" color="text-green-600" bgColor="bg-green-50" />
        <KPICard icon={Users}         label="Clientes no CRM"       value={clientes.length}             sub={`${funil.operadores.filter(o => o.operador !== 'Sem operador').length} operadore${funil.operadores.length !== 1 ? 's' : ''} ativos`} color="text-slate-600" bgColor="bg-slate-100" />
      </div>

      {/* Funil visual */}
      <div className="card">
        <div className="flex items-center gap-2 mb-6">
          <TrendingUp className="w-4 h-4 text-slate-500" />
          <h3 className="text-sm font-semibold text-slate-700">Funil de Conversão</h3>
          <span className="text-xs text-slate-400 ml-auto">{PERIODOS.find(p => p.key === periodo)?.label}</span>
        </div>

        {!funil.hasData ? (
          <div className="py-12 text-center">
            <TrendingUp className="w-12 h-12 text-slate-200 mx-auto mb-3" />
            <p className="text-sm text-slate-400 font-medium">Nenhuma atividade registrada neste período.</p>
            <p className="text-xs text-slate-300 mt-1">
              Registre tentativas, CPCs, propostas e acordos no CRM para visualizar o funil.
            </p>
          </div>
        ) : (
          <div className="space-y-0">
            {stages.map(({ stage, count, rate, rateLabel }, i) => (
              <FunilStageRow
                key={stage.key}
                stage={stage}
                count={count}
                maxCount={maxCount || 1}
                rate={rate}
                rateLabel={rateLabel}
                isLast={i === stages.length - 1}
              />
            ))}
          </div>
        )}
      </div>

      {/* Breakdown por operador */}
      {funil.operadores.length > 0 && (
        <div className="card p-0 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-slate-500" />
              <h3 className="text-sm font-semibold text-slate-700">Produtividade por Operador</h3>
              <span className="text-xs text-slate-400">— clique nas colunas para ordenar</span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="py-2.5 px-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Operador</th>
                  <SortTh field="tentativas"   cls="text-right">Tentativas</SortTh>
                  <SortTh field="cpcs"         cls="text-right">CPCs</SortTh>
                  <SortTh field="taxaCPC"      cls="text-right">Taxa CPC</SortTh>
                  <SortTh field="talkMedia"    cls="text-right">Talk Time</SortTh>
                  <SortTh field="propostas"    cls="text-right">Propostas</SortTh>
                  <SortTh field="acordos"      cls="text-right">Acordos</SortTh>
                  <SortTh field="taxaConv"     cls="text-right">Conversão</SortTh>
                  <SortTh field="liquidacoes"  cls="text-right">Liquidações</SortTh>
                  <SortTh field="ppa"          cls="text-right">PPA</SortTh>
                  <SortTh field="valorAcordado" cls="text-right">Vl. Acordado</SortTh>
                  <SortTh field="valorLiquidado" cls="text-right">Vl. Liquidado</SortTh>
                </tr>
              </thead>
              <tbody>
                {sortedOps.map((op, i) => (
                  <tr key={op.operador} className={`border-b border-slate-50 hover:bg-slate-50/60 ${i === 0 ? 'bg-blue-50/30' : ''}`}>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2">
                        {i === 0 && <span className="text-xs">🏆</span>}
                        <span className="font-medium text-slate-700 text-sm">{op.operador}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-600">{op.tentativas + op.cpcs}</td>
                    <td className="py-2.5 px-3 text-right text-blue-700 font-semibold">{op.cpcs}</td>
                    <td className="py-2.5 px-3 text-right">
                      <span className={`text-xs font-semibold ${op.taxaCPC >= 40 ? 'text-green-600' : op.taxaCPC >= 20 ? 'text-amber-600' : 'text-red-500'}`}>
                        {fmtPct(op.taxaCPC, 1)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-600 text-xs">{op.talkMedia > 0 ? `${op.talkMedia.toFixed(1)}min` : '—'}</td>
                    <td className="py-2.5 px-3 text-right text-violet-700 font-semibold">{op.propostas}</td>
                    <td className="py-2.5 px-3 text-right text-amber-700 font-semibold">{op.acordos}</td>
                    <td className="py-2.5 px-3 text-right">
                      <span className={`text-xs font-semibold ${op.taxaConv >= 25 ? 'text-green-600' : op.taxaConv >= 10 ? 'text-amber-600' : 'text-red-500'}`}>
                        {fmtPct(op.taxaConv, 1)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right text-green-700 font-semibold">{op.liquidacoes}</td>
                    <td className="py-2.5 px-3 text-right">
                      <span className={`text-xs font-semibold ${op.ppa >= 70 ? 'text-green-600' : op.ppa >= 40 ? 'text-amber-600' : op.ppa > 0 ? 'text-red-500' : 'text-slate-300'}`}>
                        {op.acordos > 0 ? fmtPct(op.ppa, 1) : '—'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-slate-800">{fmtBRL(op.valorAcordado)}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-green-700">{fmtBRL(op.valorLiquidado)}</td>
                  </tr>
                ))}
              </tbody>
              {sortedOps.length > 1 && (
                <tfoot className="bg-slate-50 border-t border-slate-200">
                  <tr>
                    <td className="py-2.5 px-4 text-xs font-semibold text-slate-500 uppercase">Total</td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-700">{funil.totalContatos}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-blue-700">{funil.cpcs}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-600">{fmtPct(funil.taxaCPC, 1)}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-600">{funil.talkTimeMedia > 0 ? `${funil.talkTimeMedia.toFixed(1)}min` : '—'}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-violet-700">{funil.propostas}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-amber-700">{funil.acordos}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-600">{fmtPct(funil.taxaConversao, 1)}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-green-700">{funil.liquidacoes}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-600">{fmtPct(funil.ppa, 1)}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-800">{fmtBRL(funil.valorAcordado)}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-green-700">{fmtBRL(funil.valorLiquidado)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}

      {/* Volume de Esforço Diário */}
      <div className="card">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-700">Volume de Esforço Diário</h3>
            <span className="text-xs text-slate-400">— atividades registradas por dia</span>
          </div>
          <div className="flex gap-1 bg-slate-100 rounded-xl p-1">
            {[7, 14, 30].map(d => (
              <button
                key={d}
                onClick={() => setDiasPeriodo(d)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors ${
                  diasPeriodo === d ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {d === 7 ? '7 dias' : d === 14 ? '14 dias' : '30 dias'}
              </button>
            ))}
          </div>
        </div>

        {tiposAtivos.length === 0 ? (
          <div className="py-12 text-center">
            <BarChart2 className="w-10 h-10 text-slate-200 mx-auto mb-3" />
            <p className="text-sm text-slate-400">Nenhuma atividade nos últimos {diasPeriodo} dias.</p>
            <p className="text-xs text-slate-300 mt-1">Registre interações no CRM para ver o volume diário aqui.</p>
          </div>
        ) : (
          <>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={esforcoDiario} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip content={<EsforcoDiarioTooltip />} cursor={{ fill: '#f8fafc' }} />
                <Legend
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: 11, paddingTop: 12 }}
                  formatter={(value) => <span style={{ color: '#64748b' }}>{value}</span>}
                />
                {tiposAtivos.map(t => (
                  <Bar key={t.key} dataKey={t.key} name={t.label} stackId="a" fill={t.color} radius={tiposAtivos[tiposAtivos.length - 1].key === t.key ? [3, 3, 0, 0] : [0, 0, 0, 0]} />
                ))}
              </BarChart>
            </ResponsiveContainer>

            {/* Summary table */}
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className="py-2 px-3 text-left text-slate-400 font-medium">Data</th>
                    {tiposAtivos.map(t => (
                      <th key={t.key} className="py-2 px-2 text-right font-medium" style={{ color: t.color }}>
                        {t.label}
                      </th>
                    ))}
                    <th className="py-2 px-3 text-right text-slate-500 font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {esforcoDiario.filter(row => tiposAtivos.some(t => (row[t.key] || 0) > 0)).map(row => {
                    const total = tiposAtivos.reduce((s, t) => s + (row[t.key] || 0), 0);
                    return (
                      <tr key={row.date} className="border-b border-slate-50 hover:bg-slate-50/60">
                        <td className="py-1.5 px-3 text-slate-500 font-mono">{row.date}</td>
                        {tiposAtivos.map(t => (
                          <td key={t.key} className="py-1.5 px-2 text-right" style={{ color: (row[t.key] || 0) > 0 ? t.color : undefined }}>
                            {(row[t.key] || 0) > 0 ? <span className="font-semibold">{row[t.key]}</span> : <span className="text-slate-200">—</span>}
                          </td>
                        ))}
                        <td className="py-1.5 px-3 text-right font-bold text-slate-700">{total}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="border-t border-slate-200 bg-slate-50">
                  <tr>
                    <td className="py-2 px-3 text-slate-500 font-semibold">Total período</td>
                    {tiposAtivos.map(t => {
                      const sum = esforcoDiario.reduce((s, row) => s + (row[t.key] || 0), 0);
                      return (
                        <td key={t.key} className="py-2 px-2 text-right font-bold" style={{ color: t.color }}>
                          {sum}
                        </td>
                      );
                    })}
                    <td className="py-2 px-3 text-right font-bold text-slate-800">
                      {esforcoDiario.reduce((s, row) => s + tiposAtivos.reduce((ss, t) => ss + (row[t.key] || 0), 0), 0)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Comparativo */}
      <TabelaComparativa />
    </div>
  );
}

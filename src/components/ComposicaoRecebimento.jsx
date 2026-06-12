import { useState, useMemo } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, Cell,
} from 'recharts';
import { Layers, ChevronDown, ChevronUp, ArrowRight, Download, X, List } from 'lucide-react';
import { fmtBRL, fmtPct } from '../utils/formatters';
import TooltipInfo from './TooltipInfo';
import FiltroAvancado, { PERIODO_INITIAL } from './FiltroAvancado';
import { exportComposicao, exportComposicaoDrill } from '../utils/exportXlsx';
import { computeComposicaoRecebimento, monthsDiffCalc } from '../utils/dataProcessor';

const BUCKETS = [
  { key: 'novo', label: 'Mesmo mês (no prazo)', color: '#16a34a', textColor: 'text-green-700',  bg: 'bg-green-100'  },
  { key: '1m',   label: '1 mês de atraso',       color: '#ca8a04', textColor: 'text-yellow-700', bg: 'bg-yellow-100' },
  { key: '2m',   label: '2 meses de atraso',      color: '#ea580c', textColor: 'text-orange-700', bg: 'bg-orange-100' },
  { key: '3m',   label: '3+ meses de atraso',     color: '#dc2626', textColor: 'text-red-700',    bg: 'bg-red-100'    },
];

/* ── Tooltip do gráfico ── */
function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((s, p) => s + (p.value ?? 0), 0);
  const novo  = payload.find(p => p.dataKey === 'novo')?.value ?? 0;
  const pctN  = total > 0 ? (novo / total) * 100 : 0;
  return (
    <div className="bg-white shadow-lg rounded-xl border border-slate-100 p-3 text-sm min-w-[240px]">
      <p className="font-semibold text-slate-700 mb-2 capitalize">{label}</p>
      {[...payload].reverse().map(p => {
        const b = BUCKETS.find(b => b.key === p.dataKey);
        return (
          <div key={p.dataKey} className="flex items-center justify-between gap-4 mt-1">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
              {b?.label ?? p.dataKey}
            </span>
            <span className="font-bold" style={{ color: p.color }}>{fmtBRL(p.value)}</span>
          </div>
        );
      })}
      <div className="mt-2 pt-2 border-t border-slate-100 space-y-1">
        <div className="flex justify-between text-xs">
          <span className="text-slate-500">Total recebido</span>
          <span className="font-bold text-slate-700">{fmtBRL(total)}</span>
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-slate-500">% dinheiro novo</span>
          <span className={`font-bold ${pctN >= 70 ? 'text-green-600' : pctN >= 40 ? 'text-amber-600' : 'text-red-600'}`}>
            {fmtPct(pctN)}
          </span>
        </div>
      </div>
    </div>
  );
}

/* ── Barra de composição visual ── */
function CompositionBar({ entry }) {
  return (
    <div className="flex h-3 rounded-full overflow-hidden w-full">
      {BUCKETS.map(b => {
        const pct = entry.total > 0 ? (entry[b.key] / entry.total) * 100 : 0;
        if (pct < 0.5) return null;
        return (
          <div
            key={b.key}
            style={{ width: `${pct}%`, backgroundColor: b.color }}
            title={`${b.label}: ${fmtPct(pct)}`}
          />
        );
      })}
    </div>
  );
}

export default function ComposicaoRecebimento({ rows = [] }) {
  const [periodoFilter, setPeriodoFilter] = useState(PERIODO_INITIAL);
  const [selectedKey,   setSelectedKey]   = useState(null);
  const [sortField,     setSortField]     = useState('key');
  const [sortAsc,       setSortAsc]       = useState(false);
  const [segmento,      setSegmento]      = useState('Todos');
  const [situacao,      setSituacao]      = useState('Todos');
  const [drillModal,    setDrillModal]    = useState(null); // { key, label }

  /* ── Filtra por segmento/situação antes de agregar ── */
  const segFiltRows = useMemo(() => rows.filter(r => {
    if (segmento !== 'Todos' && r.segmento !== segmento) return false;
    if (situacao !== 'Todos' && r.situacao !== situacao) return false;
    return true;
  }), [rows, segmento, situacao]);

  const composicaoData = useMemo(() => computeComposicaoRecebimento(segFiltRows), [segFiltRows]);

  const availableMonths = useMemo(
    () => composicaoData.map(d => ({ key: d.key, label: d.label })),
    [composicaoData],
  );

  /* ── Aplica filtro de período ── */
  const data = useMemo(() => {
    const { mode, selectedMonths, dateFrom, dateTo } = periodoFilter;
    if (mode === 'months' && selectedMonths.length > 0)
      return composicaoData.filter(d => selectedMonths.includes(d.key));
    if (mode === 'range')
      return composicaoData.filter(d => {
        if (dateFrom && d.key < dateFrom.slice(0, 7)) return false;
        if (dateTo   && d.key > dateTo.slice(0, 7))   return false;
        return true;
      });
    return composicaoData;
  }, [composicaoData, periodoFilter]);

  /* ── Mês selecionado para o drill-down ── */
  const selectedMonth = useMemo(
    () => data.find(d => d.key === selectedKey) ?? (data.length > 0 ? data[data.length - 1] : null),
    [data, selectedKey],
  );

  /* ── Totais do período ── */
  const totals = useMemo(() => {
    const total = data.reduce((s, d) => s + d.total, 0);
    const novo  = data.reduce((s, d) => s + d.novo,  0);
    const velho = total - novo;
    return {
      total,
      novo,
      velho,
      pctNovo:  total > 0 ? (novo  / total) * 100 : 0,
      pctVelho: total > 0 ? (velho / total) * 100 : 0,
      melhorMes: [...data].sort((a, b) => b.pctNovo - a.pctNovo)[0] ?? null,
      piorMes:   [...data].sort((a, b) => b.pctVelho - a.pctVelho)[0] ?? null,
    };
  }, [data]);

  /* ── Lançamentos individuais do mês (modal) ── */
  const drillRows = useMemo(() => {
    if (!drillModal) return [];
    return rows
      .filter(r => {
        if (r.situacao !== 'recebida' || !r.dataPagamento) return false;
        if (segmento !== 'Todos' && r.segmento !== segmento) return false;
        const y = r.dataPagamento.getFullYear();
        const m = String(r.dataPagamento.getMonth() + 1).padStart(2, '0');
        return `${y}-${m}` === drillModal.key;
      })
      .map(r => {
        const cd = r.vencimentoOriginal || r.vencimento;
        const diff = cd && r.dataPagamento ? monthsDiffCalc(r.dataPagamento, cd) : 99;
        const tipo = diff <= 0 ? 'novo' : diff === 1 ? '1m' : diff === 2 ? '2m' : '3m';
        return { ...r, _diff: diff, _tipo: tipo };
      })
      .sort((a, b) => b.valor - a.valor);
  }, [drillModal, rows, segmento]);

  const drillTotal = useMemo(() => drillRows.reduce((s, r) => s + r.valor, 0), [drillRows]);

  const handleSort = (field) => {
    if (sortField === field) setSortAsc(v => !v);
    else { setSortField(field); setSortAsc(false); }
  };

  const sortedData = useMemo(() => {
    return [...data].sort((a, b) => {
      const va = a[sortField] ?? 0;
      const vb = b[sortField] ?? 0;
      if (typeof va === 'string') return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      return sortAsc ? va - vb : vb - va;
    });
  }, [data, sortField, sortAsc]);

  const SortIcon = ({ field }) => {
    if (sortField !== field) return <ChevronDown className="w-3 h-3 opacity-20 inline" />;
    return sortAsc
      ? <ChevronUp   className="w-3 h-3 inline" />
      : <ChevronDown className="w-3 h-3 inline" />;
  };

  const minWidth = Math.max(500, data.length * 80);

  if (rows.length === 0) {
    return (
      <div className="card py-16 text-center">
        <p className="text-slate-400">Nenhum dado de recebimento com data de pagamento encontrado.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* ── Controles ── */}
      <div className="card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-slate-500" />
          <h2 className="text-base font-semibold text-slate-800">Composição do Recebimento</h2>
          <TooltipInfo text="Para cada mês de caixa (Data de Pagamento), mostra de qual competência (Vencimento Original) o dinheiro veio. 'Novo' = pago no mesmo mês de vencimento. 'Velho' = recuperação de competências anteriores." />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={segmento}
            onChange={e => setSegmento(e.target.value)}
            className="text-sm rounded-lg border border-slate-200 px-3 py-1.5 outline-none focus:ring-2 focus:ring-blue-200 bg-white"
          >
            <option value="Todos">Todos os segmentos</option>
            <option value="Bancário">Bancário</option>
            <option value="Agro">Agro</option>
            <option value="Outros">Outros</option>
          </select>
          <select
            value={situacao}
            onChange={e => setSituacao(e.target.value)}
            className="text-sm rounded-lg border border-slate-200 px-3 py-1.5 outline-none focus:ring-2 focus:ring-blue-200 bg-white"
          >
            <option value="Todos">Todas as situações</option>
            <option value="vencida">Vencida</option>
            <option value="recebida">Recebida</option>
            <option value="confirmada">Confirmada</option>
            <option value="pendente">Pendente</option>
          </select>
          <FiltroAvancado
            availableMonths={availableMonths}
            value={periodoFilter}
            onChange={setPeriodoFilter}
            dark={false}
          />
          <button
            onClick={() => exportComposicao(sortedData)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white text-sm rounded-lg hover:bg-emerald-700 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Exportar XLSX
          </button>
        </div>
      </div>

      {/* ── Cards resumo ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card border-l-4 border-l-slate-300">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Total Recebido</p>
          <p className="text-xl font-bold text-slate-800">{fmtBRL(totals.total)}</p>
          <p className="text-xs text-slate-400 mt-1">{data.length} meses analisados</p>
        </div>

        <div className="card border-l-4 border-l-green-500">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Dinheiro Novo</p>
          <p className="text-xl font-bold text-green-700">{fmtBRL(totals.novo)}</p>
          <p className="text-xs text-slate-400 mt-1">{fmtPct(totals.pctNovo)} do recebimento</p>
          <p className="text-xs text-slate-400">Pago no mesmo mês de vencimento</p>
        </div>

        <div className="card border-l-4 border-l-red-500">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Dinheiro Velho</p>
          <p className="text-xl font-bold text-red-700">{fmtBRL(totals.velho)}</p>
          <p className="text-xs text-slate-400 mt-1">{fmtPct(totals.pctVelho)} do recebimento</p>
          <p className="text-xs text-slate-400">Recuperação de competências anteriores</p>
        </div>

        <div className="card border-l-4 border-l-blue-500">
          <div className="flex items-center gap-1 mb-2">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Mais Saudável</p>
            <TooltipInfo text="Mês de caixa (Data de Pagamento) com maior % de dinheiro novo. Fórmula: Valor Novo ÷ Total Recebido no mês × 100. 'Novo' = diferença em meses entre Data de Pagamento e Vencimento Original ≤ 0." />
          </div>
          {totals.melhorMes ? (
            <>
              <p className="text-xl font-bold text-blue-700 capitalize">{totals.melhorMes.label}</p>
              <p className="text-xs text-slate-400 mt-1">{fmtPct(totals.melhorMes.pctNovo)} dinheiro novo</p>
            </>
          ) : <p className="text-sm text-slate-400">—</p>}
        </div>
      </div>

      {/* ── Gráfico de barras empilhadas ── */}
      <div className="card">
        <div className="flex items-center gap-2 mb-1">
          <h2 className="text-base font-semibold text-slate-800">Composição por Mês de Caixa</h2>
          <TooltipInfo text="Cada barra representa um mês de caixa (Data de Pagamento). As fatias mostram de qual atraso vieram os pagamentos. Verde = mesmo mês; amarelo/laranja/vermelho = competências anteriores." />
        </div>
        <p className="text-xs text-slate-400 mb-4">
          Clique em uma barra para ver o detalhamento por competência
        </p>

        {data.length === 0 ? (
          <p className="text-sm text-slate-400 py-8 text-center">Nenhum dado no período.</p>
        ) : (
          <div className="overflow-x-auto pb-1">
            <div style={{ minWidth }}>
              <ResponsiveContainer width="100%" height={320}>
                <BarChart
                  data={data}
                  barCategoryGap="28%"
                  onClick={e => e?.activeLabel && setSelectedKey(
                    data.find(d => d.label === e.activeLabel)?.key ?? selectedKey
                  )}
                  style={{ cursor: 'pointer' }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    angle={-30}
                    textAnchor="end"
                    height={55}
                    interval={0}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickFormatter={v => `R$${(v / 1000).toFixed(0)}k`}
                    width={65}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {BUCKETS.map(b => (
                    <Bar
                      key={b.key}
                      dataKey={b.key}
                      name={b.label}
                      stackId="a"
                      fill={b.color}
                      radius={b.key === '3m' ? [3, 3, 0, 0] : [0, 0, 0, 0]}
                    >
                      {data.map(d => (
                        <Cell
                          key={d.key}
                          fill={b.color}
                          opacity={selectedKey && d.key !== selectedKey ? 0.4 : 1}
                        />
                      ))}
                    </Bar>
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* ── Drill-down do mês selecionado ── */}
      {selectedMonth && (
        <div className="card border border-blue-100 bg-blue-50/30">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-800">
                Detalhamento — <span className="text-blue-700 capitalize">{selectedMonth.label}</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {fmtBRL(selectedMonth.total)} recebidos &nbsp;·&nbsp;
                {fmtPct(selectedMonth.pctNovo)} novo &nbsp;·&nbsp;
                {fmtPct(selectedMonth.pctVelho)} velho
              </p>
            </div>
            <div className="flex items-center gap-3">
              {/* Barra de composição */}
              <div className="sm:w-48">
                <CompositionBar entry={selectedMonth} />
                <div className="flex justify-between text-xs text-slate-400 mt-1">
                  <span>Novo {fmtPct(selectedMonth.pctNovo)}</span>
                  <span>Velho {fmtPct(selectedMonth.pctVelho)}</span>
                </div>
              </div>
              <button
                onClick={() => exportComposicaoDrill(selectedMonth.label, selectedMonth.breakdown)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white text-xs rounded-lg hover:bg-emerald-700 transition-colors cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Exportar XLSX
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="py-2 text-left  text-xs font-semibold text-slate-500 uppercase tracking-wide">Competência</th>
                  <th className="py-2 text-center text-xs font-semibold text-slate-500 uppercase tracking-wide">Atraso</th>
                  <th className="py-2 text-right  text-xs font-semibold text-slate-500 uppercase tracking-wide">Valor Recebido</th>
                  <th className="py-2 text-right  text-xs font-semibold text-slate-500 uppercase tracking-wide">% do Mês</th>
                  <th className="py-2 text-center text-xs font-semibold text-slate-500 uppercase tracking-wide">Tipo</th>
                </tr>
              </thead>
              <tbody>
                {selectedMonth.breakdown.map(comp => {
                  const bucket = BUCKETS.find(b => b.key === (
                    comp.diff <= 0 ? 'novo' : comp.diff === 1 ? '1m' : comp.diff === 2 ? '2m' : '3m'
                  ));
                  const pct = selectedMonth.total > 0 ? (comp.valor / selectedMonth.total) * 100 : 0;
                  return (
                    <tr key={comp.key} className="border-b border-slate-100 hover:bg-white/60 transition-colors">
                      <td className="py-2.5">
                        <div className="flex items-center gap-2">
                          <ArrowRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                          <span className="font-medium text-slate-700 capitalize">{comp.label}</span>
                        </div>
                      </td>
                      <td className="py-2.5 text-center">
                        {comp.diff <= 0 ? (
                          <span className="text-xs text-slate-400">—</span>
                        ) : (
                          <span className="text-xs font-medium text-slate-600">
                            {comp.diff} {comp.diff === 1 ? 'mês' : 'meses'}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 text-right font-semibold text-slate-800">
                        {fmtBRL(comp.valor)}
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${pct}%`, backgroundColor: bucket?.color }}
                            />
                          </div>
                          <span className="text-xs text-slate-500 w-10 text-right">{fmtPct(pct)}</span>
                        </div>
                      </td>
                      <td className="py-2.5 text-center">
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${bucket?.bg} ${bucket?.textColor}`}>
                          {comp.diff <= 0 ? 'Novo' : 'Velho'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100 font-bold border-t-2 border-slate-200">
                  <td className="py-2.5 text-slate-700 pl-6">Total</td>
                  <td />
                  <td className="py-2.5 text-right text-slate-800">{fmtBRL(selectedMonth.total)}</td>
                  <td className="py-2.5 text-right text-xs text-slate-500 pr-2">100%</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* ── Tabela geral por mês ── */}
      <div className="card">
        <div className="flex items-center gap-2 mb-4">
          <h2 className="text-base font-semibold text-slate-800">Resumo por Mês de Caixa</h2>
          <TooltipInfo text="Clique no cabeçalho para ordenar. 'Novo' = valor pago no mesmo mês de vencimento. 'Velho' = recuperações de competências anteriores." />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100">
                {[
                  { f: 'key',      label: 'Mês de Caixa',  align: 'left'  },
                  { f: 'total',    label: 'Total Recebido', align: 'right' },
                  { f: 'novo',     label: 'Novo',           align: 'right' },
                  { f: 'pctNovo',  label: '% Novo',         align: 'right' },
                  { f: '1m',       label: '1 Mês',          align: 'right' },
                  { f: '2m',       label: '2 Meses',        align: 'right' },
                  { f: '3m',       label: '3+ Meses',       align: 'right' },
                  { f: 'pctVelho', label: '% Velho',        align: 'right' },
                  { f: 'composicao', label: 'Composição',   align: 'left', noSort: true },
                ].map(col => (
                  <th
                    key={col.f}
                    onClick={() => !col.noSort && handleSort(col.f)}
                    className={`py-2 text-xs font-semibold text-slate-500 uppercase tracking-wide ${
                      col.align === 'right' ? 'text-right' : 'text-left'
                    } ${!col.noSort ? 'cursor-pointer hover:opacity-80 select-none' : ''}`}
                  >
                    {col.label}{!col.noSort && <SortIcon field={col.f} />}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sortedData.map(d => (
                <tr
                  key={d.key}
                  onClick={() => { setSelectedKey(d.key); setDrillModal({ key: d.key, label: d.label }); }}
                  className={`border-b border-slate-50 hover:bg-blue-50/40 transition-colors cursor-pointer ${
                    selectedKey === d.key || (!selectedKey && d.key === data[data.length - 1]?.key)
                      ? 'bg-blue-50/60'
                      : ''
                  }`}
                >
                  <td className="py-2.5 font-medium text-slate-700 capitalize">{d.label}</td>
                  <td className="py-2.5 text-right font-semibold text-slate-800">{fmtBRL(d.total)}</td>
                  <td className="py-2.5 text-right text-green-700 font-medium">
                    {d.novo > 0 ? fmtBRL(d.novo) : '—'}
                  </td>
                  <td className="py-2.5 text-right">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                      d.pctNovo >= 70 ? 'bg-green-100 text-green-700' :
                      d.pctNovo >= 40 ? 'bg-yellow-100 text-yellow-700' :
                                        'bg-red-100 text-red-700'
                    }`}>
                      {fmtPct(d.pctNovo)}
                    </span>
                  </td>
                  <td className="py-2.5 text-right text-yellow-700 text-xs">
                    {d['1m'] > 0 ? fmtBRL(d['1m']) : '—'}
                  </td>
                  <td className="py-2.5 text-right text-orange-700 text-xs">
                    {d['2m'] > 0 ? fmtBRL(d['2m']) : '—'}
                  </td>
                  <td className="py-2.5 text-right text-red-700 text-xs">
                    {d['3m'] > 0 ? fmtBRL(d['3m']) : '—'}
                  </td>
                  <td className="py-2.5 text-right">
                    <span className={`text-xs font-semibold ${
                      d.pctVelho >= 60 ? 'text-red-600' :
                      d.pctVelho >= 30 ? 'text-orange-600' : 'text-slate-400'
                    }`}>
                      {d.pctVelho > 0 ? fmtPct(d.pctVelho) : '—'}
                    </span>
                  </td>
                  <td className="py-2.5 pl-2">
                    <div className="w-24">
                      <CompositionBar entry={d} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            {data.length > 0 && (() => {
              const totRec = data.reduce((s, d) => s + d.total, 0);
              const totNov = data.reduce((s, d) => s + d.novo,  0);
              const tot1m  = data.reduce((s, d) => s + d['1m'], 0);
              const tot2m  = data.reduce((s, d) => s + d['2m'], 0);
              const tot3m  = data.reduce((s, d) => s + d['3m'], 0);
              const pN = totRec > 0 ? (totNov / totRec) * 100 : 0;
              const pV = totRec > 0 ? ((tot1m + tot2m + tot3m) / totRec) * 100 : 0;
              const totEntry = { total: totRec, novo: totNov, '1m': tot1m, '2m': tot2m, '3m': tot3m };
              return (
                <tfoot>
                  <tr className="bg-slate-50 font-bold border-t-2 border-slate-200">
                    <td className="py-2.5 text-slate-800">Total</td>
                    <td className="py-2.5 text-right text-slate-800">{fmtBRL(totRec)}</td>
                    <td className="py-2.5 text-right text-green-700">{fmtBRL(totNov)}</td>
                    <td className="py-2.5 text-right">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                        pN >= 70 ? 'bg-green-100 text-green-700' :
                        pN >= 40 ? 'bg-yellow-100 text-yellow-700' :
                                   'bg-red-100 text-red-700'
                      }`}>
                        {fmtPct(pN)}
                      </span>
                    </td>
                    <td className="py-2.5 text-right text-yellow-700">{tot1m > 0 ? fmtBRL(tot1m) : '—'}</td>
                    <td className="py-2.5 text-right text-orange-700">{tot2m > 0 ? fmtBRL(tot2m) : '—'}</td>
                    <td className="py-2.5 text-right text-red-700">{tot3m > 0 ? fmtBRL(tot3m) : '—'}</td>
                    <td className="py-2.5 text-right">
                      <span className={`text-xs font-semibold ${pV >= 60 ? 'text-red-600' : pV >= 30 ? 'text-orange-600' : 'text-slate-400'}`}>
                        {pV > 0 ? fmtPct(pV) : '—'}
                      </span>
                    </td>
                    <td className="py-2.5 pl-2">
                      <div className="w-24">
                        <CompositionBar entry={totEntry} />
                      </div>
                    </td>
                  </tr>
                </tfoot>
              );
            })()}
          </table>
        </div>
      </div>

      {/* ── Modal de lançamentos individuais ── */}
      {drillModal && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 backdrop-blur-sm p-4 overflow-y-auto"
          onClick={e => { if (e.target === e.currentTarget) setDrillModal(null); }}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl my-8">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2">
                  <List className="w-5 h-5 text-blue-500" />
                  <h2 className="text-base font-semibold text-slate-800">
                    Lançamentos Recebidos — <span className="text-blue-700 capitalize">{drillModal.label}</span>
                  </h2>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  {drillRows.length} registros · {fmtBRL(drillTotal)} total recebido
                </p>
              </div>
              <button
                onClick={() => setDrillModal(null)}
                className="p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tabela */}
            <div className="overflow-x-auto max-h-[65vh] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-white z-10">
                  <tr className="border-b border-slate-100">
                    <th className="py-3 px-6 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Cliente</th>
                    <th className="py-3 px-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Competência</th>
                    <th className="py-3 px-3 text-center text-xs font-semibold text-slate-500 uppercase tracking-wide">Atraso</th>
                    <th className="py-3 px-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Segmento</th>
                    <th className="py-3 px-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">Valor Recebido</th>
                    <th className="py-3 px-3 text-center text-xs font-semibold text-slate-500 uppercase tracking-wide">Tipo</th>
                  </tr>
                </thead>
                <tbody>
                  {drillRows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400">Nenhum lançamento encontrado.</td>
                    </tr>
                  ) : drillRows.map((r, i) => {
                    const bucket = BUCKETS.find(b => b.key === r._tipo);
                    return (
                      <tr key={i} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-6 font-medium text-slate-800 max-w-[200px] truncate">{r.nome || r.documento || '—'}</td>
                        <td className="py-2.5 px-3 text-slate-600 capitalize">
                          {r.competenciaLabel || r.competenciaKey || '—'}
                        </td>
                        <td className="py-2.5 px-3 text-center text-xs text-slate-500">
                          {r._diff <= 0 ? '—' : `${r._diff} ${r._diff === 1 ? 'mês' : 'meses'}`}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-500">{r.segmento || '—'}</td>
                        <td className="py-2.5 px-3 text-right font-semibold text-slate-800">{fmtBRL(r.valor)}</td>
                        <td className="py-2.5 px-3 text-center">
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${bucket?.bg} ${bucket?.textColor}`}>
                            {r._diff <= 0 ? 'Novo' : 'Velho'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                {drillRows.length > 0 && (
                  <tfoot className="sticky bottom-0 bg-white">
                    <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold">
                      <td className="py-3 px-6 text-slate-800">Total</td>
                      <td colSpan={3} />
                      <td className="py-3 px-3 text-right text-slate-800">{fmtBRL(drillTotal)}</td>
                      <td />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

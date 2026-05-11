import { useState, useMemo } from 'react';
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, ReferenceLine, LabelList,
} from 'recharts';
import { TrendingUp, Download, ChevronUp, ChevronDown } from 'lucide-react';
import { fmtBRL, fmtPct } from '../utils/formatters';
import TooltipInfo from './TooltipInfo';
import FiltroAvancado, { PERIODO_INITIAL } from './FiltroAvancado';
import { exportXlsx } from '../utils/exportXlsx';
import { computeEvolucaoRecebimento } from '../utils/dataProcessor';

/* ── Tooltip do gráfico ─────────────────────────────────────────────────────── */
function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const novo   = payload.find(p => p.dataKey === 'pctNovo')?.value  ?? 0;
  const velho  = payload.find(p => p.dataKey === 'pctVelho')?.value ?? 0;
  const totalEntry = payload[0]?.payload;

  return (
    <div className="bg-white shadow-lg rounded-xl border border-slate-100 p-3 text-sm min-w-[240px]">
      <p className="font-semibold text-slate-700 mb-2 capitalize">{label}</p>

      {totalEntry && (
        <p className="text-xs text-slate-400 mb-2">
          Total recebido: <span className="font-semibold text-slate-700">{fmtBRL(totalEntry.totalRecebido)}</span>
          <span className="ml-1.5 text-slate-300">·</span>
          <span className="ml-1.5">{totalEntry.countTotal} cobranças</span>
        </p>
      )}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="w-3 h-3 rounded-sm shrink-0 bg-green-600" />
            Novo (mesmo mês)
          </span>
          <div className="text-right">
            <span className="font-bold text-green-700">{fmtPct(novo)}</span>
            {totalEntry && <p className="text-[10px] text-slate-400">{fmtBRL(totalEntry.recebidoNovo)}</p>}
          </div>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="w-3 h-3 rounded-sm shrink-0 bg-amber-500" />
            Velho (recuperação)
          </span>
          <div className="text-right">
            <span className="font-bold text-amber-700">{fmtPct(velho)}</span>
            {totalEntry && <p className="text-[10px] text-slate-400">{fmtBRL(totalEntry.recebidoVelho)}</p>}
          </div>
        </div>
        </div>

      <div className="mt-2 pt-2 border-t border-slate-100 text-[10px] text-slate-400">
        Novo + Velho = {fmtPct(novo + velho)} do recebimento do mês
      </div>
    </div>
  );
}

/* ── Ícone de sort ─────────────────────────────────────────────────────────── */
function SortIcon({ field, sortField, sortAsc }) {
  if (sortField !== field) return <ChevronDown className="w-3 h-3 opacity-20 inline ml-0.5" />;
  return sortAsc
    ? <ChevronUp   className="w-3 h-3 inline ml-0.5" />
    : <ChevronDown className="w-3 h-3 inline ml-0.5" />;
}

/* ── Componente principal ──────────────────────────────────────────────────── */
export default function EvolucaoRecebimento({ rows = [] }) {
  const [periodoFilter, setPeriodoFilter] = useState(PERIODO_INITIAL);
  const [sortField,     setSortField]     = useState('key');
  const [sortAsc,       setSortAsc]       = useState(true);
  const [segmento,      setSegmento]      = useState('Todos');
  const [situacao,      setSituacao]      = useState('Todos');

  /* ── Filtra por segmento/situação antes de agregar ── */
  const segFiltRows = useMemo(() => rows.filter(r => {
    if (segmento !== 'Todos' && r.segmento !== segmento) return false;
    if (situacao !== 'Todos' && r.situacao !== situacao) return false;
    return true;
  }), [rows, segmento, situacao]);

  const evolucaoData = useMemo(() => computeEvolucaoRecebimento(segFiltRows), [segFiltRows]);

  const availableMonths = useMemo(
    () => evolucaoData.map(d => ({ key: d.key, label: d.label })),
    [evolucaoData],
  );

  /* ── Filtro de período ── */
  const data = useMemo(() => {
    const { mode, selectedMonths, dateFrom, dateTo } = periodoFilter;
    if (mode === 'months' && selectedMonths.length > 0)
      return evolucaoData.filter(d => selectedMonths.includes(d.key));
    if (mode === 'range')
      return evolucaoData.filter(d => {
        if (dateFrom && d.key < dateFrom.slice(0, 7)) return false;
        if (dateTo   && d.key > dateTo.slice(0, 7))   return false;
        return true;
      });
    return evolucaoData;
  }, [evolucaoData, periodoFilter]);

  /* ── Sort da tabela ── */
  const handleSort = (field) => {
    if (sortField === field) setSortAsc(v => !v);
    else { setSortField(field); setSortAsc(false); }
  };

  const sortedData = useMemo(() => [...data].sort((a, b) => {
    const va = a[sortField] ?? 0;
    const vb = b[sortField] ?? 0;
    if (typeof va === 'string') return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
    return sortAsc ? va - vb : vb - va;
  }), [data, sortField, sortAsc]);

  /* ── Estatísticas do período ── */
  const stats = useMemo(() => {
    if (!data.length) return null;
    const avgNovo       = data.reduce((s, d) => s + d.pctNovo,  0) / data.length;
    const avgVelho      = data.reduce((s, d) => s + d.pctVelho, 0) / data.length;
    const totalRecebido = data.reduce((s, d) => s + d.totalRecebido, 0);
    const totalNovo     = data.reduce((s, d) => s + d.recebidoNovo,  0);
    const totalVelho    = data.reduce((s, d) => s + d.recebidoVelho, 0);
    const pctNovoTotal  = totalRecebido > 0 ? (totalNovo  / totalRecebido) * 100 : 0;
    const pctVelhoTotal = totalRecebido > 0 ? (totalVelho / totalRecebido) * 100 : 0;
    const melhorNovo    = [...data].sort((a, b) => b.pctNovo  - a.pctNovo)[0];
    const melhorVelho   = [...data].sort((a, b) => b.pctVelho - a.pctVelho)[0];
    return { avgNovo, avgVelho, totalRecebido, totalNovo, totalVelho, pctNovoTotal, pctVelhoTotal, melhorNovo, melhorVelho };
  }, [data]);

  /* ── Export ── */
  const handleExport = () => {
    exportXlsx(
      sortedData.map(d => ({
        mes:           d.label,
        totalRecebido: d.totalRecebido,
        recebidoNovo:  d.recebidoNovo,
        recebidoVelho: d.recebidoVelho,
        pctNovo:       +d.pctNovo.toFixed(2),
        pctVelho:      +d.pctVelho.toFixed(2),
        countTotal:    d.countTotal,
        countNovo:     d.countNovo,
        countVelho:    d.countVelho,
      })),
      ['mes','totalRecebido','recebidoNovo','recebidoVelho','pctNovo','pctVelho','countTotal','countNovo','countVelho'],
      ['Mês (Pagamento)','Total Recebido (R$)','Novo (R$)','Velho (R$)','% Novo','% Velho','Qtd Total','Qtd Novo','Qtd Velho'],
      'produtividade_cobranca',
    );
  };

  const minWidth = Math.max(600, data.length * 80);

  if (!rows.length) {
    return (
      <div className="card py-16 text-center text-slate-400">
        Nenhum dado disponível.
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* ── Controles ── */}
      <div className="card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-slate-500" />
          <h2 className="text-base font-semibold text-slate-800">Produtividade da Cobrança</h2>
          <TooltipInfo text="Agrupa por Data de Pagamento. Para cada mês de caixa, mostra quanto % do total recebido veio de dinheiro novo (cobranças pagas no próprio mês de vencimento) vs. dinheiro velho (recuperação de competências anteriores). As duas linhas somam sempre 100%." />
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
            onClick={handleExport}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white text-sm rounded-lg hover:bg-emerald-700 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Exportar XLSX
          </button>
        </div>
      </div>

      {/* ── Legenda conceitual ── */}
      <div className="bg-blue-50 border border-blue-100 rounded-xl px-4 py-3 flex flex-wrap gap-5 text-xs text-slate-600">
        <div className="flex items-center gap-1.5">
          <span className="w-8 border-t-2 border-green-600 shrink-0" />
          <span><strong className="text-green-700">% Novo:</strong> cobranças pagas no próprio mês de vencimento — eficiência corrente</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-8 border-t-2 border-amber-500 border-dashed shrink-0" />
          <span><strong className="text-amber-700">% Velho:</strong> recuperação de competências anteriores</span>
        </div>
<div className="flex items-center gap-1.5 text-slate-500">
          <span className="font-medium">Base:</span>
          <span>Data de Pagamento &nbsp;·&nbsp; % Novo + % Velho = 100%</span>
        </div>
      </div>

      {/* ── KPI cards ── */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 min-w-0">
          <div className="card border-l-4 border-l-slate-300 min-w-0">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
              Total Recebido
              <TooltipInfo text="Soma de todos os recebimentos no período selecionado (Data de Pagamento)." />
            </p>
            <p className="text-lg font-bold text-slate-800 break-all leading-tight">{fmtBRL(stats.totalRecebido)}</p>
            <p className="text-xs text-slate-400 mt-1">{data.length} meses analisados</p>
          </div>

          <div className="card border-l-4 border-l-green-500">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
              % Novo (período)
              <TooltipInfo text="Novo total ÷ Recebido total do período. Quanto da arrecadação veio de cobranças pagas no próprio mês de vencimento." />
            </p>
            <p className="text-2xl font-bold text-green-700">{fmtPct(stats.pctNovoTotal)}</p>
            <p className="text-xs text-slate-400 mt-1 truncate">{fmtBRL(stats.totalNovo)} recebido novo</p>
          </div>

          <div className="card border-l-4 border-l-amber-500 min-w-0">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
              % Velho (período)
              <TooltipInfo text="Velho total ÷ Recebido total do período. Quanto da arrecadação veio de recuperação de dívidas de meses anteriores." />
            </p>
            <p className="text-2xl font-bold text-amber-700">{fmtPct(stats.pctVelhoTotal)}</p>
            <p className="text-xs text-slate-400 mt-1 truncate">{fmtBRL(stats.totalVelho)} recuperado</p>
          </div>

          <div className="card border-l-4 border-l-green-400">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
              Melhor mês (% Novo)
              <TooltipInfo text="Mês com maior percentual de dinheiro novo — indica o mês com melhor eficiência corrente de cobrança." />
            </p>
            {stats.melhorNovo ? (
              <>
                <p className="text-lg font-bold text-green-700 capitalize">{stats.melhorNovo.label}</p>
                <p className="text-sm font-semibold text-green-600">{fmtPct(stats.melhorNovo.pctNovo)} novo</p>
                <p className="text-xs text-slate-400 mt-0.5">{fmtBRL(stats.melhorNovo.totalRecebido)} total recebido</p>
              </>
            ) : <p className="text-sm text-slate-400">—</p>}
          </div>

        </div>
      )}

      {/* ── Gráfico ── */}
      <div className="card">
        <div className="flex items-center gap-2 mb-1">
          <h2 className="text-base font-semibold text-slate-800">
            Composição do Recebimento Mensal — % Novo vs. % Velho
          </h2>
          <TooltipInfo text="Linha verde: % do recebimento que veio de cobranças pagas no prazo (dinheiro novo). Linha âmbar tracejada: % de recuperação (dinheiro velho). As barras cinzas mostram o volume total recebido no eixo direito." />
        </div>
        <p className="text-xs text-slate-400 mb-4">
          Eixo esquerdo: % sobre o total recebido &nbsp;·&nbsp;
          Barras: volume recebido
        </p>

        {data.length === 0 ? (
          <p className="text-sm text-slate-400 py-8 text-center">Nenhum dado no período.</p>
        ) : (
          <div className="overflow-x-auto pb-1">
            <div style={{ minWidth }}>
              <ResponsiveContainer width="100%" height={400}>
                <ComposedChart data={data} margin={{ top: 28, right: 60, bottom: 55, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    angle={-30}
                    textAnchor="end"
                    height={55}
                    interval={0}
                  />
                  {/* Eixo esquerdo: percentual */}
                  <YAxis
                    yAxisId="pct"
                    tickFormatter={v => `${v.toFixed(0)}%`}
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    width={42}
                  />
                  {/* Eixo direito: valor R$ */}
                  <YAxis
                    yAxisId="valor"
                    orientation="right"
                    tickFormatter={v => `R$${(v / 1000).toFixed(0)}k`}
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                    width={52}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />

                  {/* Referência em 50% */}
                  <ReferenceLine
                    yAxisId="pct"
                    y={50}
                    stroke="#cbd5e1"
                    strokeDasharray="4 4"
                    strokeWidth={1}
                    label={{ value: '50%', fontSize: 10, fill: '#94a3b8', position: 'insideTopRight' }}
                  />

                  {/* Barras de volume (contexto) */}
                  <Bar
                    yAxisId="valor"
                    dataKey="totalRecebido"
                    name="Total Recebido (R$)"
                    fill="#e2e8f0"
                    radius={[3, 3, 0, 0]}
                    opacity={0.7}
                  />

                  {/* Linha % Novo */}
                  <Line
                    yAxisId="pct"
                    type="monotone"
                    dataKey="pctNovo"
                    name="% Novo (mesmo mês)"
                    stroke="#16a34a"
                    strokeWidth={2.5}
                    dot={{ fill: '#16a34a', r: 4, strokeWidth: 0 }}
                    activeDot={{ r: 6 }}
                    connectNulls={false}
                  >
                    <LabelList
                      dataKey="pctNovo"
                      position="top"
                      formatter={v => `${v.toFixed(1)}%`}
                      style={{ fontSize: 10, fill: '#16a34a', fontWeight: 700 }}
                    />
                  </Line>

                  {/* Linha % Velho */}
                  <Line
                    yAxisId="pct"
                    type="monotone"
                    dataKey="pctVelho"
                    name="% Velho (recuperação)"
                    stroke="#d97706"
                    strokeWidth={2.5}
                    strokeDasharray="6 3"
                    dot={{ fill: '#d97706', r: 4, strokeWidth: 0 }}
                    activeDot={{ r: 6 }}
                    connectNulls={false}
                  >
                    <LabelList
                      dataKey="pctVelho"
                      position="bottom"
                      formatter={v => v > 0.5 ? `${v.toFixed(1)}%` : ''}
                      style={{ fontSize: 10, fill: '#d97706', fontWeight: 700 }}
                    />
                  </Line>

                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* ── Tabela detalhada ── */}
      <div className="card">
        <div className="flex items-center gap-2 mb-4">
          <h2 className="text-base font-semibold text-slate-800">Detalhe por Mês de Caixa</h2>
          <TooltipInfo text="Agrupado por Data de Pagamento. '% Novo' e '% Velho' incidem sobre o Total Recebido do mês. Clique nos cabeçalhos para ordenar." />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100">
                {[
                  { f: 'key',           label: 'Mês (Pagamento)', align: 'left',  color: 'text-slate-500' },
                  { f: 'totalRecebido', label: 'Total Recebido',  align: 'right', color: 'text-slate-600' },
                  { f: 'recebidoNovo',  label: 'Novo (R$)',       align: 'right', color: 'text-green-600' },
                  { f: 'pctNovo',       label: '% Novo',          align: 'right', color: 'text-green-600' },
                  { f: 'recebidoVelho', label: 'Velho (R$)',      align: 'right', color: 'text-amber-600' },
                  { f: 'pctVelho',      label: '% Velho',         align: 'right', color: 'text-amber-600' },
                  { f: 'countTotal',    label: 'Qtd',             align: 'right', color: 'text-slate-500' },
                ].map(col => (
                  <th
                    key={col.f}
                    onClick={() => handleSort(col.f)}
                    className={`py-2 text-xs font-semibold uppercase tracking-wide cursor-pointer select-none hover:opacity-80 ${col.color} text-${col.align}`}
                  >
                    {col.label}
                    <SortIcon field={col.f} sortField={sortField} sortAsc={sortAsc} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sortedData.map(d => (
                <tr key={d.key} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                  <td className="py-2.5 font-medium text-slate-700 capitalize">{d.label}</td>
                  <td className="py-2.5 text-right font-semibold text-slate-800">{fmtBRL(d.totalRecebido)}</td>
                  <td className="py-2.5 text-right text-green-700 font-medium">
                    {d.recebidoNovo > 0 ? fmtBRL(d.recebidoNovo) : '—'}
                  </td>
                  <td className="py-2.5 text-right">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                      d.pctNovo >= 70 ? 'bg-green-100 text-green-700' :
                      d.pctNovo >= 40 ? 'bg-yellow-100 text-yellow-700' :
                                        'bg-red-100 text-red-700'
                    }`}>
                      {fmtPct(d.pctNovo)}
                    </span>
                  </td>
                  <td className="py-2.5 text-right text-amber-700">
                    {d.recebidoVelho > 0 ? fmtBRL(d.recebidoVelho) : '—'}
                  </td>
                  <td className="py-2.5 text-right">
                    {d.pctVelho > 0 ? (
                      <span className={`text-xs font-semibold ${
                        d.pctVelho >= 60 ? 'text-red-600' :
                        d.pctVelho >= 30 ? 'text-amber-600' : 'text-slate-500'
                      }`}>
                        {fmtPct(d.pctVelho)}
                      </span>
                    ) : <span className="text-xs text-slate-300">—</span>}
                  </td>
                  <td className="py-2.5 text-right text-slate-500 text-xs">{d.countTotal}</td>
                </tr>
              ))}
            </tbody>

            {/* Totais */}
            {data.length > 0 && stats && (() => (
              <tfoot>
                <tr className="bg-slate-50 font-bold border-t-2 border-slate-200">
                  <td className="py-2.5 text-slate-800">Total do período</td>
                  <td className="py-2.5 text-right text-slate-800">{fmtBRL(stats.totalRecebido)}</td>
                  <td className="py-2.5 text-right text-green-700">{fmtBRL(stats.totalNovo)}</td>
                  <td className="py-2.5 text-right">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                      stats.pctNovoTotal >= 70 ? 'bg-green-100 text-green-700' :
                      stats.pctNovoTotal >= 40 ? 'bg-yellow-100 text-yellow-700' :
                                                  'bg-red-100 text-red-700'
                    }`}>
                      {fmtPct(stats.pctNovoTotal)}
                    </span>
                  </td>
                  <td className="py-2.5 text-right text-amber-700">{fmtBRL(stats.totalVelho)}</td>
                  <td className="py-2.5 text-right text-amber-700">{fmtPct(stats.pctVelhoTotal)}</td>
                  <td className="py-2.5 text-right text-slate-600">
                    {data.reduce((s, d) => s + d.countTotal, 0)}
                  </td>
                </tr>
              </tfoot>
            ))()}
          </table>
        </div>
      </div>

    </div>
  );
}

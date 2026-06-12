import { useState, useMemo } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
  ComposedChart, Line, Legend, ReferenceLine, LabelList,
} from 'recharts';
import {
  DollarSign, AlertTriangle, TrendingDown, Users, Clock, X, Download,
  Activity,
} from 'lucide-react';
import { exportAgingDrill, exportEvolucaoIndicadores } from '../utils/exportXlsx';
import KPICard from './KPICard';
import TooltipInfo from './TooltipInfo';
import FiltroAvancado, { PERIODO_INITIAL } from './FiltroAvancado';
import { fmtBRL, fmtPct, fmtDate } from '../utils/formatters';
import { AGING_COLORS, AGING_LABELS } from '../constants';
import { computeKPIs, computeAgingData, filterRows, computeRecebimentoTemporal, computeInadimplenciaTemporal } from '../utils/dataProcessor';


function EvolChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const rec     = payload.find(p => p.dataKey === 'valorRec')?.value  ?? 0;
  const ven     = payload.find(p => p.dataKey === 'valorVen')?.value  ?? 0;
  const pctItem = payload.find(p => p.dataKey === 'pctInad');
  return (
    <div className="bg-white shadow-lg rounded-xl border border-slate-100 p-3 text-sm min-w-[220px]">
      <p className="font-semibold text-slate-700 mb-2 capitalize">{label}</p>
      <div className="flex justify-between gap-4 mt-1">
        <span className="flex items-center gap-1.5 text-slate-600">
          <span className="w-2.5 h-2.5 rounded-full bg-green-500 shrink-0" />
          Recebido
        </span>
        <span className="font-bold text-green-700">{fmtBRL(rec)}</span>
      </div>
      <div className="flex justify-between gap-4 mt-1">
        <span className="flex items-center gap-1.5 text-slate-600">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500 shrink-0" />
          Vencido
        </span>
        <span className="font-bold text-red-700">{fmtBRL(ven)}</span>
      </div>
      {pctItem && pctItem.value !== null && (
        <div className="mt-2 pt-2 border-t border-slate-100 flex justify-between text-xs">
          <span className="text-slate-500">% Inadimplência</span>
          <span className={`font-bold ${
            pctItem.value > 50 ? 'text-red-600' :
            pctItem.value > 20 ? 'text-amber-600' : 'text-green-600'
          }`}>
            {fmtPct(pctItem.value)}
          </span>
        </div>
      )}
    </div>
  );
}

const FILTER_INITIAL = {
  segmento: 'Todos', situacao: 'Todos',
  periodoMode: 'all', selectedMonths: [], dateFrom: '', dateTo: '',
  valorMin: '', valorMax: '',
};

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white shadow-lg rounded-xl border border-slate-100 p-3 text-sm">
      <p className="font-semibold text-slate-700 mb-1">{label}</p>
      <p className="text-slate-600">Valor: <span className="font-bold text-red-600">{fmtBRL(payload[0]?.value)}</span></p>
    </div>
  );
};

/* ── Modal de drill-down ─────────────────────────────────────────────────────── */
function AgingDrillModal({ bucket, rows, onClose }) {
  const cobr = rows
    .filter(r => r.situacao === 'vencida' && r.agingBucket === bucket)
    .sort((a, b) => (b.diasAtraso ?? 0) - (a.diasAtraso ?? 0));

  const total = cobr.reduce((s, r) => s + r.valor, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <span
              className="w-3 h-3 rounded-full shrink-0"
              style={{ backgroundColor: AGING_COLORS[bucket] ?? '#94a3b8' }}
            />
            <div>
              <h2 className="text-base font-semibold text-slate-800">
                Cobranças Vencidas — {bucket}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {cobr.length} cobrança{cobr.length !== 1 ? 's' : ''} · Total: <span className="font-semibold text-red-600">{fmtBRL(total)}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => exportAgingDrill(bucket, cobr)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white text-xs rounded-lg hover:bg-emerald-700 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar XLSX
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-y-auto flex-1">
          {cobr.length === 0 ? (
            <p className="py-12 text-center text-slate-400 text-sm">Nenhuma cobrança nesta faixa.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="py-2.5 px-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Cliente</th>
                  <th className="py-2.5 px-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Documento</th>
                  <th className="py-2.5 px-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">Valor</th>
                  <th className="py-2.5 px-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">Vencimento</th>
                  <th className="py-2.5 px-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">Atraso</th>
                </tr>
              </thead>
              <tbody>
                {cobr.map((r, i) => (
                  <tr key={i} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                    <td className="py-2.5 px-4 font-medium text-slate-800">{r.nome || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-500 text-xs">{r.documento || '—'}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-red-600">{fmtBRL(r.valor)}</td>
                    <td className="py-2.5 px-3 text-right text-slate-600 text-xs">
                      {fmtDate(r.vencimentoOriginal || r.vencimento)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <span className="text-xs font-semibold" style={{ color: AGING_COLORS[bucket] ?? '#64748b' }}>
                        {r.diasAtraso > 0 ? `${r.diasAtraso}d` : '—'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 border-t-2 border-slate-200 font-bold">
                  <td className="py-2.5 px-4 text-slate-800" colSpan={2}>Total</td>
                  <td className="py-2.5 px-3 text-right text-red-600">{fmtBRL(total)}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Componente principal ─────────────────────────────────────────────────────── */
export default function DiagnosticoGeral({ rows = [] }) {
  const [drillBucket, setDrillBucket] = useState(null);
  const [filters, setFilters] = useState(FILTER_INITIAL);

  const availableMonths = useMemo(() => {
    const map = {};
    rows.forEach(r => {
      if (r.situacao === 'recebida' && r.dataPagamento) {
        const pd = r.dataPagamento;
        const key = `${pd.getFullYear()}-${String(pd.getMonth() + 1).padStart(2, '0')}`;
        if (!map[key]) map[key] = pd.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
      } else if (r.competenciaKey && r.competenciaKey !== 'Sem data') {
        if (!map[r.competenciaKey]) map[r.competenciaKey] = r.competenciaLabel;
      }
    });
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, label]) => ({ key, label }));
  }, [rows]);

  const filteredRows = useMemo(() => filterRows(rows, {
    segmento: filters.segmento,
    situacao: filters.situacao,
    periodoMode: filters.periodoMode,
    selectedMonths: filters.selectedMonths,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    valorMin: filters.valorMin,
    valorMax: filters.valorMax,
  }), [rows, filters]);

  const kpis      = useMemo(() => computeKPIs(filteredRows),      [filteredRows]);
  const agingData = useMemo(() => computeAgingData(filteredRows),  [filteredRows]);

  const periodoFilterValue = {
    mode: filters.periodoMode, selectedMonths: filters.selectedMonths,
    dateFrom: filters.dateFrom, dateTo: filters.dateTo,
  };

  const hasActiveFilters =
    filters.segmento  !== 'Todos' || filters.situacao !== 'Todos' ||
    filters.periodoMode !== 'all'  || filters.valorMin !== '' || filters.valorMax !== '';

  const agingChartData = agingData.map(d => ({
    name: AGING_LABELS[d.bucket] ?? d.bucket,
    fullName: d.bucket,
    valor: d.valor,
    count: d.count,
  }));

  /* ── Evolução de Indicadores — state e memos ── */
  const [showLiquido,   setShowLiquido]   = useState(false);
  const [segmentoEvol,  setSegmentoEvol]  = useState('Todos');
  const [situacaoEvol,  setSituacaoEvol]  = useState('Todos');
  const [periodoEvol,   setPeriodoEvol]   = useState(PERIODO_INITIAL);

  const evolFiltRows = useMemo(() => rows.filter(r => {
    if (segmentoEvol !== 'Todos' && r.segmento !== segmentoEvol) return false;
    if (situacaoEvol !== 'Todos' && r.situacao !== situacaoEvol) return false;
    return true;
  }), [rows, segmentoEvol, situacaoEvol]);

  const recebimentoData   = useMemo(() => computeRecebimentoTemporal(evolFiltRows),   [evolFiltRows]);
  const inadimplenciaData = useMemo(() => computeInadimplenciaTemporal(evolFiltRows), [evolFiltRows]);

  const allMonthsEvol = useMemo(() => {
    const map = {};
    const ensure = (key, label) => {
      if (!map[key]) map[key] = {
        key, name: label,
        valorRecebido: 0, valorRecebidoLiquido: 0, countRecebido: 0,
        valorVencido:  0, valorVencidoLiquido:  0, countVencido:  0,
      };
    };
    recebimentoData.forEach(d => {
      ensure(d.key, d.label);
      map[d.key].valorRecebido        += d.valor;
      map[d.key].valorRecebidoLiquido += d.valorLiquido ?? d.valor;
      map[d.key].countRecebido        += d.count;
    });
    inadimplenciaData.forEach(d => {
      ensure(d.key, d.label);
      map[d.key].valorVencido        += d.valor;
      map[d.key].valorVencidoLiquido += d.valorLiquido ?? d.valor;
      map[d.key].countVencido        += d.count;
    });
    return Object.values(map)
      .sort((a, b) => a.key.localeCompare(b.key))
      .map(d => {
        const base = d.valorRecebido + d.valorVencido;
        return { ...d, pctInadRaw: base > 0 ? (d.valorVencido / base) * 100 : null };
      });
  }, [recebimentoData, inadimplenciaData]);

  const availableMonthsEvol = useMemo(
    () => allMonthsEvol.map(d => ({ key: d.key, label: d.name })),
    [allMonthsEvol],
  );

  const monthsEvol = useMemo(() => {
    const { mode, selectedMonths, dateFrom, dateTo } = periodoEvol;
    if (mode === 'months' && selectedMonths.length > 0)
      return allMonthsEvol.filter(d => selectedMonths.includes(d.key));
    if (mode === 'range')
      return allMonthsEvol.filter(d => {
        if (dateFrom && d.key < dateFrom.slice(0, 7)) return false;
        if (dateTo   && d.key > dateTo.slice(0, 7))   return false;
        return true;
      });
    return allMonthsEvol;
  }, [allMonthsEvol, periodoEvol]);

  const recKeyEvol = showLiquido ? 'valorRecebidoLiquido' : 'valorRecebido';
  const venKeyEvol = showLiquido ? 'valorVencidoLiquido'  : 'valorVencido';

  const chartDataEvol = useMemo(() => monthsEvol.map((d, i) => {
    const prev    = monthsEvol[i - 1];
    const prevPct = prev?.pctInadRaw ?? null;
    const deltaPct = d.pctInadRaw !== null && prevPct !== null ? d.pctInadRaw - prevPct : null;
    return { ...d, valorRec: d[recKeyEvol], valorVen: d[venKeyEvol], pctInad: d.pctInadRaw, deltaPct };
  }), [monthsEvol, recKeyEvol, venKeyEvol]);

  const minWidthEvol = Math.max(500, monthsEvol.length * 80);

  return (
    <div className="space-y-6">

      {/* Filtros da página */}
      <div className="card flex flex-wrap gap-3 items-center justify-between">
        <p className="text-sm font-semibold text-slate-700">Filtros</p>
        <div className="flex flex-wrap gap-2 items-center">
          <select
            value={filters.segmento}
            onChange={e => setFilters(f => ({ ...f, segmento: e.target.value }))}
            className="text-sm rounded-lg border border-slate-200 px-3 py-1.5 outline-none focus:ring-2 focus:ring-blue-200 bg-white"
          >
            <option value="Todos">Todos os segmentos</option>
            <option value="Bancário">Bancário</option>
            <option value="Agro">Agro</option>
            <option value="Outros">Outros</option>
          </select>
          <select
            value={filters.situacao}
            onChange={e => setFilters(f => ({ ...f, situacao: e.target.value }))}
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
            value={periodoFilterValue}
            onChange={pf => setFilters(f => ({
              ...f,
              periodoMode: pf.mode,
              selectedMonths: pf.selectedMonths,
              dateFrom: pf.dateFrom,
              dateTo: pf.dateTo,
            }))}
            dark={false}
          />
          <input
            type="number"
            placeholder="Valor mín."
            value={filters.valorMin}
            onChange={e => setFilters(f => ({ ...f, valorMin: e.target.value }))}
            className="text-sm rounded-lg border border-slate-200 px-3 py-1.5 outline-none focus:ring-2 focus:ring-blue-200 w-28"
          />
          <input
            type="number"
            placeholder="Valor máx."
            value={filters.valorMax}
            onChange={e => setFilters(f => ({ ...f, valorMax: e.target.value }))}
            className="text-sm rounded-lg border border-slate-200 px-3 py-1.5 outline-none focus:ring-2 focus:ring-blue-200 w-28"
          />
          {hasActiveFilters && (
            <button
              onClick={() => setFilters(FILTER_INITIAL)}
              className="text-sm text-blue-600 hover:text-blue-800 cursor-pointer"
            >
              Limpar filtros
            </button>
          )}
        </div>
        {hasActiveFilters && (
          <p className="text-xs text-blue-600 w-full">
            {filteredRows.length} de {rows.length} registros exibidos
          </p>
        )}
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          title="Total Vencidos"
          value={fmtBRL(kpis.totalVencido)}
          sub={`Liq.: ${fmtBRL(kpis.totalVencidoLiquido)}`}
          sub2={`${kpis.totalVencidas} cobranças vencidas`}
          icon={AlertTriangle}
          color="red"
          tooltip="Soma da coluna 'Valor' de todos os registros com Situação = 'Vencida'. O valor líquido é a soma da coluna 'Valor Líquido'."
        />
        <KPICard
          title="Total Recebido"
          value={fmtBRL(kpis.totalRecebido)}
          sub={`Liq.: ${fmtBRL(kpis.totalRecebidoLiquido)}`}
          sub2={`${kpis.totalRecebidas} cobranças recebidas`}
          icon={DollarSign}
          color="green"
          tooltip="Soma da coluna 'Valor' de todos os registros com Situação = 'Recebida'. Quando um filtro de período está ativo, usa a Data de Pagamento como referência (dinheiro que entrou em caixa no período). O valor líquido usa a coluna 'Valor Líquido'."
        />
        <KPICard
          title="Taxa de Inadimplência"
          value={fmtPct(kpis.pctInadimplencia)}
          sub={`Base: Vencidas ÷ (Recebidas + Vencidas)`}
          sub2={`${fmtBRL(kpis.totalVencido)} de ${fmtBRL(kpis.totalVencido + kpis.totalRecebido)}`}
          icon={TrendingDown}
          color="amber"
          tooltip="Vencidos ÷ (Vencidos + Recebidos) × 100. Considera apenas as duas categorias principais de receita."
        />
        <KPICard
          title="Ticket Médio Vencido"
          value={fmtBRL(kpis.ticketMedio)}
          sub="Média por cobrança vencida"
          sub2={`${kpis.totalRegistros} registros no total`}
          icon={Users}
          color="purple"
          tooltip="Total Vencido ÷ Quantidade de cobranças com situação 'Vencida'."
        />
      </div>

      {/* Aging chart */}
      <div className="card">
        <div className="flex items-center gap-2 mb-1">
          <Clock className="w-5 h-5 text-slate-500" />
          <h2 className="text-base font-semibold text-slate-800">Aging List — Vencidos por Faixa de Atraso</h2>
          <TooltipInfo text="Distribui as cobranças 'Vencida' por faixa de dias em atraso, calculado entre o Vencimento Original e hoje. Clique em qualquer faixa para ver a lista de cobranças." />
        </div>
        <p className="text-xs text-slate-400 mb-5">
          Calculado a partir do Vencimento Original (ou Vencimento). Clique em uma faixa para ver as cobranças.
        </p>

        {/* Summary cards */}
        <div className="grid grid-cols-4 lg:grid-cols-8 gap-2 mb-6">
          {agingData.map(d => {
            const isFuturo = d.bucket === 'Vencimento futuro';
            return (
              <button
                key={d.bucket}
                onClick={() => setDrillBucket(d.bucket)}
                className={`text-center p-3 rounded-xl border hover:shadow-sm transition-all cursor-pointer group relative ${
                  isFuturo
                    ? 'bg-amber-50 border-amber-200 hover:border-amber-400 hover:bg-amber-50'
                    : 'bg-slate-50 border-slate-100 hover:border-slate-300 hover:bg-white'
                }`}
              >
                {isFuturo && (
                  <div
                    className="absolute top-1.5 right-1.5"
                    title="Anomalia: cobranças marcadas como 'Vencida' mas com data futura ou sem data de vencimento. Verifique esses lançamentos na planilha de origem. Clique no card para ver os detalhes."
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                  </div>
                )}
                <div className="w-3 h-3 rounded-full mx-auto mb-2 group-hover:scale-110 transition-transform" style={{ backgroundColor: AGING_COLORS[d.bucket] }} />
                <p className={`text-xs font-medium mb-1 leading-tight ${isFuturo ? 'text-amber-700' : 'text-slate-600'}`}>{d.bucket}</p>
                <p className="text-sm font-bold text-slate-800">{fmtBRL(d.valor)}</p>
                <p className="text-xs text-slate-400">Liq: {fmtBRL(d.valorLiquido ?? d.valor)}</p>
                <p className="text-xs text-slate-500">{d.count} cobr.</p>
              </button>
            );
          })}
        </div>

        {/* Bar chart — clickable bars */}
        <div className="overflow-x-auto">
          <div style={{ minWidth: Math.max(560, agingChartData.length * 80) }}>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={agingChartData}
                barGap={4}
                onClick={e => {
                  if (e?.activePayload?.[0]) {
                    setDrillBucket(e.activePayload[0].payload.fullName);
                  }
                }}
                style={{ cursor: 'pointer' }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickFormatter={v => `R$${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="valor" radius={[6, 6, 0, 0]}>
                  {agingChartData.map(entry => (
                    <Cell key={entry.name} fill={AGING_COLORS[entry.fullName] ?? '#94a3b8'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Summary table */}
      <div className="card">
        <div className="flex items-center gap-2 mb-4">
          <h2 className="text-base font-semibold text-slate-800">Resumo Financeiro por Faixa</h2>
          <TooltipInfo text="Todos os valores são da coluna 'Valor'. A coluna Líquido usa 'Valor Líquido'. % calculado sobre o total de vencidos. Clique em uma linha para ver as cobranças." />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100">
                <th className="text-left py-2 text-xs font-semibold text-slate-500 uppercase tracking-wide">Faixa de Atraso</th>
                <th className="text-right py-2 text-xs font-semibold text-slate-500 uppercase tracking-wide">Qtd</th>
                <th className="text-right py-2 text-xs font-semibold text-slate-500 uppercase tracking-wide">Valor</th>
                <th className="text-right py-2 text-xs font-semibold text-slate-500 uppercase tracking-wide">Valor Líquido</th>
                <th className="text-right py-2 text-xs font-semibold text-slate-500 uppercase tracking-wide">% do Total</th>
              </tr>
            </thead>
            <tbody>
              {agingData.map(d => {
                const pct = kpis.totalVencido > 0 ? (d.valor / kpis.totalVencido) * 100 : 0;
                return (
                  <tr
                    key={d.bucket}
                    onClick={() => setDrillBucket(d.bucket)}
                    className="border-b border-slate-50 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 font-medium text-slate-700">
                      <span className="inline-block w-2 h-2 rounded-full mr-2" style={{ backgroundColor: AGING_COLORS[d.bucket] }} />
                      {d.bucket}
                    </td>
                    <td className="py-2.5 text-right text-slate-600">{d.count}</td>
                    <td className="py-2.5 text-right font-semibold text-slate-800">{fmtBRL(d.valor)}</td>
                    <td className="py-2.5 text-right text-slate-600">{fmtBRL(d.valorLiquido ?? d.valor)}</td>
                    <td className="py-2.5 text-right text-slate-600">{fmtPct(pct)}</td>
                  </tr>
                );
              })}
              <tr className="bg-slate-50 font-bold border-t border-slate-200">
                <td className="py-2.5 text-slate-800">Total Vencidos</td>
                <td className="py-2.5 text-right text-slate-800">{agingData.reduce((s, d) => s + d.count, 0)}</td>
                <td className="py-2.5 text-right text-red-600">{fmtBRL(kpis.totalVencido)}</td>
                <td className="py-2.5 text-right text-red-600">{fmtBRL(kpis.totalVencidoLiquido)}</td>
                <td className="py-2.5 text-right text-slate-800">100%</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Evolução de Indicadores ─────────────────────────────────────────── */}
      <div className="border-t-2 border-slate-200 pt-6 space-y-6">

        {/* Controles */}
        <div className="card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-slate-500" />
            <h2 className="text-base font-semibold text-slate-800">Evolução de Indicadores</h2>
            <TooltipInfo text="Recebido agrupado pela coluna 'Data de Pagamento'; Vencido agrupado pela coluna 'Vencimento Original'. A tendência (seta) é calculada por regressão linear sobre os meses do período, indicando se os indicadores estão melhorando ou piorando." />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={segmentoEvol}
              onChange={e => setSegmentoEvol(e.target.value)}
              className="text-sm rounded-lg border border-slate-200 px-3 py-1.5 outline-none focus:ring-2 focus:ring-blue-200 bg-white"
            >
              <option value="Todos">Todos os segmentos</option>
              <option value="Bancário">Bancário</option>
              <option value="Agro">Agro</option>
              <option value="Outros">Outros</option>
            </select>
            <select
              value={situacaoEvol}
              onChange={e => setSituacaoEvol(e.target.value)}
              className="text-sm rounded-lg border border-slate-200 px-3 py-1.5 outline-none focus:ring-2 focus:ring-blue-200 bg-white"
            >
              <option value="Todos">Todas as situações</option>
              <option value="vencida">Vencida</option>
              <option value="recebida">Recebida</option>
              <option value="confirmada">Confirmada</option>
              <option value="pendente">Pendente</option>
            </select>
            <FiltroAvancado
              availableMonths={availableMonthsEvol}
              value={periodoEvol}
              onChange={setPeriodoEvol}
              dark={false}
            />
            <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
              {[false, true].map(liq => (
                <button
                  key={String(liq)}
                  onClick={() => setShowLiquido(liq)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer ${
                    showLiquido === liq ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'
                  }`}
                >
                  {liq ? 'Valor Líquido' : 'Valor Bruto'}
                </button>
              ))}
            </div>
            <button
              onClick={() => exportEvolucaoIndicadores(chartDataEvol)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white text-sm rounded-lg hover:bg-emerald-700 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Exportar XLSX
            </button>
          </div>
        </div>

        {/* Gráfico combinado */}
        <div className="card">
          <div className="flex items-center gap-2 mb-1">
            <h2 className="text-base font-semibold text-slate-800">
              Recebimento &amp; Inadimplência — Evolução Mensal
            </h2>
            <TooltipInfo text="Barras verdes: soma da coluna 'Valor' das recebidas por Data de Pagamento. Barras vermelhas: soma das vencidas por Vencimento Original. Linha laranja (eixo direito): % inadimplência = Vencido ÷ (Vencido + Recebido) × 100. Linha tracejada vermelha: referência de 20%." />
          </div>
          <p className="text-xs text-slate-400 mb-4">
            Recebido → Data de Pagamento &nbsp;·&nbsp; Vencidos → Vencimento Original
            &nbsp;·&nbsp; {showLiquido ? 'Valor Líquido' : 'Valor Bruto'}
          </p>
          {chartDataEvol.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">Nenhum dado no período.</p>
          ) : (
            <div className="overflow-x-auto pb-1">
              <div style={{ minWidth: minWidthEvol }}>
                <ResponsiveContainer width="100%" height={360}>
                  <ComposedChart data={chartDataEvol} barGap={2} barCategoryGap="28%">
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: '#64748b' }}
                      angle={-30}
                      textAnchor="end"
                      height={55}
                      interval={0}
                    />
                    <YAxis
                      yAxisId="valor"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickFormatter={v => `R$${(v / 1000).toFixed(0)}k`}
                      width={65}
                    />
                    <YAxis
                      yAxisId="pct"
                      orientation="right"
                      tick={{ fontSize: 11, fill: '#f97316' }}
                      tickFormatter={v => `${v.toFixed(0)}%`}
                      width={45}
                      domain={[0, 'auto']}
                    />
                    <Tooltip content={<EvolChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <ReferenceLine
                      yAxisId="pct"
                      y={20}
                      stroke="#dc2626"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                      label={{ value: 'Ref. 20%', fontSize: 10, fill: '#dc2626', position: 'insideTopRight' }}
                    />
                    <Bar yAxisId="valor" dataKey="valorRec" name="Recebido" fill="#16a34a" radius={[3,3,0,0]}>
                      <LabelList
                        dataKey="valorRec"
                        position="top"
                        formatter={v => v > 0 ? `${(v / 1000).toFixed(0)}k` : ''}
                        style={{ fontSize: 9, fill: '#16a34a', fontWeight: 700 }}
                      />
                    </Bar>
                    <Bar yAxisId="valor" dataKey="valorVen" name="Vencido" fill="#dc2626" radius={[3,3,0,0]}>
                      <LabelList
                        dataKey="valorVen"
                        position="top"
                        formatter={v => v > 0 ? `${(v / 1000).toFixed(0)}k` : ''}
                        style={{ fontSize: 9, fill: '#dc2626', fontWeight: 700 }}
                      />
                    </Bar>
                    <Line
                      yAxisId="pct"
                      type="monotone"
                      dataKey="pctInad"
                      name="% Inad."
                      stroke="#f97316"
                      strokeWidth={2.5}
                      dot={{ fill: '#f97316', r: 4, strokeWidth: 0 }}
                      activeDot={{ r: 6 }}
                      connectNulls={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>

        {/* Tabela de evolução mês a mês */}
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <h2 className="text-base font-semibold text-slate-800">Evolução Mês a Mês</h2>
            <TooltipInfo text="Δ = variação da % de inadimplência em pontos percentuais em relação ao mês anterior. Verde = melhora (inad. caiu), vermelho = piora (inad. subiu)." />
          </div>
          {chartDataEvol.length === 0 ? (
            <p className="text-sm text-slate-400">Nenhum dado no período.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className="py-2 text-left   text-xs font-semibold text-slate-500 uppercase tracking-wide">Mês</th>
                    <th className="py-2 text-right  text-xs font-semibold text-green-600 uppercase tracking-wide">Recebido</th>
                    <th className="py-2 text-right  text-xs font-semibold text-red-600   uppercase tracking-wide">Vencido</th>
                    <th className="py-2 text-right  text-xs font-semibold text-slate-500 uppercase tracking-wide">% Inad.</th>
                    <th className="py-2 text-right  text-xs font-semibold text-orange-500 uppercase tracking-wide">Δ p.p.</th>
                    <th className="py-2 text-right  text-xs font-semibold text-slate-500 uppercase tracking-wide">Situação</th>
                  </tr>
                </thead>
                <tbody>
                  {chartDataEvol.map(d => {
                    const hasData = d.valorRecebido > 0 || d.valorVencido > 0;
                    return (
                      <tr key={d.key} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 font-medium text-slate-700 capitalize">{d.name}</td>
                        <td className="py-2.5 text-right text-green-700 font-medium">
                          {d.valorRec > 0 ? fmtBRL(d.valorRec) : '—'}
                        </td>
                        <td className="py-2.5 text-right text-red-700 font-semibold">
                          {d.valorVen > 0 ? fmtBRL(d.valorVen) : '—'}
                        </td>
                        <td className="py-2.5 text-right">
                          {d.pctInad !== null ? (
                            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                              d.pctInad > 50 ? 'bg-red-100 text-red-700'       :
                              d.pctInad > 20 ? 'bg-yellow-100 text-yellow-700' :
                                               'bg-green-100 text-green-700'
                            }`}>
                              {fmtPct(d.pctInad)}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-300">—</span>
                          )}
                        </td>
                        <td className="py-2.5 text-right">
                          {d.deltaPct !== null ? (
                            <span className={`text-xs font-semibold flex items-center justify-end gap-0.5 ${
                              d.deltaPct < -0.5 ? 'text-green-600' :
                              d.deltaPct >  0.5 ? 'text-red-600'   : 'text-slate-400'
                            }`}>
                              {d.deltaPct >  0.5 ? '▲' : d.deltaPct < -0.5 ? '▼' : '●'}
                              {d.deltaPct > 0 ? '+' : ''}{d.deltaPct.toFixed(1)} p.p.
                            </span>
                          ) : (
                            <span className="text-xs text-slate-300">—</span>
                          )}
                        </td>
                        <td className="py-2.5 text-right">
                          {!hasData ? (
                            <span className="text-xs text-slate-300">Sem dados</span>
                          ) : d.deltaPct === null ? (
                            <span className="text-xs text-slate-400">Início</span>
                          ) : d.deltaPct < -0.5 ? (
                            <span className="text-xs font-semibold text-green-600">Melhorou</span>
                          ) : d.deltaPct > 0.5 ? (
                            <span className="text-xs font-semibold text-red-600">Piorou</span>
                          ) : (
                            <span className="text-xs text-slate-400">Estável</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {chartDataEvol.length > 0 && (() => {
                    const totRec = chartDataEvol.reduce((s, d) => s + d.valorRec, 0);
                    const totVen = chartDataEvol.reduce((s, d) => s + d.valorVen, 0);
                    const totBase = totRec + totVen;
                    const totPct = totBase > 0 ? (totVen / totBase) * 100 : 0;
                    return (
                      <tr className="bg-slate-50 font-bold border-t-2 border-slate-200">
                        <td className="py-2.5 text-slate-800">Total do período</td>
                        <td className="py-2.5 text-right text-green-700">{fmtBRL(totRec)}</td>
                        <td className="py-2.5 text-right text-red-700">{fmtBRL(totVen)}</td>
                        <td className="py-2.5 text-right">
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                            totPct > 20 ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
                          }`}>
                            {fmtPct(totPct)}
                          </span>
                        </td>
                        <td /><td />
                      </tr>
                    );
                  })()}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>

      {/* Drill-down modal */}
      {drillBucket && (
        <AgingDrillModal
          bucket={drillBucket}
          rows={filteredRows}
          onClose={() => setDrillBucket(null)}
        />
      )}
    </div>
  );
}

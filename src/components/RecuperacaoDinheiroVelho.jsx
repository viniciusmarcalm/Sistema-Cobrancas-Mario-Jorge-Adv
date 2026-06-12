import { useMemo, useState, useCallback } from 'react';
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts';
import { ChevronDown, ChevronRight } from 'lucide-react';
import FiltroAvancado, { PERIODO_INITIAL } from './FiltroAvancado';
import TooltipInfo from './TooltipInfo';
import { monthsDiffCalc } from '../utils/dataProcessor';

const fmt  = v => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const fPct = v => `${Number(v).toFixed(1)}%`;

const FILTER_INITIAL = {
  segmento: 'Todos',
  situacao: 'Todos',
  periodo: PERIODO_INITIAL,
  valorMin: '',
  valorMax: '',
};

function PctBar({ value }) {
  const color = value >= 80 ? 'bg-green-500' : value >= 50 ? 'bg-amber-400' : 'bg-red-400';
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.min(100, value)}%` }} />
      </div>
      <span className={`text-xs font-semibold w-10 text-right ${value >= 80 ? 'text-green-600' : value >= 50 ? 'text-amber-500' : 'text-red-500'}`}>
        {fPct(value)}
      </span>
    </div>
  );
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const bar  = payload.find(p => p.dataKey === 'valor');
  const line = payload.find(p => p.dataKey === 'acumulado');
  return (
    <div className="bg-white shadow-lg rounded-xl border border-slate-100 p-3 text-sm min-w-[200px]">
      <p className="font-semibold text-slate-700 mb-2">{label}</p>
      {bar && (
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Recuperado</span>
          <span className="text-green-600 font-bold">{fmt(bar.value ?? 0)}</span>
        </div>
      )}
      {bar?.payload?.count != null && (
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Cobranças</span>
          <span className="text-slate-600">{bar.payload.count}</span>
        </div>
      )}
      {line && (
        <div className="flex justify-between gap-4 border-t border-slate-100 mt-1.5 pt-1.5">
          <span className="text-slate-500">Acumulado</span>
          <span className="text-blue-600 font-bold">{fmt(line.value ?? 0)}</span>
        </div>
      )}
    </div>
  );
}

const fmtDate = d => d instanceof Date ? d.toLocaleDateString('pt-BR') : '—';

function ParcelasExpand({ rows, competenciaKey }) {
  const [situFilter, setSituFilter] = useState('Todos');

  const parcelas = useMemo(() => {
    const base = rows.filter(r => r.competenciaKey === competenciaKey);
    if (situFilter === 'Todos') return base;
    return base.filter(r => r.situacao === situFilter);
  }, [rows, competenciaKey, situFilter]);

  const totais = useMemo(() => ({
    valor: parcelas.reduce((s, r) => s + (r.valor || 0), 0),
    count: parcelas.length,
  }), [parcelas]);

  const FILTROS = [
    { label: 'Todos',    value: 'Todos'    },
    { label: 'Recebido', value: 'recebida' },
    { label: 'Vencido',  value: 'vencida'  },
  ];

  return (
    <div className="bg-slate-50 border-t border-slate-100 px-4 py-4">
      {/* Filtro situação */}
      <div className="flex items-center gap-2 mb-3">
        <span className="text-xs text-slate-500 font-medium">Situação:</span>
        {FILTROS.map(f => (
          <button
            key={f.value}
            onClick={() => setSituFilter(f.value)}
            className={`text-xs px-3 py-1 rounded-full font-medium transition-colors cursor-pointer ${
              situFilter === f.value
                ? f.value === 'recebida' ? 'bg-green-100 text-green-700 ring-1 ring-green-200'
                : f.value === 'vencida'  ? 'bg-red-100 text-red-700 ring-1 ring-red-200'
                : 'bg-blue-100 text-blue-700 ring-1 ring-blue-200'
                : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:ring-slate-300'
            }`}
          >
            {f.label}
          </button>
        ))}
        <span className="text-xs text-slate-400 ml-auto">{parcelas.length} parcela{parcelas.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Tabela de parcelas */}
      {parcelas.length === 0 ? (
        <p className="text-xs text-slate-400 py-4 text-center">Nenhuma parcela para o filtro selecionado</p>
      ) : (
        <div className="overflow-x-auto rounded-lg">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-white border-b border-slate-200">
                {['Nome / Devedor', 'Documento', 'Vencimento Original', 'Data Pagamento', 'Valor', 'Atraso', 'Situação'].map(h => (
                  <th key={h} className="text-left py-2 px-3 font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {parcelas.map((r, i) => (
                <tr key={r._idx ?? i} className="border-b border-slate-100 hover:bg-white transition-colors">
                  <td className="py-2 px-3 font-medium text-slate-700 max-w-[200px] truncate">{r.nome || '—'}</td>
                  <td className="py-2 px-3 text-slate-500">{r.documento || '—'}</td>
                  <td className="py-2 px-3 text-slate-600">{fmtDate(r.vencimentoOriginal || r.vencimento)}</td>
                  <td className="py-2 px-3 text-slate-600">{r.situacao === 'recebida' ? fmtDate(r.dataPagamento) : '—'}</td>
                  <td className="py-2 px-3 font-semibold text-slate-700 whitespace-nowrap">{fmt(r.valor || 0)}</td>
                  <td className="py-2 px-3 text-slate-500">{r.diasAtraso > 0 ? `${r.diasAtraso}d` : '—'}</td>
                  <td className="py-2 px-3">
                    <span className={`inline-block px-2 py-0.5 rounded-full font-semibold ${
                      r.situacao === 'recebida'
                        ? 'bg-green-100 text-green-700'
                        : 'bg-red-100 text-red-700'
                    }`}>
                      {r.situacao === 'recebida' ? 'Recebido' : 'Vencido'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-white border-t-2 border-slate-200">
                <td colSpan={4} className="py-2 px-3 font-bold text-slate-600">Total ({totais.count})</td>
                <td className="py-2 px-3 font-bold text-slate-700">{fmt(totais.valor)}</td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}

export default function RecuperacaoDinheiroVelho({ rows }) {
  const [filters, setFilters] = useState(FILTER_INITIAL);
  const [expandedKey, setExpandedKey] = useState(null);

  const currentMonth = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }, []);

  const nextMonth = (ym) => {
    const [y, m] = ym.split('-').map(Number);
    return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
  };

  // Corte dinâmico: acompanha o filtro de período quando ativo
  const effectiveCutoff = useMemo(() => {
    const { mode, selectedMonths, dateTo } = filters.periodo;
    if (mode === 'months' && selectedMonths.length > 0)
      return nextMonth([...selectedMonths].sort().pop());
    if (mode === 'range' && dateTo)
      return nextMonth(dateTo.slice(0, 7));
    return currentMonth;
  }, [filters.periodo, currentMonth]);

  const isVelhoRow = useCallback((row, cutoff) => {
    if (row.situacao === 'recebida') {
      if (!row.dataPagamento) return false;
      const cd = row.vencimentoOriginal || row.vencimento;
      if (!cd) return true;
      const diff = monthsDiffCalc(row.dataPagamento, cd);
      if (isNaN(diff)) return true;
      return diff >= 1;
    }
    return !!(row.competenciaKey && row.competenciaKey < cutoff);
  }, []);

  const availableMonths = useMemo(() => {
    const map = {};
    rows.forEach(r => {
      if (isVelhoRow(r, currentMonth) && r.competenciaKey)
        map[r.competenciaKey] = r.competenciaLabel || r.competenciaKey;
    });
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, label]) => ({ key, label }));
  }, [rows, isVelhoRow, currentMonth]);

  // "Dinheiro velho": recebidas pagas com ≥1 mês de atraso; vencidas antes do corte efetivo
  const velhoRows = useMemo(() => {
    let r = rows.filter(row => isVelhoRow(row, effectiveCutoff));

    if (filters.segmento !== 'Todos')
      r = r.filter(row => row.segmento === filters.segmento);

    if (filters.situacao !== 'Todos')
      r = r.filter(row => row.situacao === filters.situacao);

    const { mode, selectedMonths, dateFrom, dateTo } = filters.periodo;
    if (mode === 'months' && selectedMonths.length > 0)
      r = r.filter(row => selectedMonths.includes(row.competenciaKey));
    else if (mode === 'range') {
      if (dateFrom) r = r.filter(row => row.competenciaKey >= dateFrom.slice(0, 7));
      if (dateTo)   r = r.filter(row => row.competenciaKey <= dateTo.slice(0, 7));
    }

    if (filters.valorMin !== '')
      r = r.filter(row => (row.valor ?? 0) >= parseFloat(filters.valorMin));
    if (filters.valorMax !== '')
      r = r.filter(row => (row.valor ?? 0) <= parseFloat(filters.valorMax));

    return r;
  }, [rows, effectiveCutoff, filters, isVelhoRow]);

  const stats = useMemo(() => {
    const recebidas = velhoRows.filter(r => r.situacao === 'recebida');
    const vencidas  = velhoRows.filter(r => r.situacao === 'vencida');
    const totalRec  = recebidas.reduce((s, r) => s + (r.valor || 0), 0);
    const totalAb   = vencidas.reduce((s,  r) => s + (r.valor || 0), 0);
    const totalBase = totalRec + totalAb;
    const taxaRec   = totalBase > 0 ? (totalRec / totalBase) * 100 : 0;

    const diasArr = recebidas
      .filter(r => r.dataPagamento && r.vencimentoOriginal)
      .map(r => Math.max(0, Math.floor((r.dataPagamento - r.vencimentoOriginal) / 86400000)));
    const mediaDias = diasArr.length > 0
      ? diasArr.reduce((a, b) => a + b, 0) / diasArr.length
      : 0;

    return {
      totalRec, totalAb, totalBase, taxaRec, mediaDias,
      countRec: recebidas.length, countAb: vencidas.length,
    };
  }, [velhoRows]);

  // Gráfico: recuperação por mês de pagamento + acumulado
  const chartData = useMemo(() => {
    const map = {};
    velhoRows
      .filter(r => r.situacao === 'recebida' && r.dataPagamento)
      .forEach(r => {
        const pd    = r.dataPagamento;
        const k     = `${pd.getFullYear()}-${String(pd.getMonth() + 1).padStart(2, '0')}`;
        const label = pd.toLocaleString('pt-BR', { month: 'short', year: '2-digit' });
        if (!map[k]) map[k] = { key: k, label, valor: 0, count: 0 };
        map[k].valor += r.valor || 0;
        map[k].count += 1;
      });
    let acumulado = 0;
    return Object.values(map)
      .sort((a, b) => a.key.localeCompare(b.key))
      .map(d => { acumulado += d.valor; return { ...d, acumulado }; });
  }, [velhoRows]);

  // Tabela: detalhamento por competência
  const tableData = useMemo(() => {
    const map = {};
    velhoRows
      .filter(r => r.situacao === 'vencida' || r.situacao === 'recebida')
      .forEach(r => {
        const k = r.competenciaKey;
        if (!map[k]) map[k] = { key: k, label: r.competenciaLabel || k, rec: 0, ab: 0 };
        if (r.situacao === 'recebida') map[k].rec += r.valor || 0;
        else                           map[k].ab  += r.valor || 0;
      });
    return Object.values(map)
      .sort((a, b) => b.key.localeCompare(a.key))
      .map(d => ({
        ...d,
        total:  d.rec + d.ab,
        pctRec: (d.rec + d.ab) > 0 ? (d.rec / (d.rec + d.ab)) * 100 : 0,
      }));
  }, [velhoRows]);

  const hasActiveFilters =
    filters.segmento !== 'Todos' ||
    filters.situacao !== 'Todos' ||
    filters.periodo.mode !== 'all' ||
    filters.valorMin !== '' ||
    filters.valorMax !== '';

  const kpis = [
    {
      label: 'Total Recuperado',
      value: fmt(stats.totalRec),
      sub: `${stats.countRec} cobranças pagas`,
      color: 'text-green-600',
      ring: 'ring-green-100',
      tooltip: 'Soma da coluna "Valor" de cobranças com Situação = "Recebida" pagas com atraso ≥ 1 mês (diferença em meses entre Data de Pagamento e Vencimento Original ≥ 1). Mesmo critério usado na página Composição para classificar "Dinheiro Velho".',
    },
    {
      label: 'Em Aberto',
      value: fmt(stats.totalAb),
      sub: `${stats.countAb} inadimplentes`,
      color: 'text-red-600',
      ring: 'ring-red-100',
      tooltip: 'Soma das cobranças com situação "vencida" de competências passadas. São os créditos antigos ainda não recuperados — o estoque de dinheiro velho inadimplente.',
    },
    {
      label: 'Taxa de Recuperação',
      value: fPct(stats.taxaRec),
      sub: 'do total de dinheiro velho',
      color: 'text-blue-600',
      ring: 'ring-blue-100',
      tooltip: 'Percentual recuperado em relação ao total de dinheiro velho (recebido + vencido). Fórmula: Recuperado ÷ (Recuperado + Em Aberto) × 100. Meta sugerida: ≥ 80%.',
    },
    {
      label: 'Média p/ Receber',
      value: `${Math.round(stats.mediaDias)} dias`,
      sub: 'após o vencimento original',
      color: 'text-amber-600',
      ring: 'ring-amber-100',
      tooltip: 'Média de dias entre o vencimento original da cobrança e a data efetiva de pagamento. Indica o tempo médio que a equipe leva para recuperar um crédito vencido.',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Filtros */}
      <div className="card flex flex-wrap gap-3 items-center justify-between">
        <p className="text-sm font-semibold text-slate-700">Filtros — Dinheiro Velho</p>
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
          </select>

          <FiltroAvancado
            availableMonths={availableMonths}
            value={filters.periodo}
            onChange={p => setFilters(f => ({ ...f, periodo: p }))}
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
        <div className="flex items-center justify-between w-full">
          <p className="text-xs text-slate-400">
            Recebidas com ≥ 1 mês de atraso · Vencidas de competências anteriores a{' '}
            <span className="font-semibold text-slate-600">{effectiveCutoff}</span>
            {effectiveCutoff !== currentMonth && (
              <span className="text-blue-500 ml-1">(ajustado pelo filtro)</span>
            )}
          </p>
          {hasActiveFilters && (
            <p className="text-xs text-blue-600">
              {velhoRows.length} registros exibidos
            </p>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map(k => (
          <div key={k.label} className={`card ring-1 ${k.ring}`}>
            <div className="flex items-center gap-1 mb-1">
              <p className="text-xs text-slate-500">{k.label}</p>
              <TooltipInfo text={k.tooltip} />
            </div>
            <p className={`text-2xl font-bold ${k.color}`}>{k.value}</p>
            <p className="text-xs text-slate-400 mt-1">{k.sub}</p>
          </div>
        ))}
      </div>

      {/* Gráfico: volume recuperado por mês de pagamento */}
      <div className="card">
        <div className="flex items-center gap-1 mb-1">
          <h2 className="text-sm font-semibold text-slate-700">Volume Recuperado por Mês de Pagamento</h2>
          <TooltipInfo
            text="Agrupa os pagamentos pelo mês em que o dinheiro entrou (data de pagamento). Somente parcelas de competências anteriores ao mês atual (dinheiro velho). A linha azul mostra o total acumulado."
            position="bottom"
          />
        </div>
        <p className="text-xs text-slate-400 mb-4">Parcelas vencidas · agrupadas pela data de recebimento</p>
        {chartData.length === 0 ? (
          <p className="text-sm text-slate-400 py-8 text-center">Nenhum pagamento registrado para dinheiro velho</p>
        ) : (
          <div className="overflow-x-auto">
            <div style={{ minWidth: Math.max(560, chartData.length * 72) }}>
              <ResponsiveContainer width="100%" height={280}>
                <ComposedChart data={chartData} margin={{ top: 8, right: 40, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis
                    yAxisId="left"
                    tickFormatter={v => `${(v / 1000).toFixed(0)}k`}
                    tick={{ fontSize: 11 }}
                    width={52}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tickFormatter={v => `${(v / 1000).toFixed(0)}k`}
                    tick={{ fontSize: 11, fill: '#3b82f6' }}
                    width={52}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend
                    formatter={v => v === 'valor' ? 'Recuperado no mês' : 'Acumulado'}
                    wrapperStyle={{ fontSize: 11 }}
                  />
                  <Bar yAxisId="left" dataKey="valor" name="valor" fill="#22c55e" radius={[4, 4, 0, 0]} maxBarSize={56} />
                  <Line yAxisId="right" dataKey="acumulado" name="acumulado" type="monotone" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3, fill: '#3b82f6' }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* Tabela por competência */}
      <div className="card overflow-auto">
        <div className="flex items-center gap-1 mb-1">
          <h2 className="text-sm font-semibold text-slate-700">Detalhamento por Competência</h2>
          <TooltipInfo
            text="Cada linha representa uma competência (mês de vencimento original). Clique em uma linha para expandir e ver todas as parcelas individuais. 'Recuperado' = cobranças já pagas. 'Em Aberto' = ainda vencidas."
            position="bottom"
          />
        </div>
        <p className="text-xs text-slate-400 mb-4">Clique em uma linha para ver as parcelas</p>
        {tableData.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">Nenhum dado disponível</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100">
                <th className="text-left py-2 pr-4 text-xs font-semibold text-slate-500 uppercase tracking-wide w-6" />
                {['Competência', 'Total', 'Recuperado', 'Em Aberto', '% Recuperado'].map(h => (
                  <th key={h} className="text-left py-2 pr-4 text-xs font-semibold text-slate-500 uppercase tracking-wide last:min-w-[160px]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tableData.map(row => {
                const isOpen = expandedKey === row.key;
                return (
                  <>
                    <tr
                      key={row.key}
                      onClick={() => setExpandedKey(isOpen ? null : row.key)}
                      className={`border-b border-slate-100 cursor-pointer transition-colors ${isOpen ? 'bg-blue-50' : 'hover:bg-slate-50'}`}
                    >
                      <td className="py-2.5 pl-2 pr-2 text-slate-400">
                        {isOpen
                          ? <ChevronDown className="w-3.5 h-3.5 text-blue-500" />
                          : <ChevronRight className="w-3.5 h-3.5" />
                        }
                      </td>
                      <td className="py-2.5 pr-4 font-medium text-slate-700">{row.label}</td>
                      <td className="py-2.5 pr-4 text-slate-600">{fmt(row.total)}</td>
                      <td className="py-2.5 pr-4 text-green-600 font-medium">{fmt(row.rec)}</td>
                      <td className="py-2.5 pr-4 text-red-500">{fmt(row.ab)}</td>
                      <td className="py-2.5 pr-4"><PctBar value={row.pctRec} /></td>
                    </tr>
                    {isOpen && (
                      <tr key={`${row.key}-expand`}>
                        <td colSpan={6} className="p-0">
                          <ParcelasExpand rows={velhoRows} competenciaKey={row.key} />
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50">
                <td className="py-2.5 pl-2" />
                <td className="py-2.5 pr-4 font-bold text-slate-700">Total</td>
                <td className="py-2.5 pr-4 font-bold text-slate-700">{fmt(stats.totalBase)}</td>
                <td className="py-2.5 pr-4 font-bold text-green-600">{fmt(stats.totalRec)}</td>
                <td className="py-2.5 pr-4 font-bold text-red-500">{fmt(stats.totalAb)}</td>
                <td className="py-2.5 pr-4"><PctBar value={stats.taxaRec} /></td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>
    </div>
  );
}

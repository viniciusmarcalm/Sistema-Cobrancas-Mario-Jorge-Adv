import { useMemo, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import FiltroAvancado, { PERIODO_INITIAL } from './FiltroAvancado';
import TooltipInfo from './TooltipInfo';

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
  return (
    <div className="bg-white shadow-lg rounded-xl border border-slate-100 p-3 text-sm min-w-[180px]">
      <p className="font-semibold text-slate-700 mb-1">{label}</p>
      <p className="text-green-600 font-bold">{fmt(payload[0]?.value ?? 0)}</p>
      {payload[0]?.payload?.count != null && (
        <p className="text-xs text-slate-400 mt-0.5">{payload[0].payload.count} cobranças</p>
      )}
    </div>
  );
}

export default function RecuperacaoDinheiroVelho({ rows }) {
  const [filters, setFilters] = useState(FILTER_INITIAL);

  const currentMonth = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }, []);

  const availableMonths = useMemo(() => {
    const map = {};
    rows.forEach(r => {
      if (r.competenciaKey && r.competenciaKey < currentMonth)
        map[r.competenciaKey] = r.competenciaLabel || r.competenciaKey;
    });
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, label]) => ({ key, label }));
  }, [rows, currentMonth]);

  // "Dinheiro velho" = competência anterior ao mês atual
  const velhoRows = useMemo(() => {
    let r = rows.filter(row => row.competenciaKey && row.competenciaKey < currentMonth);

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
  }, [rows, currentMonth, filters]);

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

  // Gráfico: recuperação por mês de pagamento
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
    return Object.values(map).sort((a, b) => a.key.localeCompare(b.key));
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
      tooltip: 'Soma de todas as cobranças com situação "recebida" cujas competências são anteriores ao mês atual. Representa o dinheiro velho efetivamente recuperado pela equipe de cobrança.',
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
            Competências anteriores a <span className="font-semibold text-slate-600">{currentMonth}</span>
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

      {/* Gráfico de recuperação por mês de pagamento */}
      <div className="card">
        <div className="flex items-center gap-1 mb-4">
          <h2 className="text-sm font-semibold text-slate-700">Recuperação por Mês de Pagamento</h2>
          <TooltipInfo
            text="Agrupa os pagamentos recebidos pelo mês em que o dinheiro entrou (data de pagamento), não pela competência original. Mostra o ritmo de recuperação ao longo do tempo."
            position="bottom"
          />
        </div>
        {chartData.length === 0 ? (
          <p className="text-sm text-slate-400 py-8 text-center">Nenhum pagamento registrado para dinheiro velho</p>
        ) : (
          <div className="overflow-x-auto">
            <div style={{ minWidth: Math.max(500, chartData.length * 64) }}>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={chartData} margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis
                    tickFormatter={v => `${(v / 1000).toFixed(0)}k`}
                    tick={{ fontSize: 11 }}
                    width={48}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="valor" name="Recuperado" fill="#22c55e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* Tabela por competência */}
      <div className="card overflow-auto">
        <div className="flex items-center gap-1 mb-4">
          <h2 className="text-sm font-semibold text-slate-700">Detalhamento por Competência</h2>
          <TooltipInfo
            text="Cada linha representa uma competência (mês de vencimento original). 'Recuperado' = cobranças daquela competência já pagas. 'Em Aberto' = ainda vencidas. '% Rec.' = Recuperado ÷ Total da competência."
            position="bottom"
          />
        </div>
        {tableData.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">Nenhum dado disponível</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100">
                {['Competência', 'Total', 'Recuperado', 'Em Aberto', '% Recuperado'].map(h => (
                  <th key={h} className="text-left py-2 pr-4 text-xs font-semibold text-slate-500 uppercase tracking-wide last:min-w-[160px]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tableData.map(row => (
                <tr key={row.key} className="border-b border-slate-50 hover:bg-slate-50">
                  <td className="py-2.5 pr-4 font-medium text-slate-700">{row.label}</td>
                  <td className="py-2.5 pr-4 text-slate-600">{fmt(row.total)}</td>
                  <td className="py-2.5 pr-4 text-green-600 font-medium">{fmt(row.rec)}</td>
                  <td className="py-2.5 pr-4 text-red-500">{fmt(row.ab)}</td>
                  <td className="py-2.5 pr-4"><PctBar value={row.pctRec} /></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50">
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

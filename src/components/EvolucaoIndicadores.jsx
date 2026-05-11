import { useState, useMemo } from 'react';
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, ReferenceLine, LabelList,
} from 'recharts';
import {
  TrendingUp, TrendingDown, Minus, Activity,
  ArrowUpRight, ArrowDownRight, Download,
} from 'lucide-react';
import { fmtBRL, fmtPct } from '../utils/formatters';
import TooltipInfo from './TooltipInfo';
import FiltroAvancado, { PERIODO_INITIAL } from './FiltroAvancado';
import { exportEvolucaoIndicadores } from '../utils/exportXlsx';
import { computeRecebimentoTemporal, computeInadimplenciaTemporal } from '../utils/dataProcessor';

/** Regressão linear simples — retorna a inclinação (slope) da reta */
function calcSlope(values) {
  const n = values.length;
  if (n < 2) return 0;
  const xMean = (n - 1) / 2;
  const yMean = values.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  values.forEach((y, x) => {
    num += (x - xMean) * (y - yMean);
    den += (x - xMean) ** 2;
  });
  return den ? num / den : 0;
}

function ChartTooltip({ active, payload, label }) {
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

export default function EvolucaoIndicadores({ rows = [] }) {
  const [periodoFilter, setPeriodoFilter] = useState(PERIODO_INITIAL);
  const [showLiquido, setShowLiquido]     = useState(false);
  const [segmento, setSegmento]           = useState('Todos');
  const [situacao, setSituacao]           = useState('Todos');

  /* ── Filtra por segmento/situação antes de agregar ── */
  const segFiltRows = useMemo(() => rows.filter(r => {
    if (segmento !== 'Todos' && r.segmento !== segmento) return false;
    if (situacao !== 'Todos' && r.situacao !== situacao) return false;
    return true;
  }), [rows, segmento, situacao]);

  const recebimentoData   = useMemo(() => computeRecebimentoTemporal(segFiltRows),   [segFiltRows]);
  const inadimplenciaData = useMemo(() => computeInadimplenciaTemporal(segFiltRows), [segFiltRows]);

  /* ── Mescla recebimento (por dataPagamento) + inadimplência (por vencOriginal) ── */
  const allMonths = useMemo(() => {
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

  const availableMonths = useMemo(
    () => allMonths.map(d => ({ key: d.key, label: d.name })),
    [allMonths],
  );

  /* ── Aplica filtro de período ── */
  const months = useMemo(() => {
    const { mode, selectedMonths, dateFrom, dateTo } = periodoFilter;
    if (mode === 'months' && selectedMonths.length > 0)
      return allMonths.filter(d => selectedMonths.includes(d.key));
    if (mode === 'range')
      return allMonths.filter(d => {
        if (dateFrom && d.key < dateFrom.slice(0, 7)) return false;
        if (dateTo   && d.key > dateTo.slice(0, 7))   return false;
        return true;
      });
    return allMonths;
  }, [allMonths, periodoFilter]);

  const recKey = showLiquido ? 'valorRecebidoLiquido' : 'valorRecebido';
  const venKey = showLiquido ? 'valorVencidoLiquido'  : 'valorVencido';

  /* ── Big numbers ── */
  const totalRecebido  = months.reduce((s, d) => s + d[recKey], 0);
  const totalVencido   = months.reduce((s, d) => s + d[venKey], 0);
  const totalCountRec  = months.reduce((s, d) => s + d.countRecebido, 0);
  const totalCountVen  = months.reduce((s, d) => s + d.countVencido,  0);
  const melhorMes      = [...months].sort((a, b) => b[recKey] - a[recKey])[0] ?? null;
  const piorMes        = [...months].sort((a, b) => b[venKey] - a[venKey])[0] ?? null;

  /* ── Análise de tendência (regressão linear) ── */
  const pctSeries = months.filter(d => d.pctInadRaw !== null).map(d => d.pctInadRaw);
  const recSeries = months.map(d => d[recKey]);
  const slopeInad = calcSlope(pctSeries);
  const slopeRec  = calcSlope(recSeries);

  const firstPct = pctSeries[0]                    ?? null;
  const lastPct  = pctSeries[pctSeries.length - 1] ?? null;
  const deltaTotalPct = firstPct !== null && lastPct !== null ? lastPct - firstPct : null;

  const bestMonth = [...months].sort((a, b) => {
    const pa = a.pctInadRaw ?? 999;
    const pb = b.pctInadRaw ?? 999;
    return pa - pb;
  })[0] ?? null;

  /* ── Dados do gráfico: inclui delta MoM e aliases para o gráfico ── */
  const chartData = useMemo(() => months.map((d, i) => {
    const prev     = months[i - 1];
    const prevPct  = prev?.pctInadRaw ?? null;
    const deltaPct = d.pctInadRaw !== null && prevPct !== null ? d.pctInadRaw - prevPct : null;
    return {
      ...d,
      valorRec: d[recKey],   // alias para o gráfico (sempre atualizado com toggle)
      valorVen: d[venKey],
      pctInad:  d.pctInadRaw,
      deltaPct,
    };
  }), [months, recKey, venKey]);

  const minWidth = Math.max(500, months.length * 80);

  /* ── Helpers de UI ── */
  const trendLabel = (s, positiveIsGood) => {
    const threshold = 0.5;
    if (Math.abs(s) < threshold) return { text: 'Estável', color: 'text-slate-600', border: 'border-l-slate-300' };
    if ((s > 0) === positiveIsGood)
      return { text: positiveIsGood ? 'Em alta' : 'Piorando', color: 'text-red-700', border: 'border-l-red-500' };
    return { text: positiveIsGood ? 'Em queda' : 'Melhorando', color: positiveIsGood ? 'text-red-700' : 'text-green-700', border: positiveIsGood ? 'border-l-red-400' : 'border-l-green-500' };
  };

  const trendRec  = (() => {
    const thr = 500;
    if (slopeRec >  thr) return { text: 'Em alta',   color: 'text-green-700', border: 'border-l-green-500', icon: TrendingUp   };
    if (slopeRec < -thr) return { text: 'Em queda',  color: 'text-red-700',   border: 'border-l-red-400',   icon: TrendingDown };
    return                      { text: 'Estável',   color: 'text-slate-600', border: 'border-l-slate-300', icon: Minus        };
  })();

  const trendInad = (() => {
    const thr = 0.5;
    if (slopeInad < -thr) return { text: 'Melhorando', color: 'text-green-700', border: 'border-l-green-500', icon: TrendingDown };
    if (slopeInad >  thr) return { text: 'Piorando',   color: 'text-red-700',   border: 'border-l-red-500',   icon: TrendingUp   };
    return                       { text: 'Estável',    color: 'text-slate-600', border: 'border-l-slate-300', icon: Minus        };
  })();

  return (
    <div className="space-y-6">

      {/* ── Controles ── */}
      <div className="card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2">
          <Activity className="w-5 h-5 text-slate-500" />
          <h2 className="text-base font-semibold text-slate-800">Evolução de Indicadores</h2>
          <TooltipInfo text="Analisa se os indicadores de recebimento e inadimplência melhoraram ou pioraram ao longo do tempo, usando regressão linear sobre os meses selecionados." />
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
            onClick={() => exportEvolucaoIndicadores(chartData)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white text-sm rounded-lg hover:bg-emerald-700 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Exportar XLSX
          </button>
        </div>
      </div>

      {/* ── Big numbers ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card border-l-4 border-l-green-500">
          <div className="flex items-center gap-1 mb-2">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Melhor Mês — Recebimento</p>
            <TooltipInfo text="Mês com maior valor recebido (Situação 'Recebida'), agrupado pela Data de Pagamento." />
          </div>
          <p className="text-xl font-bold text-green-700 capitalize">{melhorMes?.name ?? '—'}</p>
          <p className="text-base font-semibold text-green-600 mt-0.5">{fmtBRL(melhorMes?.[recKey] ?? 0)}</p>
          <p className="text-xs text-slate-400 mt-0.5">{melhorMes?.countRecebido ?? 0} cobranças recebidas</p>
        </div>

        <div className="card border-l-4 border-l-red-500">
          <div className="flex items-center gap-1 mb-2">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Pior Mês — Inadimplência</p>
            <TooltipInfo text="Mês com maior valor vencido (Situação 'Vencida'), agrupado pelo Vencimento Original." />
          </div>
          <p className="text-xl font-bold text-red-700 capitalize">{piorMes?.name ?? '—'}</p>
          <p className="text-base font-semibold text-red-600 mt-0.5">{fmtBRL(piorMes?.[venKey] ?? 0)}</p>
          <p className="text-xs text-slate-400 mt-0.5">{piorMes?.countVencido ?? 0} cobranças vencidas</p>
        </div>

        <div className="card border-l-4 border-l-blue-500">
          <div className="flex items-center gap-1 mb-2">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Total Recebido (Período)</p>
            <TooltipInfo text="Soma do Valor de todos os registros 'Recebida' com Data de Pagamento no período selecionado." />
          </div>
          <p className="text-xl font-bold text-blue-700">{fmtBRL(totalRecebido)}</p>
          <p className="text-xs text-slate-400 mt-0.5">{totalCountRec} cobranças</p>
        </div>

        <div className="card border-l-4 border-l-orange-500">
          <div className="flex items-center gap-1 mb-2">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Total Vencido (Período)</p>
            <TooltipInfo text="Soma do Valor de todos os registros 'Vencida' com Vencimento Original no período selecionado." />
          </div>
          <p className="text-xl font-bold text-orange-700">{fmtBRL(totalVencido)}</p>
          <p className="text-xs text-slate-400 mt-0.5">{totalCountVen} cobranças</p>
        </div>
      </div>

      {/* ── Cards de tendência ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">

        {/* Tendência recebimento */}
        <div className={`card border-l-4 ${trendRec.border}`}>
          <div className="flex items-center gap-1 mb-2">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Tendência — Recebimento</p>
            <TooltipInfo text="Imagine uma escada rolante: mesmo que alguns degraus subam mais e outros menos, a inclinação geral diz o ritmo. Aqui fazemos o mesmo com os recebimentos mensais — traçamos a reta que melhor se ajusta a todos os meses juntos e medimos sua inclinação. O valor R$/mês diz: 'a cada mês, o recebimento sobe ou cai em média esse tanto'. Método: regressão linear simples sobre os valores mensais no período selecionado." />
          </div>
          <div className="flex items-center gap-2">
            <trendRec.icon className={`w-6 h-6 ${trendRec.color}`} />
            <span className={`text-lg font-bold ${trendRec.color}`}>{trendRec.text}</span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {Math.abs(slopeRec) >= 1
              ? `${slopeRec > 0 ? '+' : ''}${fmtBRL(slopeRec)}/mês (tendência)`
              : 'Sem tendência clara'}
          </p>
        </div>

        {/* Tendência inadimplência */}
        <div className={`card border-l-4 ${trendInad.border}`}>
          <div className="flex items-center gap-1 mb-2">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Tendência — Inadimplência</p>
            <TooltipInfo text="Mesma lógica da escada rolante aplicada à taxa de inadimplência (% de cobranças vencidas). O valor p.p./mês diz: 'a cada mês, a inadimplência sobe ou cai em média esse tanto em pontos percentuais'. Negativo = situação melhorando; positivo = piorando. Método: regressão linear sobre o % mensal (Vencidos ÷ (Vencidos + Recebidos) × 100) no período selecionado." />
          </div>
          <div className="flex items-center gap-2">
            <trendInad.icon className={`w-6 h-6 ${trendInad.color}`} />
            <span className={`text-lg font-bold ${trendInad.color}`}>{trendInad.text}</span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {Math.abs(slopeInad) >= 0.1
              ? `${slopeInad > 0 ? '+' : ''}${slopeInad.toFixed(2)} p.p./mês`
              : 'Sem tendência clara'}
          </p>
        </div>

        {/* Variação total do período */}
        <div className={`card border-l-4 ${
          deltaTotalPct === null ? 'border-l-slate-300' :
          deltaTotalPct < -1    ? 'border-l-green-500'  :
          deltaTotalPct > 1     ? 'border-l-red-500'    : 'border-l-slate-300'
        }`}>
          <div className="flex items-center gap-1 mb-2">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Variação do Período</p>
            <TooltipInfo text="Compara o ponto de chegada com o ponto de partida: subtrai a % de inadimplência do primeiro mês da do último mês do período. É como perguntar 'saímos melhor ou pior do que entramos?' — sem olhar para o caminho do meio. Negativo = inadimplência caiu (melhora); positivo = subiu (piora). Para entender o caminho, veja a Tendência." />
          </div>
          {deltaTotalPct !== null ? (
            <>
              <div className="flex items-center gap-2">
                {deltaTotalPct < -1
                  ? <ArrowDownRight className="w-6 h-6 text-green-500" />
                  : deltaTotalPct > 1
                    ? <ArrowUpRight className="w-6 h-6 text-red-500" />
                    : <Minus className="w-6 h-6 text-slate-400" />
                }
                <span className={`text-lg font-bold ${
                  deltaTotalPct < -1 ? 'text-green-700' :
                  deltaTotalPct >  1 ? 'text-red-700'   : 'text-slate-600'
                }`}>
                  {deltaTotalPct > 0 ? '+' : ''}{deltaTotalPct.toFixed(1)} p.p.
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {fmtPct(firstPct)} → {fmtPct(lastPct)} no período
              </p>
            </>
          ) : (
            <p className="text-sm text-slate-400">Dados insuficientes</p>
          )}
        </div>

        {/* Melhor mês */}
        <div className="card border-l-4 border-l-blue-500">
          <div className="flex items-center gap-1 mb-2">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Melhor Mês do Período</p>
            <TooltipInfo text="Mês com a menor % de inadimplência dentro do período selecionado. Calculado como Vencidos ÷ (Vencidos + Recebidos) × 100, onde ambos são agrupados pelo Vencimento Original, garantindo que dinheiro 'velho' pago em meses posteriores não distorça o número." />
          </div>
          {bestMonth ? (
            <>
              <p className="text-lg font-bold text-blue-700 capitalize">{bestMonth.name}</p>
              <p className="text-xs text-slate-400 mt-1">
                {bestMonth.pctInadRaw !== null
                  ? `${fmtPct(bestMonth.pctInadRaw)} inadimplência`
                  : 'Sem dados de inadimplência'}
              </p>
              <p className="text-xs text-slate-400">
                {fmtBRL(bestMonth[recKey])} recebido
              </p>
            </>
          ) : (
            <p className="text-sm text-slate-400">—</p>
          )}
        </div>
      </div>

      {/* ── Gráfico combinado ── */}
      <div className="card">
        <div className="flex items-center gap-2 mb-1">
          <h2 className="text-base font-semibold text-slate-800">
            Recebimento &amp; Inadimplência — Evolução Mensal
          </h2>
          <TooltipInfo text="Barras: valores absolutos de recebimento (verde) e inadimplência (vermelho). Linha laranja: % de inadimplência no eixo direito. Linha pontilhada vermelha: referência em 20%." />
        </div>
        <p className="text-xs text-slate-400 mb-4">
          Recebido → Data de Pagamento &nbsp;·&nbsp; Vencidos → Vencimento Original
          &nbsp;·&nbsp; {showLiquido ? 'Valor Líquido' : 'Valor Bruto'}
        </p>

        {chartData.length === 0 ? (
          <p className="text-sm text-slate-400 py-8 text-center">Nenhum dado no período.</p>
        ) : (
          <div className="overflow-x-auto pb-1">
            <div style={{ minWidth }}>
              <ResponsiveContainer width="100%" height={360}>
                <ComposedChart data={chartData} barGap={2} barCategoryGap="28%">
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
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <ReferenceLine
                    yAxisId="pct"
                    y={20}
                    stroke="#dc2626"
                    strokeDasharray="4 4"
                    strokeWidth={1.5}
                    label={{ value: 'Ref. 20%', fontSize: 10, fill: '#dc2626', position: 'insideTopRight' }}
                  />
                  <Bar
                    yAxisId="valor"
                    dataKey="valorRec"
                    name="Recebido"
                    fill="#16a34a"
                    radius={[3, 3, 0, 0]}
                  >
                    <LabelList
                      dataKey="valorRec"
                      position="top"
                      formatter={v => v > 0 ? `${(v / 1000).toFixed(0)}k` : ''}
                      style={{ fontSize: 9, fill: '#16a34a', fontWeight: 700 }}
                    />
                  </Bar>
                  <Bar
                    yAxisId="valor"
                    dataKey="valorVen"
                    name="Vencido"
                    fill="#dc2626"
                    radius={[3, 3, 0, 0]}
                  >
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

      {/* ── Tabela de evolução mês a mês ── */}
      <div className="card">
        <div className="flex items-center gap-2 mb-4">
          <h2 className="text-base font-semibold text-slate-800">Evolução Mês a Mês</h2>
          <TooltipInfo text="Δ = variação da % de inadimplência em pontos percentuais em relação ao mês anterior. Verde = melhora (inad. caiu), vermelho = piora (inad. subiu)." />
        </div>

        {chartData.length === 0 ? (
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
                {chartData.map(d => {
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

                {/* Linha de totais */}
                {chartData.length > 0 && (() => {
                  const totRec = chartData.reduce((s, d) => s + d.valorRec, 0);
                  const totVen = chartData.reduce((s, d) => s + d.valorVen, 0);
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
                      <td />
                      <td />
                    </tr>
                  );
                })()}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}

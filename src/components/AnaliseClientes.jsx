import {
  ResponsiveContainer, Cell, ReferenceLine,
  ComposedChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Line,
} from 'recharts';
import { Users2 } from 'lucide-react';
import TooltipInfo from './TooltipInfo';
import { fmtBRL, fmtPct } from '../utils/formatters';

const COLORS = ['#2563eb', '#16a34a', '#dc2626', '#d97706', '#7c3aed', '#0891b2'];

const ParetoTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  return (
    <div className="bg-white shadow-lg rounded-xl border border-slate-100 p-3 text-sm">
      <p className="font-semibold text-slate-700 truncate max-w-[200px]">{d?.nome}</p>
      <p className="text-red-600 font-bold">{fmtBRL(d?.valorAberto)}</p>
      <p className="text-slate-500">% acumulado: {d?.pctAcumulado?.toFixed(1)}%</p>
    </div>
  );
};

export default function AnaliseClientes({ paretoData, segmentData }) {
  const top20 = paretoData.slice(0, 20);
  const pareto80idx = top20.findIndex(d => d.pctAcumulado >= 80);

  const totalVencido   = segmentData.reduce((s, d) => s + d.valorAberto,   0);
  const totalRecebido  = segmentData.reduce((s, d) => s + (d.valorRecebido ?? 0), 0);

  return (
    <div className="space-y-6">

      {/* Card agregado total */}
      <div className="card border-l-4 border-l-slate-400">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-4">Total Geral — Todos os Segmentos</p>
        <div className="grid grid-cols-2 gap-6">
          <div>
            <p className="text-[10px] font-semibold text-green-600 uppercase tracking-wide mb-0.5">Total Recebido</p>
            <p className="text-2xl font-bold text-green-700">{fmtBRL(totalRecebido)}</p>
          </div>
          <div>
            <p className="text-[10px] font-semibold text-red-500 uppercase tracking-wide mb-0.5">Total Vencido</p>
            <p className="text-2xl font-bold text-red-700">{fmtBRL(totalVencido)}</p>
          </div>
        </div>
      </div>

      {/* Segmento cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {segmentData.map((s, i) => {
          const color = COLORS[i % COLORS.length];
          const pctVen = totalVencido  > 0 ? (s.valorAberto         / totalVencido)  * 100 : 0;
          const pctRec = totalRecebido > 0 ? ((s.valorRecebido ?? 0) / totalRecebido) * 100 : 0;
          return (
            <div key={s.segmento} className="card">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{s.segmento}</p>
                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
              </div>

              {/* Total Recebido primeiro */}
              <div className="mb-2">
                <div className="flex items-center justify-between mb-0.5">
                  <p className="text-[10px] font-semibold text-green-600 uppercase tracking-wide">Total Recebido</p>
                  <span className="text-[10px] font-semibold text-green-600">{fmtPct(pctRec)} do total</span>
                </div>
                <p className="text-xl font-bold text-green-700">{fmtBRL(s.valorRecebido ?? 0)}</p>
              </div>

              {/* Total Vencido depois */}
              <div className="mb-3">
                <div className="flex items-center justify-between mb-0.5">
                  <p className="text-[10px] font-semibold text-red-500 uppercase tracking-wide">Total Vencido</p>
                  <span className="text-[10px] font-semibold text-red-500">{fmtPct(pctVen)} do total</span>
                </div>
                <p className="text-lg font-bold text-red-700">{fmtBRL(s.valorAberto)}</p>
              </div>

              <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${pctRec}%`, backgroundColor: color }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Pareto chart */}
      <div className="card">
        <div className="flex items-center gap-2 mb-1">
          <Users2 className="w-5 h-5 text-slate-500" />
          <h2 className="text-base font-semibold text-slate-800">Curva de Pareto — Maiores Devedores (Top 20)</h2>
          <TooltipInfo text="Como ler este gráfico: As barras azuis mostram o valor vencido de cada cliente, do maior para o menor. A linha vermelha é o '% acumulado' — ela representa quanto do total vencido já foi somado até aquele cliente. Ex.: se os 3 primeiros clientes têm % acumulado de 60%, significa que juntos eles devem 60% de tudo que está vencido. A linha laranja tracejada marca os 80% — todos os clientes até essa linha são os que, juntos, respondem por 80% da sua inadimplência total (princípio de Pareto)." />
        </div>
        <div className="flex flex-wrap gap-4 mb-5 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-sm bg-blue-600 shrink-0" />
            <span><strong>Barras azuis:</strong> valor vencido do cliente (coluna 'Valor', Situação = Vencida)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-6 h-0.5 bg-red-500 shrink-0" />
            <span><strong>Linha vermelha (% acumulado):</strong> soma progressiva — o quanto os clientes anteriores + este representam do total vencido</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-6 h-0.5 bg-orange-400 border-dashed shrink-0 border-t-2 border-orange-400" />
            <span><strong>Linha laranja (80%):</strong> todos os clientes à esquerda desta linha respondem por 80% do total vencido</span>
          </div>
        </div>

        {top20.length === 0 ? (
          <div className="flex items-center justify-center h-48 text-slate-400 text-sm">Sem dados</div>
        ) : (
          <div className="overflow-x-auto">
          <div style={{ minWidth: Math.max(600, top20.length * 48) }}>
          <ResponsiveContainer width="100%" height={340}>
            <ComposedChart data={top20} margin={{ top: 5, right: 30, left: 0, bottom: 60 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis
                dataKey="nome"
                tick={{ fontSize: 10, fill: '#94a3b8' }}
                angle={-35}
                textAnchor="end"
                height={70}
                interval={0}
              />
              <YAxis
                yAxisId="left"
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickFormatter={(v) => `${v.toFixed(0)}%`}
                domain={[0, 100]}
              />
              <Tooltip content={<ParetoTooltip />} />
              <Bar yAxisId="left" dataKey="valorAberto" name="Vencidos" radius={[4, 4, 0, 0]}>
                {top20.map((entry, index) => (
                  <Cell
                    key={index}
                    fill={entry.pctAcumulado <= 80 ? '#2563eb' : '#93c5fd'}
                  />
                ))}
              </Bar>
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="pctAcumulado"
                stroke="#dc2626"
                strokeWidth={2}
                dot={{ fill: '#dc2626', r: 3 }}
                name="% acumulado"
              />
              <ReferenceLine
                yAxisId="right"
                y={80}
                stroke="#f97316"
                strokeDasharray="6 3"
                label={{ value: '80%', position: 'right', fontSize: 11, fill: '#f97316' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
          </div>
          </div>
        )}

        {pareto80idx >= 0 && (
          <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-xl text-sm text-blue-800">
            <strong>{pareto80idx + 1} cliente{pareto80idx > 0 ? 's' : ''}</strong> concentram 80% do total de vencidos —
            {' '}{fmtBRL(top20.slice(0, pareto80idx + 1).reduce((s, d) => s + d.valorAberto, 0))} de {fmtBRL(paretoData.reduce((s, d) => s + d.valorAberto, 0))}
          </div>
        )}
      </div>

    </div>
  );
}

import { useState, useMemo } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts';
import { CalendarDays, ChevronUp, ChevronDown, Download } from 'lucide-react';
import TooltipInfo from './TooltipInfo';
import FiltroAvancado, { PERIODO_INITIAL } from './FiltroAvancado';
import { fmtBRL, fmtPct } from '../utils/formatters';
import { exportAnaliseTemporal } from '../utils/exportXlsx';


function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white shadow-lg rounded-xl border border-slate-100 p-3 text-sm min-w-[230px]">
      <p className="font-semibold text-slate-700 mb-2 capitalize">{label}</p>
      {payload.map(p => (
        <div key={p.dataKey} className="flex items-center justify-between gap-4 mt-1">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
            {p.name}
          </span>
          <span className="font-bold text-slate-800">{fmtBRL(p.value)}</span>
        </div>
      ))}
      {payload.length === 2 && (() => {
        const rec = payload.find(p => p.color === '#16a34a')?.value ?? 0;
        const ven = payload.find(p => p.color === '#dc2626')?.value ?? 0;
        const base = rec + ven;
        if (base === 0) return null;
        const pct = (ven / base) * 100;
        return (
          <div className="mt-2 pt-2 border-t border-slate-100 flex justify-between text-xs">
            <span className="text-slate-500">% Inadimplência</span>
            <span className={`font-bold ${pct > 50 ? 'text-red-600' : pct > 20 ? 'text-amber-600' : 'text-green-600'}`}>
              {fmtPct(pct)}
            </span>
          </div>
        );
      })()}
    </div>
  );
}

export default function AnaliseTemporal({ recebimentoData, inadimplenciaData }) {
  const [showLiquido,   setShowLiquido]   = useState(false);
  const [sortField,     setSortField]     = useState('key');
  const [sortAsc,       setSortAsc]       = useState(true);
  const [periodoFilter, setPeriodoFilter] = useState(PERIODO_INITIAL);

  const handleSort = (field) => {
    if (sortField === field) setSortAsc(v => !v);
    else { setSortField(field); setSortAsc(false); }
  };

  // Chaves conforme toggle bruto/líquido
  const recKey  = showLiquido ? 'valorRecebidoLiquido' : 'valorRecebido';
  const venKey  = showLiquido ? 'valorVencidoLiquido'  : 'valorVencido';
  const suffix  = showLiquido ? ' (Líq.)' : '';

  // Mescla os dois datasets por mês — recebimento por dataPagamento,
  // inadimplência por vencimentoOriginal
  const mergedMonths = useMemo(() => {
    const map = {};
    recebimentoData.forEach(d => {
      if (!map[d.key]) map[d.key] = {
        key: d.key, name: d.label,
        valorRecebido: 0, valorRecebidoLiquido: 0, countRecebido: 0,
        valorVencido: 0,  valorVencidoLiquido: 0,  countVencido: 0,
      };
      map[d.key].valorRecebido        += d.valor;
      map[d.key].valorRecebidoLiquido += d.valorLiquido ?? d.valor;
      map[d.key].countRecebido        += d.count;
    });
    inadimplenciaData.forEach(d => {
      if (!map[d.key]) map[d.key] = {
        key: d.key, name: d.label,
        valorRecebido: 0, valorRecebidoLiquido: 0, countRecebido: 0,
        valorVencido: 0,  valorVencidoLiquido: 0,  countVencido: 0,
      };
      map[d.key].valorVencido        += d.valor;
      map[d.key].valorVencidoLiquido += d.valorLiquido ?? d.valor;
      map[d.key].countVencido        += d.count;
    });
    return Object.values(map).sort((a, b) => a.key.localeCompare(b.key));
  }, [recebimentoData, inadimplenciaData]);

  const availableMonths = useMemo(
    () => mergedMonths.map(d => ({ key: d.key, label: d.name })),
    [mergedMonths],
  );

  /* ── Filtro local de período (adicional ao filtro global do cabeçalho) ── */
  const displayMonths = useMemo(() => {
    const { mode, selectedMonths, dateFrom, dateTo } = periodoFilter;
    if (mode === 'months' && selectedMonths.length > 0)
      return mergedMonths.filter(d => selectedMonths.includes(d.key));
    if (mode === 'range')
      return mergedMonths.filter(d => {
        if (dateFrom && d.key < dateFrom.slice(0, 7)) return false;
        if (dateTo   && d.key > dateTo.slice(0, 7))   return false;
        return true;
      });
    return mergedMonths;
  }, [mergedMonths, periodoFilter]);

  // Big numbers — derivados do dataset filtrado
  const totalRecebido  = displayMonths.reduce((s, d) => s + d[recKey], 0);
  const totalVencido   = displayMonths.reduce((s, d) => s + d[venKey], 0);
  const totalCountRec  = displayMonths.reduce((s, d) => s + d.countRecebido, 0);
  const totalCountVen  = displayMonths.reduce((s, d) => s + d.countVencido, 0);
  const melhorMes      = [...displayMonths].sort((a, b) => b[recKey] - a[recKey])[0];
  const piorMes        = [...displayMonths].sort((a, b) => b[venKey] - a[venKey])[0];

  // Dados ordenados da tabela (sem alterar o gráfico)
  const sortedMonths = useMemo(() => {
    return [...displayMonths].sort((a, b) => {
      let va, vb;
      if (sortField === 'pct') {
        const ba = a.valorRecebido + a.valorVencido;
        const bb = b.valorRecebido + b.valorVencido;
        va = ba > 0 ? a.valorVencido / ba : 0;
        vb = bb > 0 ? b.valorVencido / bb : 0;
      } else {
        va = a[sortField] ?? 0;
        vb = b[sortField] ?? 0;
      }
      if (typeof va === 'string') return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      return sortAsc ? va - vb : vb - va;
    });
  }, [displayMonths, sortField, sortAsc]);

  const minWidth = Math.max(600, displayMonths.length * 80);

  return (
    <div className="space-y-6">
      {/* Barra de filtros */}
      <div className="card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2">
          <CalendarDays className="w-5 h-5 text-slate-500" />
          <h2 className="text-base font-semibold text-slate-800">Análise Temporal</h2>
          <TooltipInfo text="Recebimento agrupado por Data de Pagamento. Inadimplência agrupada por Vencimento Original. O filtro de período aplica o critério correto para cada série." />
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
            onClick={() => exportAnaliseTemporal(sortedMonths)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white text-sm rounded-lg hover:bg-emerald-700 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Exportar XLSX
          </button>
        </div>
      </div>

      {/* Big numbers */}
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

      {/* Gráfico combinado */}
      <div>
        <div className="card">
          <div className="flex items-center gap-2 mb-1">
            <h2 className="text-base font-semibold text-slate-800">Recebimento vs. Inadimplência por Mês</h2>
            <TooltipInfo text="Verde: Recebido agrupado por Data de Pagamento. Vermelho: Vencidos agrupados por Vencimento Original. O tooltip de cada mês também mostra a % de inadimplência." />
          </div>
          <p className="text-xs text-slate-400 mb-4">
            Recebido → Data de Pagamento &nbsp;·&nbsp; Vencidos → Vencimento Original
            &nbsp;·&nbsp; {showLiquido ? 'Valor Líquido' : 'Valor Bruto'}
          </p>

          {displayMonths.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">Nenhum dado no período.</p>
          ) : (
            <div className="overflow-x-auto pb-1">
              <div style={{ minWidth }}>
                <ResponsiveContainer width="100%" height={320}>
                  <BarChart data={displayMonths} barGap={2} barCategoryGap="28%">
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
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`}
                      width={65}
                    />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey={recKey} name={`Recebido${suffix}`} fill="#16a34a" radius={[3, 3, 0, 0]} />
                    <Bar dataKey={venKey} name={`Vencido${suffix}`}  fill="#dc2626" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>

      </div>

      {/* Tabela mensal */}
      <div className="card">
        <div className="flex items-center gap-2 mb-1">
          <h2 className="text-base font-semibold text-slate-800">Detalhe Mensal</h2>
          <TooltipInfo text="Recebido: agrupado por Data de Pagamento (mesma fonte das barras verdes). Vencidos: agrupado por Vencimento Original (mesma fonte das barras vermelhas). % Inad. = Vencido ÷ (Vencido + Recebido)." />
        </div>
        <p className="text-xs text-slate-400 mb-4">
          Recebido → Data de Pagamento &nbsp;·&nbsp; Vencidos → Vencimento Original
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100">
                {[
                  { field: 'key',                   label: 'Mês',        align: 'left',  color: 'text-slate-500', title: 'Competência (mês/ano).' },
                  { field: 'countRecebido',          label: 'Cobr. Rec.', align: 'right', color: 'text-green-600', title: "Quantidade de cobranças com Situação 'Recebida' com Data de Pagamento neste mês." },
                  { field: 'valorRecebido',          label: 'Recebido',   align: 'right', color: 'text-green-600', title: "Soma da coluna 'Valor' de cobranças 'Recebida' com Data de Pagamento neste mês." },
                  { field: 'valorRecebidoLiquido',   label: 'Rec. Líq.',  align: 'right', color: 'text-green-500', title: "Soma da coluna 'Valor Líquido' de cobranças 'Recebida' com Data de Pagamento neste mês." },
                  { field: 'countVencido',           label: 'Cobr. Venc.',align: 'right', color: 'text-red-600',   title: "Quantidade de cobranças com Situação 'Vencida' com Vencimento Original neste mês." },
                  { field: 'valorVencido',           label: 'Vencidos',   align: 'right', color: 'text-red-600',   title: "Soma da coluna 'Valor' de cobranças 'Vencida' com Vencimento Original neste mês." },
                  { field: 'valorVencidoLiquido',    label: 'Venc. Líq.', align: 'right', color: 'text-red-500',   title: "Soma da coluna 'Valor Líquido' de cobranças 'Vencida' com Vencimento Original neste mês." },
                  { field: 'pct',                    label: '% Inad.',    align: 'right', color: 'text-slate-500', title: 'Vencido ÷ (Vencido + Recebido) × 100 para este mês.' },
                ].map(col => (
                  <th
                    key={col.field}
                    onClick={() => handleSort(col.field)}
                    title={col.title}
                    className={`py-2 text-xs font-semibold uppercase tracking-wide cursor-pointer select-none hover:opacity-80 ${col.color} text-${col.align}`}
                  >
                    <span className={`inline-flex items-center gap-1 ${col.align === 'right' ? 'justify-end' : ''}`}>
                      {col.label}
                      {sortField === col.field
                        ? (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)
                        : <ChevronDown className="w-3 h-3 opacity-20" />}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sortedMonths.map(d => {
                const base = d.valorRecebido + d.valorVencido;
                const pct  = base > 0 ? (d.valorVencido / base) * 100 : 0;
                return (
                  <tr key={d.key} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                    <td className="py-2.5 font-medium text-slate-700 capitalize">{d.name}</td>
                    <td className="py-2.5 text-right text-slate-400 text-xs">{d.countRecebido || '—'}</td>
                    <td className="py-2.5 text-right text-green-700 font-medium">
                      {d.valorRecebido > 0 ? fmtBRL(d.valorRecebido) : '—'}
                    </td>
                    <td className="py-2.5 text-right text-green-600">
                      {d.valorRecebidoLiquido > 0 ? fmtBRL(d.valorRecebidoLiquido) : '—'}
                    </td>
                    <td className="py-2.5 text-right text-slate-400 text-xs">{d.countVencido || '—'}</td>
                    <td className="py-2.5 text-right text-red-700 font-semibold">
                      {d.valorVencido > 0 ? fmtBRL(d.valorVencido) : '—'}
                    </td>
                    <td className="py-2.5 text-right text-red-600">
                      {d.valorVencidoLiquido > 0 ? fmtBRL(d.valorVencidoLiquido) : '—'}
                    </td>
                    <td className="py-2.5 text-right">
                      {base > 0 ? (
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                          pct > 50 ? 'bg-red-100 text-red-700' :
                          pct > 20 ? 'bg-yellow-100 text-yellow-700' :
                                     'bg-green-100 text-green-700'
                        }`}>{fmtPct(pct)}</span>
                      ) : (
                        <span className="text-xs text-slate-300">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}

              {/* Linha de totais */}
              {displayMonths.length > 0 && (() => {
                const totRec  = displayMonths.reduce((s, d) => s + d.valorRecebido, 0);
                const totRecL = displayMonths.reduce((s, d) => s + d.valorRecebidoLiquido, 0);
                const totVen  = displayMonths.reduce((s, d) => s + d.valorVencido, 0);
                const totVenL = displayMonths.reduce((s, d) => s + d.valorVencidoLiquido, 0);
                const totCntR = displayMonths.reduce((s, d) => s + d.countRecebido, 0);
                const totCntV = displayMonths.reduce((s, d) => s + d.countVencido, 0);
                const totBase = totRec + totVen;
                const totPct  = totBase > 0 ? (totVen / totBase) * 100 : 0;
                return (
                  <tr className="bg-slate-50 font-bold border-t-2 border-slate-200">
                    <td className="py-2.5 text-slate-800">Total</td>
                    <td className="py-2.5 text-right text-slate-600 text-xs">{totCntR}</td>
                    <td className="py-2.5 text-right text-green-700">{fmtBRL(totRec)}</td>
                    <td className="py-2.5 text-right text-green-600">{fmtBRL(totRecL)}</td>
                    <td className="py-2.5 text-right text-slate-600 text-xs">{totCntV}</td>
                    <td className="py-2.5 text-right text-red-700">{fmtBRL(totVen)}</td>
                    <td className="py-2.5 text-right text-red-600">{fmtBRL(totVenL)}</td>
                    <td className="py-2.5 text-right">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                        totPct > 20 ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
                      }`}>{fmtPct(totPct)}</span>
                    </td>
                  </tr>
                );
              })()}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

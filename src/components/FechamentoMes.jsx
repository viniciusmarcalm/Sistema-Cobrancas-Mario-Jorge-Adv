import { useState, useMemo, useRef } from 'react';
import { Printer, CalendarCheck, TrendingDown, CheckCircle2, AlertTriangle, DollarSign, GitCompare, Layers, FileText, Download } from 'lucide-react';
import { fmtBRL, fmtPct } from '../utils/formatters';
import TooltipInfo from './TooltipInfo';
import FiltroAvancado, { PERIODO_INITIAL } from './FiltroAvancado';
import { monthsDiffCalc } from '../utils/dataProcessor';
import { exportFechamento } from '../utils/exportXlsx';

function calcComposicao(pagos) {
  let novo = 0, m1 = 0, m2 = 0, m3p = 0, cNovo = 0, cVelho = 0;
  pagos.forEach(r => {
    const cd = r.vencimentoOriginal || r.vencimento;
    if (!cd || !r.dataPagamento) { m3p += r.valor; cVelho++; return; }
    const diff = monthsDiffCalc(r.dataPagamento, cd);
    if (diff <= 0)      { novo  += r.valor; cNovo++;  }
    else if (diff === 1){ m1   += r.valor; cVelho++; }
    else if (diff === 2){ m2   += r.valor; cVelho++; }
    else                { m3p  += r.valor; cVelho++; }
  });
  const total = novo + m1 + m2 + m3p;
  return {
    novo, m1, m2, m3p, total,
    pctNovo:  total > 0 ? (novo / total) * 100 : 0,
    pctVelho: total > 0 ? ((m1 + m2 + m3p) / total) * 100 : 0,
    countNovo: cNovo, countVelho: cVelho,
  };
}

function filterRowsByPeriodo(rows, periodo, segmento) {
  let filtered = rows;
  if (segmento !== 'Todos') filtered = filtered.filter(r => r.segmento === segmento);
  if (periodo.mode === 'months' && periodo.selectedMonths.length > 0) {
    filtered = filtered.filter(r => {
      if (r.situacao === 'recebida') {
        if (!r.dataPagamento) return false;
        const pd = r.dataPagamento;
        const k = `${pd.getFullYear()}-${String(pd.getMonth() + 1).padStart(2, '0')}`;
        return periodo.selectedMonths.includes(k);
      }
      return periodo.selectedMonths.includes(r.competenciaKey);
    });
  } else if (periodo.mode === 'range') {
    filtered = filtered.filter(r => {
      const ref = r.situacao === 'recebida' && r.dataPagamento
        ? r.dataPagamento : (r.vencimentoOriginal || r.vencimento);
      if (!ref) return false;
      if (periodo.dateFrom && ref < new Date(periodo.dateFrom + 'T00:00:00')) return false;
      if (periodo.dateTo   && ref > new Date(periodo.dateTo   + 'T23:59:59')) return false;
      return true;
    });
  }
  return filtered;
}

function computeStats(filteredRows) {
  const vencidos  = filteredRows.filter(r => r.situacao === 'vencida');
  const recebidos = filteredRows.filter(r => r.situacao === 'recebida');
  const pendentes = filteredRows.filter(r => r.situacao === 'pendente');
  const totalVencido = vencidos.reduce((s, r) => s + r.valor, 0);
  const totalPago    = recebidos.reduce((s, r) => s + r.valor, 0);
  const composicao   = calcComposicao(recebidos);
  const clientMap = {};
  vencidos.forEach(r => {
    const key = r.nome || r.documento || 'Desconhecido';
    if (!clientMap[key]) clientMap[key] = {
      nome: key, documento: r.documento || '—', segmento: r.segmento,
      celular: r.celular || '—', valorVencido: 0, diasMaxAtraso: 0, count: 0,
    };
    clientMap[key].valorVencido  += r.valor;
    clientMap[key].diasMaxAtraso  = Math.max(clientMap[key].diasMaxAtraso, r.diasAtraso || 0);
    clientMap[key].count++;
  });
  return {
    totalVencido, totalPago,
    totalPendente:       pendentes.reduce((s, r) => s + r.valor, 0),
    countVencidos:       vencidos.length,
    countPagos:          recebidos.length,
    countPendentes:      pendentes.length,
    countTotal:          filteredRows.length,
    totalClientes:       new Set([...vencidos, ...recebidos].map(r => r.nome || '?')).size,
    totalClientesVencidos: new Set(vencidos.map(r => r.nome || '?')).size,
    pctInadimplencia:    (totalVencido + totalPago) > 0 ? (totalVencido / (totalVencido + totalPago)) * 100 : 0,
    pctRecebimento:      (totalVencido + totalPago) > 0 ? (totalPago   / (totalVencido + totalPago)) * 100 : 0,
    topDevedores:        Object.values(clientMap).sort((a, b) => b.valorVencido - a.valorVencido).slice(0, 10),
    composicao,
  };
}

function getPeriodoLabel(periodo, availableMonths) {
  if (periodo.mode === 'months' && periodo.selectedMonths.length > 0) {
    const labels = periodo.selectedMonths
      .slice()
      .sort()
      .map(k => availableMonths.find(m => m.key === k)?.label ?? k);
    if (labels.length === 1) return labels[0];
    if (labels.length <= 4) return labels.join(' · ');
    return `${labels[0]} … ${labels[labels.length - 1]} (${labels.length} meses)`;
  }
  if (periodo.mode === 'range' && (periodo.dateFrom || periodo.dateTo)) {
    return `${periodo.dateFrom || '—'} até ${periodo.dateTo || '—'}`;
  }
  return 'Todo o período';
}

function gerarNarrativa(stats, label, prevStats, prevLabel) {
  if (!stats) return [];
  const { totalPago, totalVencido, pctInadimplencia, composicao } = stats;
  const lines = [];

  lines.push({ tipo: 'neutro', texto: `Em ${label}, o recebimento total foi de ${fmtBRL(totalPago)} (${stats.countPagos} cobranças recebidas e ${stats.countVencidos} cobranças em aberto).` });

  if (composicao && totalPago > 0) {
    if (composicao.pctNovo >= 70) {
      lines.push({ tipo: 'positivo', texto: `${fmtPct(composicao.pctNovo)} do recebimento é dinheiro novo — cobranças pagas no próprio mês de vencimento. Isso indica boa eficiência de cobrança corrente.` });
    } else if (composicao.pctVelho >= 60) {
      lines.push({ tipo: 'atencao', texto: `${fmtPct(composicao.pctVelho)} do recebimento vem de recuperação de dívidas de meses anteriores. O caixa foi sustentado por esforços de cobrança passados — e esse fluxo pode não se repetir automaticamente.` });
    } else {
      lines.push({ tipo: 'neutro', texto: `O recebimento é composto por ${fmtPct(composicao.pctNovo)} de dinheiro novo (mesmo mês de vencimento) e ${fmtPct(composicao.pctVelho)} de recuperações de competências anteriores.` });
    }
  }

  const inadClass = pctInadimplencia > 50 ? 'crítica' : pctInadimplencia > 30 ? 'elevada' : pctInadimplencia > 15 ? 'moderada' : 'baixa';
  lines.push({ tipo: pctInadimplencia > 30 ? 'negativo' : 'positivo', texto: `A taxa de inadimplência é de ${fmtPct(pctInadimplencia)} — classificada como ${inadClass}.` });

  if (prevStats) {
    const delta    = pctInadimplencia - prevStats.pctInadimplencia;
    const deltaRec = totalPago - prevStats.totalPago;

    if (Math.abs(delta) < 0.5) {
      lines.push({ tipo: 'neutro', texto: `Comparado a ${prevLabel}, a inadimplência permaneceu estável (${delta > 0 ? '+' : ''}${delta.toFixed(1)} p.p.).` });
    } else if (delta < 0) {
      lines.push({ tipo: 'positivo', texto: `A inadimplência caiu ${Math.abs(delta).toFixed(1)} p.p. em relação a ${prevLabel} (${fmtPct(prevStats.pctInadimplencia)} → ${fmtPct(pctInadimplencia)}).` });
      if (composicao?.pctVelho > 40) {
        lines.push({ tipo: 'atencao', texto: `⚠️ Atenção: ${fmtPct(composicao.pctVelho)} do recebimento veio de recuperações de meses anteriores. Parte da melhora pode não refletir ganho estrutural de cobrança.` });
      } else {
        lines.push({ tipo: 'positivo', texto: `✓ Melhora com base sólida: ${fmtPct(composicao?.pctNovo ?? 0)} do recebimento é de cobranças do próprio mês.` });
      }
    } else {
      lines.push({ tipo: 'negativo', texto: `A inadimplência subiu ${delta.toFixed(1)} p.p. em relação a ${prevLabel} (${fmtPct(prevStats.pctInadimplencia)} → ${fmtPct(pctInadimplencia)}).` });
      if (composicao?.pctNovo >= 60) {
        lines.push({ tipo: 'atencao', texto: `A piora ocorre mesmo com ${fmtPct(composicao.pctNovo)} de pagamentos novos — isso sugere aumento no volume de cobranças emitidas sem correspondente aumento de recebimento.` });
      }
    }

    if (Math.abs(deltaRec) > prevStats.totalPago * 0.05) {
      const pctVar = prevStats.totalPago > 0 ? ((deltaRec / prevStats.totalPago) * 100) : 0;
      if (deltaRec > 0) {
        lines.push({ tipo: composicao?.pctNovo >= 50 ? 'positivo' : 'atencao', texto: `O recebimento cresceu ${fmtBRL(deltaRec)} (+${pctVar.toFixed(1)}%) vs ${prevLabel}. ${composicao?.pctVelho > 40 ? `Porém ${fmtPct(composicao.pctVelho)} é recuperação de dívidas antigas.` : 'A maior parte é dinheiro novo.'}` });
      } else {
        lines.push({ tipo: 'negativo', texto: `O recebimento caiu ${fmtBRL(Math.abs(deltaRec))} (${pctVar.toFixed(1)}%) vs ${prevLabel}.` });
      }
    }
  }

  return lines;
}

function StatCard({ label, value, sub, colorClass = 'text-slate-800', icon: Icon, iconBg, tooltip }) {
  return (
    <div className="bg-white border border-slate-100 rounded-xl p-4 flex items-start gap-3 print:shadow-none print:border-slate-200">
      {Icon && (
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${iconBg}`}>
          <Icon className="w-4 h-4" />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide leading-tight">{label}</p>
          {tooltip && <TooltipInfo text={tooltip} />}
        </div>
        <p className={`text-xl font-bold leading-tight mt-0.5 ${colorClass}`}>{value}</p>
        {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

export default function FechamentoMes({ rows }) {
  const printRef = useRef(null);

  const availableMonths = useMemo(() => {
    const map = {};
    rows.forEach(r => {
      if (r.competenciaKey && r.competenciaKey !== 'Sem data')
        map[r.competenciaKey] = r.competenciaLabel;
      if (r.dataPagamento) {
        const pd = r.dataPagamento;
        const k  = `${pd.getFullYear()}-${String(pd.getMonth() + 1).padStart(2, '0')}`;
        if (!map[k]) map[k] = pd.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
      }
    });
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, label]) => ({ key, label }));
  }, [rows]);

  const [periodoA, setPeriodoA] = useState(() => {
    // Will be updated by effect once availableMonths resolves, start with PERIODO_INITIAL
    return PERIODO_INITIAL;
  });
  const [periodoB, setPeriodoB] = useState(PERIODO_INITIAL);
  const [selectedSegmento, setSelectedSegmento] = useState('Todos');

  // Auto-select last available month for periodoA on first load
  const [periodoAInitialized, setPeriodoAInitialized] = useState(false);
  useMemo(() => {
    if (!periodoAInitialized && availableMonths.length > 0) {
      const lastKey = availableMonths[availableMonths.length - 1].key;
      setPeriodoA({ mode: 'months', selectedMonths: [lastKey], dateFrom: '', dateTo: '' });
      setPeriodoAInitialized(true);
    }
  }, [availableMonths, periodoAInitialized]);

  const hasPeriodoB = (periodoB.mode === 'months' && periodoB.selectedMonths.length > 0) ||
    (periodoB.mode === 'range' && (periodoB.dateFrom || periodoB.dateTo));

  const labelA = getPeriodoLabel(periodoA, availableMonths);
  const labelB = getPeriodoLabel(periodoB, availableMonths);

  const rowsA   = useMemo(() => filterRowsByPeriodo(rows, periodoA, selectedSegmento), [rows, periodoA, selectedSegmento]);
  const statsA  = useMemo(() => rowsA.length > 0 ? computeStats(rowsA) : null, [rowsA]);

  const rowsB   = useMemo(() => hasPeriodoB ? filterRowsByPeriodo(rows, periodoB, selectedSegmento) : [], [rows, periodoB, selectedSegmento, hasPeriodoB]);
  const statsB  = useMemo(() => hasPeriodoB && rowsB.length > 0 ? computeStats(rowsB) : null, [rowsB, hasPeriodoB]);

  const narrativa = useMemo(
    () => gerarNarrativa(statsA, labelA, hasPeriodoB ? statsB : null, labelB),
    [statsA, labelA, statsB, labelB, hasPeriodoB],
  );

  const handlePrint = () => window.print();

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="card print:hidden">
        <div className="flex items-center gap-2 mb-4">
          <CalendarCheck className="w-5 h-5 text-slate-500" />
          <h2 className="text-base font-semibold text-slate-800">Fechamento Mensal</h2>
        </div>

        <div className="flex flex-wrap gap-4 items-start">
          {/* Período A */}
          <div className="flex flex-col gap-1.5">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Período A</p>
            <div className="flex flex-wrap items-center gap-2">
              <FiltroAvancado
                availableMonths={availableMonths}
                value={periodoA}
                onChange={setPeriodoA}
                dark={false}
              />
              <select
                value={selectedSegmento}
                onChange={e => setSelectedSegmento(e.target.value)}
                className="text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 bg-white"
              >
                <option value="Todos">Todos os segmentos</option>
                <option value="Bancário">Bancário</option>
                <option value="Agro">Agro</option>
                <option value="Outros">Outros</option>
              </select>
            </div>
          </div>

          {/* Período B */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5">
              <GitCompare className="w-3.5 h-3.5 text-slate-400" />
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Comparar com (Período B)</p>
            </div>
            <FiltroAvancado
              availableMonths={availableMonths}
              value={periodoB}
              onChange={setPeriodoB}
              dark={false}
            />
          </div>

          {/* Actions */}
          <div className="flex items-end gap-2 ml-auto">
            {statsA && (
              <button
                onClick={() => exportFechamento(statsA, labelA, statsA.topDevedores)}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white text-sm rounded-lg hover:bg-emerald-700 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Exportar XLSX
              </button>
            )}
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 bg-slate-800 text-white text-sm rounded-lg hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Imprimir / PDF
            </button>
          </div>
        </div>
      </div>

      {!statsA ? (
        <div className="card flex items-center justify-center h-48 text-slate-400">
          Selecione um período para gerar o fechamento.
        </div>
      ) : (
        <div ref={printRef} id="fechamento-print" className="space-y-5 print:space-y-4">

          {/* Print header */}
          <div className="hidden print:block mb-4 pb-3 border-b-2 border-slate-800">
            <div className="flex justify-between items-end">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Fechamento Mensal</h1>
                <p className="text-base font-semibold text-slate-600 mt-0.5">{labelA}</p>
              </div>
              <p className="text-xs text-slate-400">Gerado em {new Date().toLocaleDateString('pt-BR')}</p>
            </div>
          </div>

          {/* Screen title */}
          <div className="card print:hidden">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Relatório — Período A</p>
                <h2 className="text-xl font-bold text-slate-800 mt-0.5">{labelA}</h2>
                {selectedSegmento !== 'Todos' && (
                  <span className="text-sm font-semibold text-blue-600">· {selectedSegmento}</span>
                )}
              </div>
              <div className="text-right text-xs text-slate-400">
                <p>{statsA.countTotal} cobranças · {statsA.totalClientes} clientes</p>
                <p>Gerado em {new Date().toLocaleDateString('pt-BR')}</p>
              </div>
            </div>
          </div>

          {/* KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Total Recebido"
              value={fmtBRL(statsA.totalPago)}
              sub={`${statsA.countPagos} cobranças`}
              colorClass="text-green-700"
              icon={CheckCircle2}
              iconBg="bg-green-100 text-green-600"
              tooltip="Soma da coluna 'Valor' de registros com Situação = 'Recebida' cuja Data de Pagamento está no período selecionado."
            />
            <StatCard
              label="Total Vencidos"
              value={fmtBRL(statsA.totalVencido)}
              sub={`${statsA.countVencidos} cobranças`}
              colorClass="text-red-700"
              icon={AlertTriangle}
              iconBg="bg-red-100 text-red-600"
              tooltip="Soma da coluna 'Valor' de registros com Situação = 'Vencida' no período selecionado."
            />
            <StatCard
              label="Taxa de Inadimplência"
              value={fmtPct(statsA.pctInadimplencia)}
              sub="Vencidos ÷ (Vencidos + Recebidos)"
              colorClass={statsA.pctInadimplencia > 30 ? 'text-red-700' : 'text-amber-700'}
              icon={TrendingDown}
              iconBg="bg-amber-100 text-amber-600"
              tooltip="Fórmula: Σ Valor (Vencidas) ÷ [Σ Valor (Vencidas) + Σ Valor (Recebidas)] × 100. Período de referência: Vencimento Original para vencidas, Data de Pagamento para recebidas. Confirmadas e pendentes são excluídas do cálculo."
            />
            <StatCard
              label="Taxa de Recebimento"
              value={fmtPct(statsA.pctRecebimento)}
              sub="Recebidos ÷ (Vencidos + Recebidos)"
              colorClass="text-blue-700"
              icon={DollarSign}
              iconBg="bg-blue-100 text-blue-600"
              tooltip="Fórmula: Σ Valor (Recebidas) ÷ [Σ Valor (Vencidas) + Σ Valor (Recebidas)] × 100. Complemento direto da Taxa de Inadimplência — as duas somam sempre 100%. Período de referência: Data de Pagamento para recebidas."
            />
          </div>

          {/* Narrativa */}
          {narrativa.length > 0 && (
            <div className="card border border-blue-100 bg-gradient-to-br from-blue-50/40 to-white print:hidden">
              <div className="flex items-center gap-2 mb-3">
                <FileText className="w-4 h-4 text-blue-500" />
                <p className="text-sm font-semibold text-slate-800">Análise Narrativa</p>
                <TooltipInfo text="Interpretação automática dos indicadores do período, com explicação sobre a composição do recebimento e variação da inadimplência vs período B (quando selecionado)." />
              </div>
              <div className="space-y-2">
                {narrativa.map((line, i) => (
                  <p key={i} className={`text-sm leading-relaxed ${
                    line.tipo === 'positivo' ? 'text-green-800' :
                    line.tipo === 'negativo' ? 'text-red-800'   :
                    line.tipo === 'atencao'  ? 'text-amber-800' :
                                               'text-slate-700'
                  }`}>
                    {line.texto}
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Composição do Recebimento */}
          {statsA?.composicao && statsA.totalPago > 0 && (
            <div className="card">
              <div className="flex items-center gap-2 mb-3">
                <Layers className="w-4 h-4 text-slate-500" />
                <p className="text-sm font-semibold text-slate-800">Composição do Recebimento — Novo vs. Velho</p>
                <TooltipInfo text="'Novo' = cobranças pagas no mesmo mês de vencimento. 'Velho' = recuperação de competências anteriores." />
              </div>
              <div className="flex h-5 rounded-full overflow-hidden mb-3">
                {[
                  { key: 'novo', val: statsA.composicao.novo,  color: '#16a34a', label: 'Mesmo mês' },
                  { key: '1m',   val: statsA.composicao.m1,    color: '#ca8a04', label: '1 mês antes' },
                  { key: '2m',   val: statsA.composicao.m2,    color: '#ea580c', label: '2 meses antes' },
                  { key: '3m',   val: statsA.composicao.m3p,   color: '#dc2626', label: '3+ meses antes' },
                ].map(b => {
                  const pct = statsA.composicao.total > 0 ? (b.val / statsA.composicao.total) * 100 : 0;
                  if (pct < 0.5) return null;
                  return (
                    <div
                      key={b.key}
                      style={{ width: `${pct}%`, backgroundColor: b.color }}
                      title={`${b.label}: ${fmtBRL(b.val)} (${pct.toFixed(1)}%)`}
                    />
                  );
                })}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Mesmo mês (novo)',    val: statsA.composicao.novo,  pct: statsA.composicao.pctNovo,  color: 'text-green-700',  bg: 'bg-green-50',  border: 'border-green-200'  },
                  { label: '1 mês de atraso',      val: statsA.composicao.m1,    pct: statsA.composicao.total > 0 ? statsA.composicao.m1  / statsA.composicao.total * 100 : 0, color: 'text-yellow-700', bg: 'bg-yellow-50', border: 'border-yellow-200' },
                  { label: '2 meses de atraso',    val: statsA.composicao.m2,    pct: statsA.composicao.total > 0 ? statsA.composicao.m2  / statsA.composicao.total * 100 : 0, color: 'text-orange-700', bg: 'bg-orange-50', border: 'border-orange-200' },
                  { label: '3+ meses de atraso',   val: statsA.composicao.m3p,   pct: statsA.composicao.total > 0 ? statsA.composicao.m3p / statsA.composicao.total * 100 : 0, color: 'text-red-700',    bg: 'bg-red-50',    border: 'border-red-200'   },
                ].map(b => b.val > 0 && (
                  <div key={b.label} className={`${b.bg} border ${b.border} rounded-xl p-3`}>
                    <p className="text-xs text-slate-500 leading-tight mb-1">{b.label}</p>
                    <p className={`text-base font-bold ${b.color}`}>{fmtBRL(b.val)}</p>
                    <p className="text-xs text-slate-400">{fmtPct(b.pct)}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 flex gap-6 text-xs text-slate-500">
                <span>
                  <strong className="text-green-700">Dinheiro novo:</strong>{' '}
                  {fmtBRL(statsA.composicao.novo)} ({fmtPct(statsA.composicao.pctNovo)})
                </span>
                <span>
                  <strong className="text-red-700">Dinheiro velho:</strong>{' '}
                  {fmtBRL(statsA.composicao.m1 + statsA.composicao.m2 + statsA.composicao.m3p)} ({fmtPct(statsA.composicao.pctVelho)})
                </span>
              </div>
            </div>
          )}

          {/* Comparação de períodos */}
          {hasPeriodoB && statsB && (
            <div className="card border border-purple-100 bg-purple-50/20">
              <div className="flex items-center gap-2 mb-4">
                <GitCompare className="w-4 h-4 text-purple-500" />
                <p className="text-sm font-semibold text-slate-800">
                  Comparação:{' '}
                  <span className="text-slate-600">{labelA}</span>
                  <span className="mx-2 text-slate-400">vs</span>
                  <span className="text-blue-700">{labelB}</span>
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200">
                      <th className="py-2 text-left   text-xs font-semibold text-slate-500 uppercase tracking-wide">Indicador</th>
                      <th className="py-2 text-right  text-xs font-semibold text-slate-500 uppercase tracking-wide">Período A</th>
                      <th className="py-2 text-right  text-xs font-semibold text-blue-600  uppercase tracking-wide">Período B</th>
                      <th className="py-2 text-right  text-xs font-semibold text-slate-400 uppercase tracking-wide">Variação (B−A)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { label: 'Recebido',            a: statsA.totalPago,                       b: statsB.totalPago,                       fmt: fmtBRL, lowerIsBetter: false },
                      { label: 'Vencido',              a: statsA.totalVencido,                    b: statsB.totalVencido,                    fmt: fmtBRL, lowerIsBetter: true  },
                      { label: '% Inadimplência',     a: statsA.pctInadimplencia,                b: statsB.pctInadimplencia,                fmt: fmtPct, lowerIsBetter: true  },
                      { label: '% Recebimento',       a: statsA.pctRecebimento,                  b: statsB.pctRecebimento,                  fmt: fmtPct, lowerIsBetter: false },
                      { label: '% Dinheiro novo',     a: statsA.composicao?.pctNovo  ?? 0,       b: statsB.composicao?.pctNovo  ?? 0,       fmt: fmtPct, lowerIsBetter: false },
                      { label: '% Dinheiro velho',    a: statsA.composicao?.pctVelho ?? 0,       b: statsB.composicao?.pctVelho ?? 0,       fmt: fmtPct, lowerIsBetter: true  },
                      { label: 'Cobranças recebidas', a: statsA.countPagos,                      b: statsB.countPagos,                      fmt: v => v, lowerIsBetter: false },
                      { label: 'Cobranças vencidas',  a: statsA.countVencidos,                   b: statsB.countVencidos,                   fmt: v => v, lowerIsBetter: true  },
                    ].map(row => {
                      const delta = row.b - row.a;
                      const isGood = row.lowerIsBetter ? delta < 0 : delta > 0;
                      const isBad  = row.lowerIsBetter ? delta > 0 : delta < 0;
                      const deltaFmt = Math.abs(delta) > 0.001
                        ? `${delta > 0 ? '+' : ''}${row.fmt(delta)}`
                        : '—';
                      return (
                        <tr key={row.label} className="border-b border-slate-50 hover:bg-slate-50/50">
                          <td className="py-2 text-slate-600 text-xs font-medium">{row.label}</td>
                          <td className="py-2 text-right font-semibold text-slate-600">{row.fmt(row.a)}</td>
                          <td className="py-2 text-right font-semibold text-blue-700">{row.fmt(row.b)}</td>
                          <td className={`py-2 text-right text-xs font-bold ${
                            isGood ? 'text-green-600' : isBad ? 'text-red-600' : 'text-slate-400'
                          }`}>
                            {deltaFmt}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Taxa de recuperação por faixa de atraso */}
          {statsA?.composicao && statsA.totalPago > 0 && (() => {
            const { composicao } = statsA;
            const velhoTotal = composicao.m1 + composicao.m2 + composicao.m3p;
            const pctM1  = velhoTotal > 0 ? (composicao.m1  / velhoTotal) * 100 : 0;
            const pctM2  = velhoTotal > 0 ? (composicao.m2  / velhoTotal) * 100 : 0;
            const pctM3p = velhoTotal > 0 ? (composicao.m3p / velhoTotal) * 100 : 0;
            return (
              <div className="card">
                <div className="flex items-center gap-2 mb-4">
                  <TrendingDown className="w-4 h-4 text-slate-500" />
                  <p className="text-sm font-semibold text-slate-800">Taxa de Recuperação por Faixa de Atraso</p>
                  <TooltipInfo text="Dos valores recebidos no período, indica quanto veio de dinheiro novo e quanto veio de recuperação de dívidas antigas." />
                </div>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                    <p className="text-xs font-semibold text-green-700 uppercase tracking-wide mb-1">Dinheiro Novo</p>
                    <p className="text-2xl font-bold text-green-700">{fmtPct(composicao.pctNovo)}</p>
                    <p className="text-xs text-green-600 mt-0.5">{fmtBRL(composicao.novo)} — pago no mesmo mês de vencimento</p>
                  </div>
                  <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                    <p className="text-xs font-semibold text-red-700 uppercase tracking-wide mb-1">Dinheiro Velho (Recuperação)</p>
                    <p className="text-2xl font-bold text-red-700">{fmtPct(composicao.pctVelho)}</p>
                    <p className="text-xs text-red-600 mt-0.5">{fmtBRL(velhoTotal)} — recuperação de competências anteriores</p>
                  </div>
                </div>
                {velhoTotal > 0 && (
                  <>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">
                      Desse dinheiro velho, a recuperação foi distribuída em:
                    </p>
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { label: '1 mês de atraso',   val: composicao.m1,   pct: pctM1,  color: 'text-yellow-700', bg: 'bg-yellow-50', border: 'border-yellow-200', barColor: 'bg-yellow-400' },
                        { label: '2 meses de atraso',  val: composicao.m2,   pct: pctM2,  color: 'text-orange-700', bg: 'bg-orange-50', border: 'border-orange-200', barColor: 'bg-orange-400' },
                        { label: '3+ meses de atraso', val: composicao.m3p,  pct: pctM3p, color: 'text-red-700',    bg: 'bg-red-50',    border: 'border-red-200',    barColor: 'bg-red-500'    },
                      ].map(b => (
                        <div key={b.label} className={`${b.bg} border ${b.border} rounded-xl p-3`}>
                          <p className="text-xs text-slate-500 leading-tight mb-2">{b.label}</p>
                          <p className={`text-xl font-bold ${b.color}`}>{fmtPct(b.pct)}</p>
                          <p className="text-xs text-slate-400 mt-0.5">{fmtBRL(b.val)}</p>
                          <div className="mt-2 h-1.5 bg-white/60 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${b.barColor}`} style={{ width: `${Math.min(b.pct, 100)}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            );
          })()}

          {/* Pendentes */}
          {statsA.totalPendente > 0 && (
            <div className="card border border-slate-200 bg-slate-50">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Cobranças Pendentes no Período</p>
                  <p className="text-lg font-bold text-slate-700 mt-0.5">{fmtBRL(statsA.totalPendente)}</p>
                </div>
                <div className="text-right text-xs text-slate-500">
                  <p>{statsA.countPendentes} cobranças</p>
                </div>
              </div>
            </div>
          )}

        </div>
      )}

      <style>{`
        @media print {
          body * { visibility: hidden; }
          #fechamento-print, #fechamento-print * { visibility: visible; }
          #fechamento-print { position: absolute; top: 0; left: 0; width: 100%; }
          .print\\:hidden { display: none !important; }
          .print\\:block { display: block !important; }
          @page { margin: 1.5cm; size: A4 portrait; }
        }
      `}</style>
    </div>
  );
}

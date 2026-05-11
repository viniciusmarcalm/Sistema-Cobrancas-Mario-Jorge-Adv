import { useMemo } from 'react';
import { X, Download, AlertTriangle, CheckCircle2, Clock, DollarSign } from 'lucide-react';
import { fmtBRL, fmtDate } from '../utils/formatters';
import { exportXlsx } from '../utils/exportXlsx';
import { PRIORITY_CONFIG } from '../constants';

/**
 * Modal de drill-down de cobranças de um cliente específico.
 * Props:
 *   cliente  - objeto do ranking (com nome, documento, segmento, ...)
 *   rows     - array completo de cobranças do app
 *   onClose  - callback para fechar o modal
 */
export default function ClienteModal({ cliente, rows, onClose }) {
  if (!cliente) return null;

  const cobrancas = useMemo(() => {
    return rows.filter(r =>
      (r.nome || r.documento || 'Desconhecido') === cliente.nome
    ).sort((a, b) => {
      // Vencidas primeiro, depois recebidas, então outras
      const order = { vencida: 0, pendente: 1, confirmada: 2, recebida: 3 };
      return (order[a.situacao] ?? 9) - (order[b.situacao] ?? 9);
    });
  }, [rows, cliente]);

  const totalVencido   = cobrancas.filter(r => r.situacao === 'vencida').reduce((s, r) => s + r.valor, 0);
  const totalRecebido  = cobrancas.filter(r => r.situacao === 'recebida').reduce((s, r) => s + r.valor, 0);
  const totalPendente  = cobrancas.filter(r => r.situacao === 'pendente').reduce((s, r) => s + r.valor, 0);

  const pConf = PRIORITY_CONFIG[cliente.prioridade] ?? PRIORITY_CONFIG.baixa;

  const handleExport = () => {
    exportXlsx(
      cobrancas.map(r => ({
        competencia: r.competenciaLabel ?? r.competenciaKey ?? '—',
        situacao: r.situacao,
        valor: r.valor,
        valorLiquido: r.valorLiquido ?? r.valor,
        vencimento: r.vencimentoOriginal ? fmtDate(r.vencimentoOriginal) : fmtDate(r.vencimento),
        dataPagamento: r.dataPagamento ? fmtDate(r.dataPagamento) : '—',
        diasAtraso: r.diasAtraso ?? 0,
        responsavel: r.responsavel || r.grupos || '—',
      })),
      ['competencia', 'situacao', 'valor', 'valorLiquido', 'vencimento', 'dataPagamento', 'diasAtraso', 'responsavel'],
      ['Competência', 'Situação', 'Valor (R$)', 'Valor Líq. (R$)', 'Vencimento', 'Data Pagamento', 'Dias Atraso', 'Responsável'],
      `cobrancas_${cliente.nome.replace(/\s+/g, '_').slice(0, 30)}`,
    );
  };

  const SITUACAO_STYLE = {
    vencida:    { cls: 'bg-red-100 text-red-700',     label: 'Vencida'    },
    recebida:   { cls: 'bg-green-100 text-green-700', label: 'Recebida'   },
    pendente:   { cls: 'bg-slate-100 text-slate-600', label: 'Pendente'   },
    confirmada: { cls: 'bg-blue-100 text-blue-700',   label: 'Confirmada' },
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">

        {/* Header */}
        <div className="flex items-start justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Detalhamento do cliente</p>
            <h2 className="text-lg font-bold text-slate-900 leading-tight truncate mt-0.5">{cliente.nome}</h2>
            <div className="flex items-center gap-3 mt-1 flex-wrap">
              <span className="text-xs text-slate-400">{cliente.documento}</span>
              <span className="text-xs text-slate-400">·</span>
              <span className="text-xs text-slate-500">{cliente.segmento}</span>
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${pConf.cls}`}>{pConf.label}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 ml-4 shrink-0">
            <button
              onClick={handleExport}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white text-sm rounded-lg hover:bg-emerald-700 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              XLSX
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* KPI bar */}
        <div className="grid grid-cols-3 gap-4 px-6 py-4 bg-slate-50 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-red-100 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4 text-red-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Total Vencido</p>
              <p className="text-base font-bold text-red-700">{fmtBRL(totalVencido)}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4 text-green-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Total Recebido</p>
              <p className="text-base font-bold text-green-700">{fmtBRL(totalRecebido)}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4 text-slate-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Pendente</p>
              <p className="text-base font-bold text-slate-700">{fmtBRL(totalPendente)}</p>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-y-auto flex-1">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white border-b border-slate-100 shadow-sm">
              <tr>
                <th className="py-2.5 px-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Competência</th>
                <th className="py-2.5 px-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Situação</th>
                <th className="py-2.5 px-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">Valor</th>
                <th className="py-2.5 px-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">Valor Líq.</th>
                <th className="py-2.5 px-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Vencimento</th>
                <th className="py-2.5 px-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Pagamento</th>
                <th className="py-2.5 px-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">Atraso</th>
              </tr>
            </thead>
            <tbody>
              {cobrancas.map((r, i) => {
                const s = SITUACAO_STYLE[r.situacao] ?? { cls: 'bg-slate-100 text-slate-600', label: r.situacao };
                return (
                  <tr key={i} className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors">
                    <td className="py-2.5 px-4 font-medium text-slate-700 capitalize">
                      {r.competenciaLabel ?? r.competenciaKey ?? '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${s.cls}`}>{s.label}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-slate-800">{fmtBRL(r.valor)}</td>
                    <td className="py-2.5 px-3 text-right text-slate-500 text-xs">{fmtBRL(r.valorLiquido ?? r.valor)}</td>
                    <td className="py-2.5 px-3 text-slate-600 text-xs">
                      {r.vencimentoOriginal ? fmtDate(r.vencimentoOriginal) : (r.vencimento ? fmtDate(r.vencimento) : '—')}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 text-xs">
                      {r.dataPagamento ? fmtDate(r.dataPagamento) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {r.diasAtraso > 0 ? (
                        <span className={`text-xs font-semibold ${r.diasAtraso > 60 ? 'text-red-600' : r.diasAtraso > 30 ? 'text-amber-600' : 'text-slate-500'}`}>
                          {r.diasAtraso}d
                        </span>
                      ) : (
                        <span className="text-xs text-slate-300">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {cobrancas.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 text-sm">
                    Nenhuma cobrança encontrada para este cliente.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-100 bg-slate-50 text-xs text-slate-400 flex items-center gap-4">
          <span>{cobrancas.length} cobranças no total</span>
          {cliente.email && cliente.email !== '—' && (
            <span>E-mail: <span className="text-slate-600">{cliente.email}</span></span>
          )}
          {cliente.responsavel && cliente.responsavel !== '—' && (
            <span>Responsável: <span className="text-slate-600">{cliente.responsavel}</span></span>
          )}
        </div>
      </div>
    </div>
  );
}

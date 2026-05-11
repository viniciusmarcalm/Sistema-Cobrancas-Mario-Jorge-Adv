import { AlertTriangle, MessageCircle, Handshake, Scale, TrendingUp, CheckCircle2 } from 'lucide-react';
import { fmtBRL, fmtPct } from '../utils/formatters';
import TooltipInfo from './TooltipInfo';

const ESTRATEGIAS = [
  {
    faixa: '0–30 dias',
    icon: MessageCircle,
    color: 'amber',
    bgClass: 'bg-amber-50 border-amber-200',
    iconClass: 'bg-amber-100 text-amber-600',
    titleClass: 'text-amber-800',
    acao: 'Lembrete amigável',
    descricao: 'Contato proativo por WhatsApp ou e-mail antes do vencimento ou logo após. Tom cordial, sem pressão.',
    itens: [
      'Envio de boleto atualizado por e-mail e WhatsApp',
      'Mensagem personalizada com data e valor',
      'Oferta de desconto por pagamento à vista (se aplicável)',
      'Verificar dados de contato atualizados',
    ],
  },
  {
    faixa: '31–60 dias',
    icon: Handshake,
    color: 'orange',
    bgClass: 'bg-orange-50 border-orange-200',
    iconClass: 'bg-orange-100 text-orange-600',
    titleClass: 'text-orange-800',
    acao: 'Negociação ativa',
    descricao: 'Contato direto para negociação. Propor parcelamento ou renegociação com condições especiais.',
    itens: [
      'Ligação telefônica do responsável pela conta',
      'Proposta de parcelamento em até X vezes',
      'Registro de acordo no sistema',
      'Prazo de 5 dias para resposta antes de escalar',
    ],
  },
  {
    faixa: '60+ dias',
    icon: Scale,
    color: 'red',
    bgClass: 'bg-red-50 border-red-200',
    iconClass: 'bg-red-100 text-red-600',
    titleClass: 'text-red-800',
    acao: 'Medidas rígidas',
    descricao: 'Acionar medidas formais: negativação nos órgãos de proteção ao crédito e/ou encaminhamento ao jurídico.',
    itens: [
      'Notificação extrajudicial formal',
      'Negativação no SPC/Serasa',
      'Encaminhamento ao departamento jurídico',
      'Análise de viabilidade de execução judicial',
    ],
  },
];

const COLOR_CONFIG = {
  amber: { dot: 'bg-amber-400' },
  orange: { dot: 'bg-orange-400' },
  red: { dot: 'bg-red-500' },
};

export default function PlanoAcao({ ranking, agingData, kpis }) {
  const altaPrioridade = ranking.filter(c => c.prioridade === 'alta');
  const mediaPrioridade = ranking.filter(c => c.prioridade === 'media');
  const baixaPrioridade = ranking.filter(c => c.prioridade === 'baixa');

  const bucket30 = agingData.find(d => d.bucket === '1–30 dias');
  const bucket60 = agingData.find(d => d.bucket === '31–60 dias');
  const bucket90a = agingData.find(d => d.bucket === '61–90 dias');
  const bucket90b = agingData.find(d => d.bucket === '90+ dias');
  const valorCritico = (bucket90a?.valor ?? 0) + (bucket90b?.valor ?? 0);
  const countCritico = (bucket90a?.count ?? 0) + (bucket90b?.count ?? 0);

  return (
    <div className="space-y-6">
      {/* Summary banners */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card border-l-4 border-l-red-500 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-red-600" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-1">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Alta Prioridade</p>
              <TooltipInfo text="Clientes com valor vencido > R$10.000 ou atraso > 60 dias. Requerem ação imediata." />
            </div>
            <p className="text-xl font-bold text-red-700" title="Clientes com valor vencido > R$10.000 ou atraso > 60 dias.">{altaPrioridade.length} clientes</p>
            <p className="text-xs text-slate-500" title="Soma da coluna 'Valor' das cobranças 'Vencida' de todos os clientes de alta prioridade.">{fmtBRL(altaPrioridade.reduce((s, c) => s + c.valorAberto, 0))}</p>
          </div>
        </div>
        <div className="card border-l-4 border-l-amber-400 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
            <Handshake className="w-5 h-5 text-amber-600" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-1">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Média Prioridade</p>
              <TooltipInfo text="Clientes com valor vencido > R$3.000 ou atraso > 30 dias. Requerem acompanhamento ativo." />
            </div>
            <p className="text-xl font-bold text-amber-700" title="Clientes com valor vencido > R$3.000 ou atraso > 30 dias (excluindo alta prioridade).">{mediaPrioridade.length} clientes</p>
            <p className="text-xs text-slate-500" title="Soma da coluna 'Valor' das cobranças 'Vencida' de todos os clientes de média prioridade.">{fmtBRL(mediaPrioridade.reduce((s, c) => s + c.valorAberto, 0))}</p>
          </div>
        </div>
        <div className="card border-l-4 border-l-green-500 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5 text-green-600" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-1">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Baixa Prioridade</p>
              <TooltipInfo text="Clientes com valores menores e atraso reduzido. Contato por lembrete amigável é suficiente." />
            </div>
            <p className="text-xl font-bold text-green-700" title="Clientes com valores menores e atraso reduzido (excluindo alta e média prioridade).">{baixaPrioridade.length} clientes</p>
            <p className="text-xs text-slate-500" title="Soma da coluna 'Valor' das cobranças 'Vencida' de todos os clientes de baixa prioridade.">{fmtBRL(baixaPrioridade.reduce((s, c) => s + c.valorAberto, 0))}</p>
          </div>
        </div>
      </div>

      {/* Estratégias */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {ESTRATEGIAS.map(est => {
          const Icon = est.icon;
          let valorFaixa = 0;
          let countFaixa = 0;
          if (est.faixa === '0–30 dias') {
            valorFaixa = bucket30?.valor ?? 0;
            countFaixa = bucket30?.count ?? 0;
          } else if (est.faixa === '31–60 dias') {
            valorFaixa = bucket60?.valor ?? 0;
            countFaixa = bucket60?.count ?? 0;
          } else {
            valorFaixa = valorCritico;
            countFaixa = countCritico;
          }

          return (
            <div key={est.faixa} className={`rounded-2xl border p-5 ${est.bgClass}`}>
              <div className="flex items-start gap-3 mb-4">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${est.iconClass}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">{est.faixa}</span>
                  <h3 className={`text-base font-bold ${est.titleClass}`}>{est.acao}</h3>
                </div>
              </div>

              <div className="bg-white/60 rounded-xl p-3 mb-4">
                <div className="flex items-center gap-1 mb-1">
                  <p className="text-xs font-semibold text-slate-500">Exposição nesta faixa</p>
                  <TooltipInfo text="Soma da coluna 'Valor' das cobranças com Situação = 'Vencida' nesta faixa de atraso (Aging List)." />
                </div>
                <p className="text-lg font-bold text-slate-800">{fmtBRL(valorFaixa)}</p>
                <p className="text-xs text-slate-500">{countFaixa} cobranças em atraso</p>
              </div>

              <p className="text-sm text-slate-600 mb-3">{est.descricao}</p>

              <ul className="space-y-2">
                {est.itens.map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-slate-700">
                    <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${COLOR_CONFIG[est.color].dot}`} />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {/* Top 10 ação imediata */}
      <div className="card">
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="w-5 h-5 text-slate-500" />
          <h2 className="text-base font-semibold text-slate-800">Top 10 — Ação Imediata Recomendada</h2>
        </div>
        <div className="space-y-2">
          {ranking.slice(0, 10).map((c, i) => (
            <div key={i} className="flex items-center gap-4 p-3 rounded-xl bg-slate-50 hover:bg-blue-50 transition-colors">
              <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-600 text-xs font-bold flex items-center justify-center shrink-0">
                {i + 1}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-slate-800 truncate">{c.nome}</p>
                <p className="text-xs text-slate-500">{c.acaoRecomendada}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm font-bold text-red-600" title={`Soma da coluna 'Valor' das cobranças 'Vencida' de ${c.nome}.`}>{fmtBRL(c.valorAberto)}</p>
                <p className="text-xs text-slate-400" title="Maior número de dias entre o Vencimento Original e hoje nas cobranças vencidas.">{c.diasMaxAtraso}d de atraso</p>
              </div>
              <span className={`text-xs font-semibold px-2 py-1 rounded-lg shrink-0 ${
                c.prioridade === 'alta' ? 'bg-red-100 text-red-700' :
                c.prioridade === 'media' ? 'bg-amber-100 text-amber-700' :
                'bg-green-100 text-green-700'
              }`}>
                {c.prioridade === 'alta' ? '🔴' : c.prioridade === 'media' ? '🟡' : '🟢'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

import { useState, useMemo, useEffect, useRef } from 'react';
import {
  MessageCircle, Phone, Mail, FileText, CreditCard, Plus, X,
  CheckCircle2, Clock, Search, User, Send, DollarSign, Trash2,
  ChevronRight, PhoneMissed, PhoneCall, HandCoins, BadgeCheck,
  CalendarClock, Banknote, LayoutList, Columns3, ChevronDown,
} from 'lucide-react';
import { fmtBRL, fmtDate } from '../utils/formatters';

// ─── Config ───────────────────────────────────────────────────────────────────

const STATUS_CONFIG = {
  aguardando:     { label: 'Aguardando contato', cls: 'bg-slate-100 text-slate-600',  dot: 'bg-slate-400'  },
  em_negociacao:  { label: 'Em negociação',       cls: 'bg-blue-100 text-blue-700',   dot: 'bg-blue-500'   },
  acordo_firmado: { label: 'Acordo firmado',       cls: 'bg-amber-100 text-amber-700', dot: 'bg-amber-500'  },
  liquidado:      { label: 'Liquidado',            cls: 'bg-green-100 text-green-700', dot: 'bg-green-500'  },
};

const STATUS_ORDER = ['aguardando', 'em_negociacao', 'acordo_firmado', 'liquidado'];

const PRIO_CONFIG = {
  alta:  { label: 'Alta prioridade',  bg: 'bg-red-500',   badgeCls: 'bg-red-100 text-red-700'    },
  media: { label: 'Média prioridade', bg: 'bg-amber-500', badgeCls: 'bg-amber-100 text-amber-700' },
  baixa: { label: 'Baixa prioridade', bg: 'bg-slate-400', badgeCls: 'bg-slate-100 text-slate-600' },
};

export const INTERACAO_CONFIG = {
  tentativa_contato:  { Icon: PhoneMissed,   label: 'Tentativa de contato', color: 'text-slate-500',  bg: 'bg-slate-100'  },
  cpc:                { Icon: PhoneCall,     label: 'Contato (CPC)',         color: 'text-blue-600',   bg: 'bg-blue-100'   },
  proposta:           { Icon: HandCoins,     label: 'Proposta apresentada',  color: 'text-violet-600', bg: 'bg-violet-100' },
  acordo:             { Icon: BadgeCheck,    label: 'Acordo fechado',        color: 'text-amber-600',  bg: 'bg-amber-100'  },
  promessa_pagamento: { Icon: CalendarClock, label: 'Promessa de pagamento', color: 'text-orange-600', bg: 'bg-orange-100' },
  liquidacao:         { Icon: Banknote,      label: 'Pagamento liquidado',   color: 'text-green-600',  bg: 'bg-green-100'  },
  nota:               { Icon: FileText,      label: 'Nota',                  color: 'text-slate-500',  bg: 'bg-slate-100'  },
  whatsapp:           { Icon: MessageCircle, label: 'WhatsApp',              color: 'text-green-600',  bg: 'bg-green-100'  },
  ligacao:            { Icon: Phone,         label: 'Ligação',               color: 'text-blue-600',   bg: 'bg-blue-100'   },
  email:              { Icon: Mail,          label: 'E-mail',                color: 'text-purple-600', bg: 'bg-purple-100' },
  asaas_cobranca:     { Icon: CreditCard,    label: 'Cobrança Asaas',        color: 'text-indigo-600', bg: 'bg-indigo-100' },
};

const WA_TEMPLATES = [
  { id: 'lembrete',       label: 'Lembrete de vencimento',    text: (c) => `Olá, ${c.nome.split(' ')[0]}! Tudo bem?\n\nPassando para lembrar que temos uma cobrança com vencimento próximo no valor de ${fmtBRL(c.valorAberto)}.\n\nQualquer dúvida, estamos à disposição.\n\nAtenciosamente,\nMário Jorge Advocacia` },
  { id: 'cobranca_gentil',label: 'Cobrança após vencimento',  text: (c) => `Olá, ${c.nome.split(' ')[0]}!\n\nIdentificamos que há uma cobrança em aberto no valor de ${fmtBRL(c.valorAberto)}, com ${c.diasMaxAtraso} dia(s) de atraso.\n\nPodemos conversar para regularizar essa situação?\n\nAtenciosamente,\nMário Jorge Advocacia` },
  { id: 'proposta_acordo',label: 'Proposta de acordo',        text: (c) => `Olá, ${c.nome.split(' ')[0]}!\n\nTemos interesse em encontrar uma solução para regularizar o débito de ${fmtBRL(c.valorAberto)}.\n\nPodemos propor um parcelamento facilitado. Quando podemos conversar?\n\nAtenciosamente,\nMário Jorge Advocacia` },
  { id: 'aviso_final',    label: 'Aviso final',               text: (c) => `${c.nome.split(' ')[0]}, aviso importante: o débito de ${fmtBRL(c.valorAberto)} está em aberto há ${c.diasMaxAtraso} dia(s). Caso não haja regularização em 48h, adotaremos as medidas cabíveis.\n\nMário Jorge Advocacia` },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getInitials(nome) {
  return nome.split(' ').filter(Boolean).slice(0, 2).map(n => n[0].toUpperCase()).join('');
}

function timeSince(iso) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60)     return 'agora';
  if (diff < 3600)   return `${Math.floor(diff / 60)}min atrás`;
  if (diff < 86400)  return `${Math.floor(diff / 3600)}h atrás`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d atrás`;
  return new Date(iso).toLocaleDateString('pt-BR');
}

function Field({ label, children }) {
  return (
    <div>
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">{label}</p>
      {children}
    </div>
  );
}

// ─── Modal Base ───────────────────────────────────────────────────────────────

function ModalBase({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h3 className="text-base font-semibold text-slate-800">{title}</h3>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ─── Modals ───────────────────────────────────────────────────────────────────

function ModalWhatsApp({ cliente, onClose, onSend }) {
  const [templateId, setTemplateId] = useState('lembrete');
  const [text, setText] = useState(() => WA_TEMPLATES[0].text(cliente));
  return (
    <ModalBase title="Enviar mensagem via WhatsApp" onClose={onClose}>
      <div className="p-6 space-y-4">
        <Field label="Template">
          <div className="grid grid-cols-2 gap-2">
            {WA_TEMPLATES.map(t => (
              <button key={t.id} onClick={() => { setTemplateId(t.id); setText(t.text(cliente)); }}
                className={`text-xs px-3 py-2 rounded-lg border text-left cursor-pointer transition-colors ${templateId === t.id ? 'border-green-500 bg-green-50 text-green-700 font-medium' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}>
                {t.label}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Mensagem">
          <textarea value={text} onChange={e => setText(e.target.value)} rows={6}
            className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-green-200 resize-none font-mono leading-relaxed" />
        </Field>
        {cliente.celular && <p className="text-xs text-slate-500 bg-slate-50 rounded-lg px-3 py-2">Destinatário: <span className="font-medium text-slate-700">{cliente.celular}</span></p>}
      </div>
      <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-3">
        <button onClick={onClose} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer">Cancelar</button>
        <button onClick={() => { onSend({ tipo: 'whatsapp', texto: text, metadados: { direcao: 'enviada', template: WA_TEMPLATES.find(t => t.id === templateId)?.label } }); onClose(); }}
          className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 cursor-pointer font-medium">
          <Send className="w-4 h-4" />Registrar envio
        </button>
      </div>
    </ModalBase>
  );
}

function ModalAsaas({ cliente, onClose, onGerar }) {
  const [valor, setValor] = useState(cliente.valorAberto > 0 ? cliente.valorAberto.toFixed(2) : '');
  const [vencimento, setVencimento] = useState('');
  const [descricao, setDescricao] = useState(`Cobrança referente ao processo: ${cliente.nome}`);
  const [tipo, setTipo] = useState('boleto');
  return (
    <ModalBase title="Gerar cobrança no Asaas" onClose={onClose}>
      <div className="p-6 space-y-4">
        <div className="bg-indigo-50 border border-indigo-100 rounded-lg px-4 py-3 flex items-start gap-3">
          <CreditCard className="w-4 h-4 text-indigo-500 mt-0.5 shrink-0" />
          <p className="text-xs text-indigo-700"><span className="font-semibold">Simulação local.</span> Ao integrar com a API Asaas, a cobrança será gerada automaticamente.</p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Valor (R$)"><input type="number" step="0.01" min="0" value={valor} onChange={e => setValor(e.target.value)} className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-200" placeholder="0,00" /></Field>
          <Field label="Vencimento"><input type="date" value={vencimento} onChange={e => setVencimento(e.target.value)} className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-200" /></Field>
        </div>
        <Field label="Tipo">
          <div className="flex gap-2">
            {['boleto', 'pix', 'cartao'].map(t => (
              <button key={t} onClick={() => setTipo(t)} className={`flex-1 text-xs px-3 py-2 rounded-lg border cursor-pointer transition-colors ${tipo === t ? 'border-indigo-500 bg-indigo-50 text-indigo-700 font-medium' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}>
                {t === 'cartao' ? 'Cartão' : t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Descrição"><input type="text" value={descricao} onChange={e => setDescricao(e.target.value)} className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-200" /></Field>
      </div>
      <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-3">
        <button onClick={onClose} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer">Cancelar</button>
        <button onClick={() => { onGerar({ tipo: 'asaas_cobranca', texto: `Cobrança gerada (simulado): ${fmtBRL(parseFloat(valor))} via ${tipo} · Venc. ${new Date(vencimento + 'T12:00:00').toLocaleDateString('pt-BR')}`, metadados: { valor: parseFloat(valor), vencimento, tipo, descricao } }); onClose(); }}
          disabled={!valor || !vencimento}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 cursor-pointer font-medium disabled:opacity-40 disabled:cursor-not-allowed">
          <CreditCard className="w-4 h-4" />Gerar (simulado)
        </button>
      </div>
    </ModalBase>
  );
}

function ModalNota({ onClose, onSave }) {
  const [texto, setTexto] = useState('');
  return (
    <ModalBase title="Adicionar nota" onClose={onClose}>
      <div className="p-6"><textarea value={texto} onChange={e => setTexto(e.target.value)} rows={5} placeholder="Observação, compromisso..." autoFocus className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 resize-none" /></div>
      <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-3">
        <button onClick={onClose} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer">Cancelar</button>
        <button onClick={() => { if (texto.trim()) { onSave({ tipo: 'nota', texto: texto.trim() }); onClose(); } }} disabled={!texto.trim()}
          className="px-4 py-2 bg-slate-700 text-white text-sm rounded-lg hover:bg-slate-800 cursor-pointer font-medium disabled:opacity-40 disabled:cursor-not-allowed">Salvar nota</button>
      </div>
    </ModalBase>
  );
}

function ModalTentativa({ onClose, onSave }) {
  const [canal, setCanal] = useState('Ligação');
  const [operador, setOperador] = useState('');
  const [resultado, setResultado] = useState('Não atendeu');
  const [obs, setObs] = useState('');
  return (
    <ModalBase title="Registrar tentativa de contato" onClose={onClose}>
      <div className="p-6 space-y-4">
        <div className="bg-slate-50 border border-slate-100 rounded-lg px-4 py-2.5 text-xs text-slate-500">Tentativa sem conversa real — para quando houve conversa, use <strong>Contato CPC</strong>.</div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Canal"><select value={canal} onChange={e => setCanal(e.target.value)} className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 bg-white"><option>Ligação</option><option>WhatsApp</option><option>E-mail</option><option>Visita</option></select></Field>
          <Field label="Operador"><input type="text" value={operador} onChange={e => setOperador(e.target.value)} placeholder="Nome do operador" className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200" /></Field>
        </div>
        <Field label="Resultado">
          <div className="grid grid-cols-2 gap-2">
            {['Não atendeu', 'Caixa postal', 'Número errado', 'Número inexistente', 'Bloqueado', 'Outro'].map(r => (
              <button key={r} onClick={() => setResultado(r)} className={`text-xs px-3 py-2 rounded-lg border text-left cursor-pointer transition-colors ${resultado === r ? 'border-slate-500 bg-slate-100 text-slate-800 font-medium' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}>{r}</button>
            ))}
          </div>
        </Field>
        <Field label="Observação (opcional)"><input type="text" value={obs} onChange={e => setObs(e.target.value)} placeholder="Ex: ligou de volta, número alterado..." className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200" /></Field>
      </div>
      <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-3">
        <button onClick={onClose} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer">Cancelar</button>
        <button onClick={() => { onSave({ tipo: 'tentativa_contato', texto: `Tentativa via ${canal} — ${resultado}${obs ? ` · ${obs}` : ''}`, metadados: { canal, operador, resultado } }); onClose(); }}
          className="px-4 py-2 bg-slate-700 text-white text-sm rounded-lg hover:bg-slate-800 cursor-pointer font-medium">Registrar tentativa</button>
      </div>
    </ModalBase>
  );
}

function ModalCPC({ onClose, onSave }) {
  const [canal, setCanal] = useState('Ligação');
  const [operador, setOperador] = useState('');
  const [duracao, setDuracao] = useState('');
  const [resumo, setResumo] = useState('');
  return (
    <ModalBase title="Registrar contato com o devedor (CPC)" onClose={onClose}>
      <div className="p-6 space-y-4">
        <div className="bg-blue-50 border border-blue-100 rounded-lg px-4 py-2.5 text-xs text-blue-700"><strong>CPC = Contato com a Pessoa Certa.</strong> Conversa real com o tomador de decisão — equivalente a uma reunião com o decisor no comercial.</div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Canal"><select value={canal} onChange={e => setCanal(e.target.value)} className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 bg-white"><option>Ligação</option><option>WhatsApp</option><option>E-mail</option><option>Visita</option></select></Field>
          <Field label="Operador"><input type="text" value={operador} onChange={e => setOperador(e.target.value)} placeholder="Nome" className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200" /></Field>
          <Field label="Duração (min)"><input type="number" min="0" value={duracao} onChange={e => setDuracao(e.target.value)} placeholder="0" className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200" /></Field>
        </div>
        <Field label="Resumo da conversa *"><textarea value={resumo} onChange={e => setResumo(e.target.value)} rows={4} placeholder="O que foi discutido? Objeções? Próximo passo?" autoFocus className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 resize-none" /></Field>
      </div>
      <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-3">
        <button onClick={onClose} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer">Cancelar</button>
        <button onClick={() => { if (!resumo.trim()) return; onSave({ tipo: 'cpc', texto: `CPC via ${canal}${parseInt(duracao) > 0 ? ` · ${duracao}min` : ''} — ${resumo}`, metadados: { canal, operador, duracao: parseInt(duracao) || 0 } }); onClose(); }} disabled={!resumo.trim()}
          className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 cursor-pointer font-medium disabled:opacity-40 disabled:cursor-not-allowed">Registrar CPC</button>
      </div>
    </ModalBase>
  );
}

function ModalProposta({ cliente, onClose, onSave }) {
  const [valorProposto, setValorProposto] = useState(cliente.valorAberto > 0 ? cliente.valorAberto.toFixed(2) : '');
  const [desconto, setDesconto] = useState('');
  const [forma, setForma] = useState('À vista');
  const [parcelas, setParcelas] = useState('');
  const [obs, setObs] = useState('');
  const vp = parseFloat(valorProposto) || 0;
  const desc = parseFloat(desconto) || 0;
  const valorFinal = vp * (1 - desc / 100);
  return (
    <ModalBase title="Registrar proposta de acordo" onClose={onClose}>
      <div className="p-6 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Valor em aberto (R$)"><input type="number" step="0.01" min="0" value={valorProposto} onChange={e => setValorProposto(e.target.value)} className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-violet-200" placeholder="0,00" /></Field>
          <Field label="Desconto (%)"><input type="number" min="0" max="100" value={desconto} onChange={e => setDesconto(e.target.value)} placeholder="0" className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-violet-200" /></Field>
        </div>
        {vp > 0 && <div className="bg-violet-50 rounded-lg px-4 py-2.5 text-sm"><span className="text-slate-500">Valor final: </span><span className="font-bold text-violet-700">{fmtBRL(valorFinal)}</span></div>}
        <Field label="Forma">
          <div className="flex gap-2">
            {['À vista', 'Parcelado'].map(f => <button key={f} onClick={() => setForma(f)} className={`flex-1 text-sm px-3 py-2 rounded-lg border cursor-pointer transition-colors ${forma === f ? 'border-violet-500 bg-violet-50 text-violet-700 font-medium' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}>{f}</button>)}
          </div>
        </Field>
        {forma === 'Parcelado' && <Field label="Parcelas"><input type="number" min="2" max="60" value={parcelas} onChange={e => setParcelas(e.target.value)} placeholder="Ex: 12" className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-violet-200" /></Field>}
        <Field label="Observação"><input type="text" value={obs} onChange={e => setObs(e.target.value)} placeholder="Condições especiais, prazo de resposta..." className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-violet-200" /></Field>
      </div>
      <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-3">
        <button onClick={onClose} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer">Cancelar</button>
        <button onClick={() => { onSave({ tipo: 'proposta', texto: `Proposta: ${fmtBRL(valorFinal)}${desc > 0 ? ` (desconto ${desc}%)` : ''} · ${forma}${forma === 'Parcelado' && parcelas ? ` em ${parcelas}x` : ''}${obs ? ` · ${obs}` : ''}`, metadados: { valorProposto: vp, desconto: desc, valorFinal, forma, parcelas: parseInt(parcelas) || 1 } }); onClose(); }} disabled={!valorProposto}
          className="px-4 py-2 bg-violet-600 text-white text-sm rounded-lg hover:bg-violet-700 cursor-pointer font-medium disabled:opacity-40 disabled:cursor-not-allowed">Registrar proposta</button>
      </div>
    </ModalBase>
  );
}

function ModalAcordo({ cliente, onClose, onSave }) {
  const [valorAcordado, setValorAcordado] = useState(cliente.valorAberto > 0 ? cliente.valorAberto.toFixed(2) : '');
  const [forma, setForma] = useState('À vista');
  const [parcelas, setParcelas] = useState('');
  const [dataPrimeira, setDataPrimeira] = useState('');
  const [obs, setObs] = useState('');
  return (
    <ModalBase title="Registrar acordo fechado" onClose={onClose}>
      <div className="p-6 space-y-4">
        <div className="bg-amber-50 border border-amber-100 rounded-lg px-4 py-2.5 text-xs text-amber-700"><strong>Acordo fechado.</strong> O status será movido para "Acordo firmado" automaticamente.</div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Valor acordado (R$)"><input type="number" step="0.01" min="0" value={valorAcordado} onChange={e => setValorAcordado(e.target.value)} className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-amber-200" placeholder="0,00" /></Field>
          <Field label="Data da 1ª parcela"><input type="date" value={dataPrimeira} onChange={e => setDataPrimeira(e.target.value)} className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-amber-200" /></Field>
        </div>
        <Field label="Forma"><div className="flex gap-2">{['À vista', 'Parcelado'].map(f => <button key={f} onClick={() => setForma(f)} className={`flex-1 text-sm px-3 py-2 rounded-lg border cursor-pointer transition-colors ${forma === f ? 'border-amber-500 bg-amber-50 text-amber-700 font-medium' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}>{f}</button>)}</div></Field>
        {forma === 'Parcelado' && <Field label="Parcelas"><input type="number" min="2" max="60" value={parcelas} onChange={e => setParcelas(e.target.value)} placeholder="Ex: 12" className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-amber-200" /></Field>}
        <Field label="Observação"><input type="text" value={obs} onChange={e => setObs(e.target.value)} placeholder="Condições, canal de pagamento..." className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-amber-200" /></Field>
      </div>
      <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-3">
        <button onClick={onClose} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer">Cancelar</button>
        <button onClick={() => { onSave({ tipo: 'acordo', texto: `Acordo fechado: ${fmtBRL(parseFloat(valorAcordado) || 0)} · ${forma}${forma === 'Parcelado' && parcelas ? ` em ${parcelas}x` : ''}${dataPrimeira ? ` · 1ª parcela ${new Date(dataPrimeira + 'T12:00:00').toLocaleDateString('pt-BR')}` : ''}${obs ? ` · ${obs}` : ''}`, metadados: { valorAcordado: parseFloat(valorAcordado) || 0, forma, parcelas: parseInt(parcelas) || 1, dataPrimeira } }); onClose(); }} disabled={!valorAcordado}
          className="px-4 py-2 bg-amber-600 text-white text-sm rounded-lg hover:bg-amber-700 cursor-pointer font-medium disabled:opacity-40 disabled:cursor-not-allowed">Confirmar acordo</button>
      </div>
    </ModalBase>
  );
}

function ModalPromessa({ cliente, onClose, onSave }) {
  const [valor, setValor] = useState(cliente.valorAberto > 0 ? cliente.valorAberto.toFixed(2) : '');
  const [dataPrometida, setDataPrometida] = useState('');
  const [obs, setObs] = useState('');
  return (
    <ModalBase title="Registrar promessa de pagamento" onClose={onClose}>
      <div className="p-6 space-y-4">
        <div className="bg-orange-50 border border-orange-100 rounded-lg px-4 py-2.5 text-xs text-orange-700">A promessa alimenta o PPA no Funil Comercial. Monitore se foi efetivada com uma Liquidação.</div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Valor prometido (R$)"><input type="number" step="0.01" min="0" value={valor} onChange={e => setValor(e.target.value)} className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-orange-200" placeholder="0,00" /></Field>
          <Field label="Data prometida"><input type="date" value={dataPrometida} onChange={e => setDataPrometida(e.target.value)} className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-orange-200" /></Field>
        </div>
        <Field label="Observação"><input type="text" value={obs} onChange={e => setObs(e.target.value)} placeholder="Como vai pagar? Qual o canal?" className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-orange-200" /></Field>
      </div>
      <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-3">
        <button onClick={onClose} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer">Cancelar</button>
        <button onClick={() => { onSave({ tipo: 'promessa_pagamento', texto: `Promessa: ${fmtBRL(parseFloat(valor) || 0)} até ${dataPrometida ? new Date(dataPrometida + 'T12:00:00').toLocaleDateString('pt-BR') : 'data a confirmar'}${obs ? ` · ${obs}` : ''}`, metadados: { valorPrometido: parseFloat(valor) || 0, dataPrometida } }); onClose(); }} disabled={!valor}
          className="px-4 py-2 bg-orange-600 text-white text-sm rounded-lg hover:bg-orange-700 cursor-pointer font-medium disabled:opacity-40 disabled:cursor-not-allowed">Registrar promessa</button>
      </div>
    </ModalBase>
  );
}

function ModalLiquidacao({ cliente, onClose, onSave }) {
  const [valor, setValor] = useState(cliente.valorAberto > 0 ? cliente.valorAberto.toFixed(2) : '');
  const [comprovante, setComprovante] = useState('');
  const [obs, setObs] = useState('');
  return (
    <ModalBase title="Confirmar pagamento liquidado" onClose={onClose}>
      <div className="p-6 space-y-4">
        <div className="bg-green-50 border border-green-100 rounded-lg px-4 py-2.5 text-xs text-green-700"><strong>Dinheiro no caixa.</strong> O status será movido para "Liquidado" e computa o PPA no Funil Comercial.</div>
        <Field label="Valor recebido (R$)"><input type="number" step="0.01" min="0" value={valor} onChange={e => setValor(e.target.value)} className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-green-200" placeholder="0,00" /></Field>
        <Field label="Comprovante / Referência (opcional)"><input type="text" value={comprovante} onChange={e => setComprovante(e.target.value)} placeholder="Nº do TED, chave Pix, banco..." className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-green-200" /></Field>
        <Field label="Observação"><input type="text" value={obs} onChange={e => setObs(e.target.value)} placeholder="Parcela, acordo parcial, quitação total..." className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-green-200" /></Field>
      </div>
      <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-3">
        <button onClick={onClose} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer">Cancelar</button>
        <button onClick={() => { onSave({ tipo: 'liquidacao', texto: `Pagamento liquidado: ${fmtBRL(parseFloat(valor) || 0)}${comprovante ? ` · Comp: ${comprovante}` : ''}${obs ? ` · ${obs}` : ''}`, metadados: { valorLiquidado: parseFloat(valor) || 0, comprovante } }); onClose(); }} disabled={!valor}
          className="px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 cursor-pointer font-medium disabled:opacity-40 disabled:cursor-not-allowed">Confirmar liquidação</button>
      </div>
    </ModalBase>
  );
}

function ModalAddCliente({ onClose, onAdd }) {
  const [form, setForm] = useState({ nome: '', documento: '', celular: '', email: '', segmento: 'Outros', responsavel: '', valorAberto: '', diasMaxAtraso: '', prioridade: 'baixa' });
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  return (
    <ModalBase title="Adicionar cliente ao CRM" onClose={onClose}>
      <div className="p-6 space-y-3 max-h-[70vh] overflow-y-auto">
        <Field label="Nome *"><input type="text" value={form.nome} onChange={e => set('nome', e.target.value)} autoFocus className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200" placeholder="Nome completo do cliente" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="CPF / CNPJ"><input type="text" value={form.documento} onChange={e => set('documento', e.target.value)} className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200" placeholder="000.000.000-00" /></Field>
          <Field label="Celular"><input type="text" value={form.celular} onChange={e => set('celular', e.target.value)} className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200" placeholder="(00) 90000-0000" /></Field>
          <Field label="E-mail"><input type="email" value={form.email} onChange={e => set('email', e.target.value)} className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200" placeholder="email@exemplo.com" /></Field>
          <Field label="Segmento"><select value={form.segmento} onChange={e => set('segmento', e.target.value)} className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 bg-white"><option>Bancário</option><option>Agro</option><option>Outros</option></select></Field>
          <Field label="Valor em aberto (R$)"><input type="number" min="0" step="0.01" value={form.valorAberto} onChange={e => set('valorAberto', e.target.value)} className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200" placeholder="0,00" /></Field>
          <Field label="Dias de atraso"><input type="number" min="0" value={form.diasMaxAtraso} onChange={e => set('diasMaxAtraso', e.target.value)} className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200" placeholder="0" /></Field>
          <Field label="Prioridade"><select value={form.prioridade} onChange={e => set('prioridade', e.target.value)} className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 bg-white"><option value="alta">Alta</option><option value="media">Média</option><option value="baixa">Baixa</option></select></Field>
          <Field label="Responsável"><input type="text" value={form.responsavel} onChange={e => set('responsavel', e.target.value)} className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200" placeholder="Nome do cobrador" /></Field>
        </div>
      </div>
      <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-3">
        <button onClick={onClose} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer">Cancelar</button>
        <button onClick={() => { if (!form.nome.trim()) return; onAdd({ ...form, valorAberto: parseFloat(form.valorAberto) || 0, diasMaxAtraso: parseInt(form.diasMaxAtraso) || 0 }); onClose(); }} disabled={!form.nome.trim()}
          className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 cursor-pointer font-medium disabled:opacity-40 disabled:cursor-not-allowed">Adicionar ao CRM</button>
      </div>
    </ModalBase>
  );
}

// ─── Timeline Item ────────────────────────────────────────────────────────────

function TimelineItem({ interacao }) {
  const cfg = INTERACAO_CONFIG[interacao.tipo] ?? INTERACAO_CONFIG.nota;
  const { Icon } = cfg;
  return (
    <div className="flex gap-3 py-4">
      <div className={`w-8 h-8 rounded-full ${cfg.bg} flex items-center justify-center shrink-0 mt-0.5`}>
        <Icon className={`w-3.5 h-3.5 ${cfg.color}`} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className={`text-xs font-semibold ${cfg.color}`}>{cfg.label}</span>
          <span className="text-xs text-slate-400">{timeSince(interacao.data)}</span>
          {interacao.metadados?.operador && <span className="text-xs text-slate-400">· {interacao.metadados.operador}</span>}
        </div>
        <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">{interacao.texto}</p>
      </div>
    </div>
  );
}

// ─── Status Pipeline ──────────────────────────────────────────────────────────

function StatusPipeline({ current, onChange }) {
  const currentIdx = STATUS_ORDER.indexOf(current);
  return (
    <div className="flex items-center gap-1 flex-wrap">
      {STATUS_ORDER.map((s, i) => {
        const cfg = STATUS_CONFIG[s];
        const isCurrent = s === current;
        const isDone = currentIdx > i;
        return (
          <div key={s} className="flex items-center gap-1">
            <button onClick={() => onChange(s)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer border ${isCurrent ? `${cfg.cls} border-current shadow-sm` : isDone ? 'bg-slate-50 text-slate-300 border-slate-100' : 'bg-white text-slate-400 border-slate-200 hover:border-slate-300 hover:text-slate-600'}`}>
              {cfg.label}
            </button>
            {i < STATUS_ORDER.length - 1 && <ChevronRight className="w-3 h-3 text-slate-300 shrink-0" />}
          </div>
        );
      })}
    </div>
  );
}

// ─── Kanban Card ──────────────────────────────────────────────────────────────

function KanbanCard({ cliente, isSelected, onClick, onDragStart, onDragEnd }) {
  const p = PRIO_CONFIG[cliente.prioridade] ?? PRIO_CONFIG.baixa;
  const lastInt = cliente.interacoes[0];
  const intCfg = lastInt ? INTERACAO_CONFIG[lastInt.tipo] : null;

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onClick}
      className={`bg-white rounded-xl border p-3 cursor-pointer hover:shadow-md transition-all select-none group ${
        isSelected ? 'border-blue-400 ring-2 ring-blue-100 shadow-sm' : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      <div className="flex items-start gap-2 mb-2.5">
        <div className={`w-7 h-7 rounded-full ${p.bg} text-white text-xs font-bold flex items-center justify-center shrink-0`}>
          {getInitials(cliente.nome)}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-slate-800 truncate leading-tight">{cliente.nome}</p>
          <p className="text-xs text-slate-400 truncate">{cliente.documento || cliente.celular || cliente.segmento || ''}</p>
        </div>
      </div>

      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-bold text-red-600">{fmtBRL(cliente.valorAberto)}</span>
        {cliente.diasMaxAtraso > 0 && (
          <span className={`text-xs font-semibold px-1.5 py-0.5 rounded-full ${cliente.diasMaxAtraso > 60 ? 'bg-red-100 text-red-700' : cliente.diasMaxAtraso > 30 ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>
            {cliente.diasMaxAtraso}d
          </span>
        )}
      </div>

      <div className="flex items-center justify-between">
        <span className={`text-xs font-medium px-1.5 py-0.5 rounded-full ${p.badgeCls}`}>{p.label.split(' ')[0]}</span>
        {lastInt && intCfg ? (
          <span className={`flex items-center gap-1 text-xs ${intCfg.color}`}>
            <intCfg.Icon className="w-3 h-3" />
            {timeSince(lastInt.data)}
          </span>
        ) : (
          <span className="text-xs text-slate-300">{cliente.interacoes.length} interações</span>
        )}
      </div>
    </div>
  );
}

// ─── Kanban Column ────────────────────────────────────────────────────────────

function KanbanColumn({ status, clients, selectedId, onSelectClient, onDrop }) {
  const cfg = STATUS_CONFIG[status];
  const [isDragOver, setIsDragOver] = useState(false);
  const totalValor = clients.reduce((s, c) => s + c.valorAberto, 0);

  return (
    <div
      className={`w-64 shrink-0 flex flex-col rounded-xl border-2 transition-colors ${isDragOver ? 'border-blue-400 bg-blue-50/60' : 'border-slate-200 bg-slate-50/50'}`}
      onDragOver={e => { e.preventDefault(); setIsDragOver(true); }}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setIsDragOver(false); }}
      onDrop={e => { e.preventDefault(); setIsDragOver(false); onDrop(); }}
    >
      {/* Column header */}
      <div className="px-3 py-3 border-b border-slate-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
            <span className="text-sm font-semibold text-slate-700 leading-tight">{cfg.label}</span>
          </div>
          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${cfg.cls}`}>{clients.length}</span>
        </div>
        <p className="text-xs text-slate-400 mt-1 pl-4">{fmtBRL(totalValor)}</p>
      </div>

      {/* Cards */}
      <div className="flex-1 overflow-y-auto p-2 space-y-2 min-h-[120px]">
        {clients.map(c => (
          <KanbanCard
            key={c.id}
            cliente={c}
            isSelected={c.id === selectedId}
            onClick={() => onSelectClient(c.id)}
            onDragStart={() => {/* handled via ref in parent */}}
            onDragEnd={() => {}}
          />
        ))}
        {clients.length === 0 && (
          <div className={`py-8 text-center text-xs rounded-lg border-2 border-dashed ${isDragOver ? 'border-blue-300 text-blue-400' : 'border-slate-200 text-slate-300'}`}>
            Solte aqui
          </div>
        )}
      </div>
    </div>
  );
}

// ─── WhatsApp Chat Panel ──────────────────────────────────────────────────────

function WAChatPanel({ cliente, mensagens, onSend }) {
  const [texto, setTexto] = useState('');
  const [direcao, setDirecao] = useState('enviada');
  const [showTemplates, setShowTemplates] = useState(false);
  const endRef   = useRef(null);
  const inputRef = useRef(null);

  // Chronological (oldest first) for chat display
  const ordered = useMemo(() =>
    [...mensagens].sort((a, b) => new Date(a.data) - new Date(b.data)),
    [mensagens]
  );

  // Auto-scroll to latest message
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [ordered.length]);

  const handleSend = () => {
    const t = texto.trim();
    if (!t) return;
    onSend({ tipo: 'whatsapp', texto: t, metadados: { direcao, template: null } });
    setTexto('');
    setShowTemplates(false);
    inputRef.current?.focus();
  };

  // Group messages by date for date separators
  const groups = useMemo(() => {
    const result = [];
    let lastDate = null;
    ordered.forEach(m => {
      const date = m.data.slice(0, 10);
      if (date !== lastDate) { result.push({ type: 'separator', date }); lastDate = date; }
      result.push({ type: 'msg', m });
    });
    return result;
  }, [ordered]);

  const fmtSeparator = (iso) => {
    const d = new Date(iso + 'T12:00:00');
    const today = new Date(); today.setHours(0,0,0,0);
    const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
    const dd = new Date(iso + 'T00:00:00');
    if (dd >= today)     return 'Hoje';
    if (dd >= yesterday) return 'Ontem';
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
  };

  return (
    <div className="flex flex-col h-full">
      {/* Status bar */}
      <div className="px-4 py-2.5 bg-green-50 border-b border-green-100 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse shrink-0" />
          <span className="text-xs font-semibold text-green-800 truncate">
            {cliente.celular ? cliente.celular : 'Sem número cadastrado'}
          </span>
        </div>
        <span className="text-xs text-green-600 shrink-0">{ordered.length} mensagem{ordered.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Chat area */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-1" style={{ background: '#efeae2' }}>
        {groups.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full py-12 text-center">
            <MessageCircle className="w-10 h-10 text-slate-300 mb-3" />
            <p className="text-sm text-slate-400 font-medium">Nenhuma mensagem ainda</p>
            <p className="text-xs text-slate-300 mt-1">Use os templates ou escreva abaixo</p>
          </div>
        ) : (
          groups.map((item, i) => {
            if (item.type === 'separator') {
              return (
                <div key={`sep-${item.date}`} className="flex justify-center py-2">
                  <span className="text-xs text-slate-500 bg-white/80 px-3 py-1 rounded-full shadow-sm backdrop-blur-sm">
                    {fmtSeparator(item.date)}
                  </span>
                </div>
              );
            }
            const { m } = item;
            const isEnviada = m.metadados?.direcao !== 'recebida';
            return (
              <div key={m.id} className={`flex ${isEnviada ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[82%] px-3 py-2 shadow-sm text-sm ${
                  isEnviada
                    ? 'bg-[#d9fdd3] rounded-2xl rounded-tr-sm'
                    : 'bg-white rounded-2xl rounded-tl-sm'
                }`}>
                  {m.metadados?.template && (
                    <p className="text-[10px] text-slate-400 mb-1 font-medium uppercase tracking-wide">{m.metadados.template}</p>
                  )}
                  <p className="text-slate-800 whitespace-pre-wrap leading-relaxed break-words">{m.texto}</p>
                  <p className={`text-[10px] mt-1 text-right ${isEnviada ? 'text-green-700/60' : 'text-slate-400'}`}>
                    {new Date(m.data).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                    {isEnviada && <span className="ml-1 text-green-600">✓</span>}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* Templates drawer */}
      {showTemplates && (
        <div className="border-t border-slate-200 bg-white shrink-0">
          <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Templates rápidos</span>
            <button onClick={() => setShowTemplates(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer p-0.5">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="p-2 space-y-1 max-h-44 overflow-y-auto">
            {WA_TEMPLATES.map(t => (
              <button key={t.id}
                onClick={() => {
                  onSend({ tipo: 'whatsapp', texto: t.text(cliente), metadados: { direcao: 'enviada', template: t.label } });
                  setShowTemplates(false);
                }}
                className="w-full text-left text-xs px-3 py-2 rounded-lg hover:bg-green-50 transition-colors cursor-pointer border border-transparent hover:border-green-200">
                <p className="font-semibold text-green-700">{t.label}</p>
                <p className="text-slate-400 truncate mt-0.5">{t.text(cliente).slice(0, 80)}…</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input area */}
      <div className="bg-white border-t border-slate-200 px-3 py-3 shrink-0 space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400 shrink-0">Tipo:</span>
          <div className="flex bg-slate-100 rounded-lg p-0.5 gap-0.5">
            {[
              { v: 'enviada',  label: 'Enviada',  active: 'bg-green-600 text-white' },
              { v: 'recebida', label: 'Recebida', active: 'bg-blue-600 text-white'  },
            ].map(opt => (
              <button key={opt.v} onClick={() => setDirecao(opt.v)}
                className={`text-xs px-2.5 py-1 rounded-md cursor-pointer transition-colors ${direcao === opt.v ? opt.active + ' shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                {opt.label}
              </button>
            ))}
          </div>
          <button onClick={() => setShowTemplates(t => !t)}
            className={`ml-auto flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg border cursor-pointer transition-colors ${showTemplates ? 'border-green-400 bg-green-50 text-green-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}>
            Templates
            <ChevronDown className={`w-3 h-3 transition-transform ${showTemplates ? 'rotate-180' : ''}`} />
          </button>
        </div>
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={texto}
            onChange={e => setTexto(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
            placeholder={direcao === 'enviada' ? 'Escreva uma mensagem… (Enter envia, Shift+Enter = nova linha)' : 'Transcreva a mensagem recebida…'}
            rows={2}
            className="flex-1 text-sm rounded-xl border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-green-200 resize-none leading-relaxed"
          />
          <button onClick={handleSend} disabled={!texto.trim()}
            className={`p-2.5 rounded-xl text-white cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed transition-colors shrink-0 ${direcao === 'enviada' ? 'bg-green-600 hover:bg-green-700' : 'bg-blue-600 hover:bg-blue-700'}`}>
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Cliente Detail Panel (shared between lista and kanban modes) ─────────────

const SITUACAO_STYLE = {
  vencida:    { cls: 'bg-red-100 text-red-700',     label: 'Vencida'    },
  recebida:   { cls: 'bg-green-100 text-green-700', label: 'Recebida'   },
  pendente:   { cls: 'bg-slate-100 text-slate-600', label: 'Pendente'   },
  confirmada: { cls: 'bg-blue-100 text-blue-700',   label: 'Confirmada' },
};

function ClienteDetailPanel({ selected, cobrancasCliente, detailTab, setDetailTab, onUpdateCliente, onRemoveCliente, onOpenModal, onSendInteracao, onClose }) {
  if (!selected) return null;
  const p = PRIO_CONFIG[selected.prioridade] ?? PRIO_CONFIG.baixa;
  const waMensagens = useMemo(() =>
    selected.interacoes.filter(i => i.tipo === 'whatsapp'),
    [selected.interacoes]
  );

  const handleRemove = () => {
    if (!confirm(`Remover "${selected.nome}" do CRM?`)) return;
    onRemoveCliente(selected.id);
    onClose();
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-5 py-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0 ${p.bg}`}>
              {getInitials(selected.nome)}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 leading-tight truncate">{selected.nome}</h2>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                {selected.documento && <span className="text-xs text-slate-400">{selected.documento}</span>}
                {selected.segmento && <span className="text-xs text-slate-400">{selected.segmento}</span>}
                {selected.celular && <span className="flex items-center gap-1 text-xs text-slate-500"><Phone className="w-3 h-3" />{selected.celular}</span>}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${p.badgeCls}`}>{p.label}</span>
            <button onClick={handleRemove} title="Remover do CRM" className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
            {onClose && <button onClick={onClose} className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg cursor-pointer"><X className="w-3.5 h-3.5" /></button>}
          </div>
        </div>
        <div className="mt-3 overflow-x-auto">
          <StatusPipeline current={selected.status} onChange={s => onUpdateCliente(selected.id, { status: s })} />
        </div>
      </div>

      {/* KPI strip */}
      <div className="bg-white border-b border-slate-100 px-5 py-2.5 flex items-center gap-4 overflow-x-auto">
        {[
          { label: 'Vencido',         value: fmtBRL(selected.valorAberto), cls: 'text-red-600 font-bold' },
          { label: 'Atraso',          value: selected.diasMaxAtraso > 0 ? `${selected.diasMaxAtraso}d` : '—', cls: `font-bold ${selected.diasMaxAtraso > 60 ? 'text-red-600' : selected.diasMaxAtraso > 30 ? 'text-amber-600' : 'text-slate-700'}` },
          { label: 'Interações',      value: selected.interacoes.length, cls: 'font-semibold text-slate-700' },
          { label: 'Último contato',  value: selected.interacoes[0] ? timeSince(selected.interacoes[0].data) : 'Nenhum', cls: 'font-medium text-slate-700 text-xs' },
        ].map((k, i, arr) => (
          <div key={k.label} className="flex items-center gap-4 shrink-0">
            <div><p className="text-xs text-slate-400">{k.label}</p><p className={`text-sm ${k.cls}`}>{k.value}</p></div>
            {i < arr.length - 1 && <div className="w-px h-6 bg-slate-100" />}
          </div>
        ))}
      </div>

      {/* Action buttons */}
      <div className="bg-white border-b border-slate-100 px-5 py-2.5 space-y-1.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs font-semibold text-slate-400 uppercase w-14 shrink-0">Esforço</span>
          <button onClick={() => onOpenModal('tentativa')} className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-100 text-slate-700 text-xs rounded-lg hover:bg-slate-200 cursor-pointer"><PhoneMissed className="w-3.5 h-3.5" />Tentativa</button>
          <button onClick={() => onOpenModal('cpc')} className="flex items-center gap-1.5 px-2.5 py-1.5 bg-blue-100 text-blue-700 text-xs rounded-lg hover:bg-blue-200 cursor-pointer"><PhoneCall className="w-3.5 h-3.5" />CPC</button>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs font-semibold text-slate-400 uppercase w-14 shrink-0">Resultado</span>
          <button onClick={() => onOpenModal('proposta')} className="flex items-center gap-1.5 px-2.5 py-1.5 bg-violet-100 text-violet-700 text-xs rounded-lg hover:bg-violet-200 cursor-pointer"><HandCoins className="w-3.5 h-3.5" />Proposta</button>
          <button onClick={() => onOpenModal('acordo')} className="flex items-center gap-1.5 px-2.5 py-1.5 bg-amber-100 text-amber-700 text-xs rounded-lg hover:bg-amber-200 cursor-pointer"><BadgeCheck className="w-3.5 h-3.5" />Acordo</button>
          <button onClick={() => onOpenModal('promessa')} className="flex items-center gap-1.5 px-2.5 py-1.5 bg-orange-100 text-orange-700 text-xs rounded-lg hover:bg-orange-200 cursor-pointer"><CalendarClock className="w-3.5 h-3.5" />Promessa</button>
          <button onClick={() => onOpenModal('liquidacao')} className="flex items-center gap-1.5 px-2.5 py-1.5 bg-green-100 text-green-700 text-xs rounded-lg hover:bg-green-200 cursor-pointer"><Banknote className="w-3.5 h-3.5" />Liquidação</button>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs font-semibold text-slate-400 uppercase w-14 shrink-0">Ferramentas</span>
          <button onClick={() => onOpenModal('whatsapp')} className="flex items-center gap-1.5 px-2.5 py-1.5 bg-green-600 text-white text-xs rounded-lg hover:bg-green-700 cursor-pointer"><MessageCircle className="w-3.5 h-3.5" />WhatsApp</button>
          <button onClick={() => onOpenModal('asaas')} className="flex items-center gap-1.5 px-2.5 py-1.5 bg-indigo-600 text-white text-xs rounded-lg hover:bg-indigo-700 cursor-pointer"><CreditCard className="w-3.5 h-3.5" />Asaas</button>
          <button onClick={() => onOpenModal('nota')} className="flex items-center gap-1.5 px-2.5 py-1.5 border border-slate-200 text-slate-600 text-xs rounded-lg hover:bg-slate-50 cursor-pointer"><FileText className="w-3.5 h-3.5" />Nota</button>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border-b border-slate-100 px-5 flex overflow-x-auto">
        {[
          { id: 'timeline',  label: `Timeline (${selected.interacoes.length})` },
          { id: 'whatsapp',  label: `WhatsApp${waMensagens.length > 0 ? ` (${waMensagens.length})` : ''}` },
          { id: 'cobrancas', label: `Cobranças (${cobrancasCliente.length})` },
        ].map(t => (
          <button key={t.id} onClick={() => setDetailTab(t.id)}
            className={`px-4 py-3 text-sm font-medium border-b-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              detailTab === t.id
                ? t.id === 'whatsapp' ? 'border-green-500 text-green-600' : 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {detailTab === 'whatsapp' ? (
        <div className="flex-1 overflow-hidden flex flex-col">
          <WAChatPanel
            cliente={selected}
            mensagens={waMensagens}
            onSend={onSendInteracao}
          />
        </div>
      ) : (
      <div className="flex-1 overflow-y-auto px-5 py-3">
        {detailTab === 'timeline' && (
          selected.interacoes.length === 0 ? (
            <div className="py-12 text-center"><Clock className="w-10 h-10 text-slate-200 mx-auto mb-3" /><p className="text-sm text-slate-400">Nenhuma interação ainda.</p></div>
          ) : (
            <div className="divide-y divide-slate-100">{selected.interacoes.map(int => <TimelineItem key={int.id} interacao={int} />)}</div>
          )
        )}
        {detailTab === 'cobrancas' && (
          cobrancasCliente.length === 0 ? (
            <div className="py-12 text-center"><DollarSign className="w-10 h-10 text-slate-200 mx-auto mb-3" /><p className="text-sm text-slate-400">Nenhuma cobrança na planilha para este cliente.</p></div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-100 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>
                    <th className="py-2.5 px-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Situação</th>
                    <th className="py-2.5 px-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">Valor</th>
                    <th className="py-2.5 px-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Vencimento</th>
                    <th className="py-2.5 px-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">Atraso</th>
                  </tr>
                </thead>
                <tbody>
                  {cobrancasCliente.map((r, i) => {
                    const s = SITUACAO_STYLE[r.situacao] ?? { cls: 'bg-slate-100 text-slate-600', label: r.situacao };
                    return (
                      <tr key={i} className="border-b border-slate-50 hover:bg-slate-50/60">
                        <td className="py-2 px-4"><span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${s.cls}`}>{s.label}</span></td>
                        <td className="py-2 px-3 text-right font-semibold text-slate-800">{fmtBRL(r.valor)}</td>
                        <td className="py-2 px-3 text-slate-600 text-xs">{r.vencimentoOriginal ? fmtDate(r.vencimentoOriginal) : r.vencimento ? fmtDate(r.vencimento) : '—'}</td>
                        <td className="py-2 px-3 text-right">{r.diasAtraso > 0 ? <span className={`text-xs font-semibold ${r.diasAtraso > 60 ? 'text-red-600' : r.diasAtraso > 30 ? 'text-amber-600' : 'text-slate-500'}`}>{r.diasAtraso}d</span> : <span className="text-xs text-slate-300">—</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>
      )}
    </div>
  );
}

// ─── Lista Client Card ────────────────────────────────────────────────────────

function ClienteListaCard({ cliente, isSelected, onClick }) {
  const s = STATUS_CONFIG[cliente.status] ?? STATUS_CONFIG.aguardando;
  const p = PRIO_CONFIG[cliente.prioridade] ?? PRIO_CONFIG.baixa;
  const lastInt = cliente.interacoes[0];
  return (
    <button onClick={onClick}
      className={`w-full text-left px-4 py-3.5 border-b border-slate-100 hover:bg-blue-50/40 transition-colors cursor-pointer ${isSelected ? 'bg-blue-50 border-l-[3px] border-l-blue-500' : 'border-l-[3px] border-l-transparent'}`}>
      <div className="flex items-start gap-3">
        <div className={`w-9 h-9 rounded-full ${p.bg} flex items-center justify-center text-white text-xs font-bold shrink-0 select-none`}>{getInitials(cliente.nome)}</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-1">
            <p className="text-sm font-semibold text-slate-800 truncate leading-tight">{cliente.nome}</p>
            <span className={`text-xs font-medium px-1.5 py-0.5 rounded-full shrink-0 ${s.cls}`}>{s.label === 'Aguardando contato' ? 'Aguardando' : s.label}</span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5 truncate">{cliente.documento || cliente.celular || 'Sem contato'}</p>
          <div className="flex items-center gap-3 mt-1.5">
            <span className="text-xs font-bold text-red-600">{fmtBRL(cliente.valorAberto)}</span>
            {cliente.diasMaxAtraso > 0 && <span className={`text-xs ${cliente.diasMaxAtraso > 60 ? 'text-red-500' : cliente.diasMaxAtraso > 30 ? 'text-amber-500' : 'text-slate-400'}`}>{cliente.diasMaxAtraso}d atraso</span>}
          </div>
          <p className="text-xs text-slate-400 mt-1">{lastInt ? `Último contato: ${timeSince(lastInt.data)}` : 'Sem interações'}</p>
        </div>
      </div>
    </button>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function CRMPage({ clientes, rows = [], onAddCliente, onUpdateCliente, onRemoveCliente, onAddInteracao, openClienteId = null }) {
  const [viewMode, setViewMode]       = useState('lista'); // 'lista' | 'kanban'
  const [selectedId, setSelectedId]   = useState(openClienteId);
  const [search, setSearch]           = useState('');
  const [filterStatus, setFilterStatus]     = useState('todos');
  const [filterPriority, setFilterPriority] = useState('todos');
  const [modal, setModal]             = useState(null);
  const [detailTab, setDetailTab]     = useState('timeline');
  const dragIdRef                     = useRef(null);

  useEffect(() => {
    if (openClienteId) { setSelectedId(openClienteId); setDetailTab('timeline'); }
  }, [openClienteId]);

  const filtered = useMemo(() =>
    clientes
      .filter(c => {
        if (viewMode === 'lista' && filterStatus !== 'todos' && c.status !== filterStatus) return false;
        if (filterPriority !== 'todos' && c.prioridade !== filterPriority) return false;
        if (search) {
          const s = search.toLowerCase();
          return c.nome.toLowerCase().includes(s) || c.documento?.includes(s) || c.celular?.includes(s);
        }
        return true;
      })
      .sort((a, b) => { const pOrd = { alta: 0, media: 1, baixa: 2 }; const pd = (pOrd[a.prioridade] ?? 2) - (pOrd[b.prioridade] ?? 2); return pd !== 0 ? pd : b.valorAberto - a.valorAberto; }),
  [clientes, filterStatus, filterPriority, search, viewMode]);

  // Kanban: split by status
  const byStatus = useMemo(() => {
    const result = { aguardando: [], em_negociacao: [], acordo_firmado: [], liquidado: [] };
    filtered.forEach(c => { if (result[c.status]) result[c.status].push(c); });
    return result;
  }, [filtered]);

  const selected = clientes.find(c => c.id === selectedId) ?? null;

  const cobrancasCliente = useMemo(() => {
    if (!selected) return [];
    return rows.filter(r => (r.nome || r.documento || 'Desconhecido') === selected.nome)
      .sort((a, b) => { const order = { vencida: 0, pendente: 1, confirmada: 2, recebida: 3 }; return (order[a.situacao] ?? 9) - (order[b.situacao] ?? 9); });
  }, [rows, selected]);

  const kpis = useMemo(() => ({
    total: clientes.length,
    aguardando: clientes.filter(c => c.status === 'aguardando').length,
    em_negociacao: clientes.filter(c => c.status === 'em_negociacao').length,
    acordo_firmado: clientes.filter(c => c.status === 'acordo_firmado').length,
    liquidado: clientes.filter(c => c.status === 'liquidado').length,
    valorTotal: clientes.filter(c => c.status !== 'liquidado').reduce((s, c) => s + c.valorAberto, 0),
  }), [clientes]);

  const handleInteracao = (interacao) => {
    if (!selected) return;
    onAddInteracao(selected.id, interacao);
    if (interacao.tipo === 'acordo')    onUpdateCliente(selected.id, { status: 'acordo_firmado' });
    if (interacao.tipo === 'liquidacao') onUpdateCliente(selected.id, { status: 'liquidado' });
  };

  const handleKanbanDrop = (targetStatus) => {
    if (dragIdRef.current) {
      onUpdateCliente(dragIdRef.current, { status: targetStatus });
      dragIdRef.current = null;
    }
  };

  // View toggle button
  const ViewToggle = () => (
    <div className="flex bg-slate-100 rounded-lg p-0.5 gap-0.5">
      <button onClick={() => setViewMode('lista')} title="Visão lista"
        className={`p-1.5 rounded-md cursor-pointer transition-colors ${viewMode === 'lista' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
        <LayoutList className="w-4 h-4" />
      </button>
      <button onClick={() => setViewMode('kanban')} title="Visão kanban"
        className={`p-1.5 rounded-md cursor-pointer transition-colors ${viewMode === 'kanban' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
        <Columns3 className="w-4 h-4" />
      </button>
    </div>
  );

  const STATUS_FILTERS = [
    { key: 'todos',          label: `Todos (${kpis.total})`                },
    { key: 'aguardando',     label: `Aguardando (${kpis.aguardando})`      },
    { key: 'em_negociacao',  label: `Negociação (${kpis.em_negociacao})`   },
    { key: 'acordo_firmado', label: `Acordo (${kpis.acordo_firmado})`      },
    { key: 'liquidado',      label: `Liquidado (${kpis.liquidado})`        },
  ];

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-1 flex-col h-full overflow-hidden">

      {/* ── Top bar (kanban mode) ──────────────────────────────────────────── */}
      {viewMode === 'kanban' && (
        <div className="bg-white border-b border-slate-200 px-5 py-3 flex items-center gap-3 shrink-0">
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-800 leading-tight">CRM de Cobrança</p>
            <p className="text-xs text-slate-400">{kpis.total} clientes · {fmtBRL(kpis.valorTotal)} em aberto</p>
          </div>
          <div className="flex items-center gap-2 ml-auto flex-wrap">
            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input type="text" placeholder="Buscar..." value={search} onChange={e => setSearch(e.target.value)}
                className="pl-7 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-blue-200 w-36" />
            </div>
            {/* Priority filter */}
            <select value={filterPriority} onChange={e => setFilterPriority(e.target.value)}
              className="text-xs rounded-lg border border-slate-200 px-2 py-1.5 outline-none focus:ring-2 focus:ring-blue-200 bg-white">
              <option value="todos">Todas prioridades</option>
              <option value="alta">Alta</option>
              <option value="media">Média</option>
              <option value="baixa">Baixa</option>
            </select>
            <ViewToggle />
            <button onClick={() => setModal('addCliente')}
              className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white text-xs rounded-lg hover:bg-blue-700 cursor-pointer font-medium">
              <Plus className="w-3.5 h-3.5" />Adicionar
            </button>
          </div>
        </div>
      )}

      {/* ── Main content ───────────────────────────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── LISTA MODE ─────────────────────────────────────────────────── */}
        {viewMode === 'lista' && (
          <>
            {/* Left panel */}
            <aside className="w-80 shrink-0 flex flex-col border-r border-slate-200 bg-white overflow-hidden">
              <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-slate-800 leading-tight">CRM de Cobrança</h2>
                  <p className="text-xs text-slate-400 truncate">{kpis.total} clientes · {fmtBRL(kpis.valorTotal)}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <ViewToggle />
                  <button onClick={() => setModal('addCliente')} className="flex items-center gap-1 px-2.5 py-1.5 bg-blue-600 text-white text-xs rounded-lg hover:bg-blue-700 cursor-pointer font-medium">
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="px-3 py-2 border-b border-slate-100 flex gap-1.5 flex-wrap">
                {STATUS_FILTERS.map(f => (
                  <button key={f.key} onClick={() => setFilterStatus(f.key)}
                    className={`text-xs px-2 py-1 rounded-full cursor-pointer whitespace-nowrap transition-colors ${filterStatus === f.key ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="px-3 py-2 border-b border-slate-100 flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input type="text" placeholder="Buscar..." value={search} onChange={e => setSearch(e.target.value)}
                    className="w-full pl-7 pr-2 py-1.5 text-xs rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-blue-200" />
                </div>
                <select value={filterPriority} onChange={e => setFilterPriority(e.target.value)}
                  className="text-xs rounded-lg border border-slate-200 px-2 py-1.5 outline-none focus:ring-2 focus:ring-blue-200 bg-white">
                  <option value="todos">Todas</option>
                  <option value="alta">Alta</option>
                  <option value="media">Média</option>
                  <option value="baixa">Baixa</option>
                </select>
              </div>

              <div className="flex-1 overflow-y-auto">
                {filtered.length === 0 ? (
                  <div className="py-16 text-center px-6">
                    <User className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                    <p className="text-sm text-slate-400">{clientes.length === 0 ? 'Nenhum cliente no CRM.' : 'Nenhum resultado.'}</p>
                    {clientes.length === 0 && <p className="text-xs text-slate-300 mt-1.5">Use "+" ou o ícone no Ranking de Cobrança.</p>}
                  </div>
                ) : (
                  filtered.map(c => (
                    <ClienteListaCard key={c.id} cliente={c} isSelected={c.id === selectedId}
                      onClick={() => { setSelectedId(c.id); setDetailTab('timeline'); }} />
                  ))
                )}
              </div>
            </aside>

            {/* Right: detail panel */}
            {selected ? (
              <ClienteDetailPanel
                selected={selected}
                cobrancasCliente={cobrancasCliente}
                detailTab={detailTab}
                setDetailTab={setDetailTab}
                onUpdateCliente={onUpdateCliente}
                onRemoveCliente={onRemoveCliente}
                onOpenModal={setModal}
                onSendInteracao={handleInteracao}
                onClose={() => setSelectedId(null)}
              />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-slate-50">
                <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-4">
                  <User className="w-7 h-7 text-slate-300" />
                </div>
                <p className="text-base font-medium text-slate-400">Selecione um cliente</p>
                <p className="text-sm text-slate-300 mt-1">para ver histórico e ações</p>
              </div>
            )}
          </>
        )}

        {/* ── KANBAN MODE ────────────────────────────────────────────────── */}
        {viewMode === 'kanban' && (
          <>
            {/* Board */}
            <div className="flex-1 overflow-x-auto overflow-y-hidden p-4">
              <div className="flex gap-4 h-full"
                   onDragStart={e => {
                     // find closest kanban card and get its data-id
                     const card = e.target.closest('[data-cliente-id]');
                     if (card) dragIdRef.current = card.dataset.clienteId;
                   }}>
                {STATUS_ORDER.map(status => (
                  <div key={status} data-status={status}
                    className={`w-64 shrink-0 flex flex-col rounded-xl border-2 transition-colors`}
                    style={{ /* highlight applied via KanbanColumn */ }}
                  >
                    <KanbanColumnWrapper
                      status={status}
                      clients={byStatus[status] ?? []}
                      selectedId={selectedId}
                      onSelectClient={(id) => { setSelectedId(id); setDetailTab('timeline'); }}
                      onDrop={() => handleKanbanDrop(status)}
                      dragIdRef={dragIdRef}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Detail drawer (right side) */}
            {selected && (
              <div className="w-[440px] shrink-0 flex flex-col border-l border-slate-200 overflow-hidden">
                <ClienteDetailPanel
                  selected={selected}
                  cobrancasCliente={cobrancasCliente}
                  detailTab={detailTab}
                  setDetailTab={setDetailTab}
                  onUpdateCliente={onUpdateCliente}
                  onRemoveCliente={onRemoveCliente}
                  onOpenModal={setModal}
                  onSendInteracao={handleInteracao}
                  onClose={() => setSelectedId(null)}
                />
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Modais ─────────────────────────────────────────────────────────── */}
      {modal === 'tentativa'  && <ModalTentativa  onClose={() => setModal(null)} onSave={handleInteracao} />}
      {modal === 'cpc'        && <ModalCPC         onClose={() => setModal(null)} onSave={handleInteracao} />}
      {modal === 'proposta'   && selected && <ModalProposta   cliente={selected} onClose={() => setModal(null)} onSave={handleInteracao} />}
      {modal === 'acordo'     && selected && <ModalAcordo     cliente={selected} onClose={() => setModal(null)} onSave={handleInteracao} />}
      {modal === 'promessa'   && selected && <ModalPromessa   cliente={selected} onClose={() => setModal(null)} onSave={handleInteracao} />}
      {modal === 'liquidacao' && selected && <ModalLiquidacao cliente={selected} onClose={() => setModal(null)} onSave={handleInteracao} />}
      {modal === 'whatsapp'   && selected && <ModalWhatsApp   cliente={selected} onClose={() => setModal(null)} onSend={handleInteracao} />}
      {modal === 'asaas'      && selected && <ModalAsaas      cliente={selected} onClose={() => setModal(null)} onGerar={handleInteracao} />}
      {modal === 'nota'       && <ModalNota onClose={() => setModal(null)} onSave={handleInteracao} />}
      {modal === 'addCliente' && (
        <ModalAddCliente onClose={() => setModal(null)}
          onAdd={(data) => { const id = onAddCliente(data); setSelectedId(id); setDetailTab('timeline'); }} />
      )}
    </div>
  );
}

// Wrapper to give KanbanColumn drag support with the ref pattern
function KanbanColumnWrapper({ status, clients, selectedId, onSelectClient, onDrop, dragIdRef }) {
  const cfg = STATUS_CONFIG[status];
  const [isDragOver, setIsDragOver] = useState(false);
  const totalValor = clients.reduce((s, c) => s + c.valorAberto, 0);
  const p = PRIO_CONFIG;

  return (
    <div className={`flex flex-col h-full rounded-xl border-2 transition-colors w-64 shrink-0 ${isDragOver ? 'border-blue-400 bg-blue-50/60' : 'border-slate-200 bg-slate-50/50'}`}
      onDragOver={e => { e.preventDefault(); setIsDragOver(true); }}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setIsDragOver(false); }}
      onDrop={e => { e.preventDefault(); setIsDragOver(false); onDrop(); }}>

      {/* Header */}
      <div className="px-3 py-3 border-b border-slate-200 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
            <span className="text-sm font-semibold text-slate-700 leading-tight">{cfg.label}</span>
          </div>
          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${cfg.cls}`}>{clients.length}</span>
        </div>
        <p className="text-xs text-slate-400 mt-1 pl-4">{fmtBRL(totalValor)}</p>
      </div>

      {/* Cards */}
      <div className="flex-1 overflow-y-auto p-2 space-y-2 min-h-[80px]">
        {clients.map(c => {
          const pr = p[c.prioridade] ?? p.baixa;
          const lastInt = c.interacoes[0];
          const intCfg = lastInt ? INTERACAO_CONFIG[lastInt.tipo] : null;
          return (
            <div key={c.id} data-cliente-id={c.id} draggable
              onDragStart={() => { dragIdRef.current = c.id; }}
              onDragEnd={() => {}}
              onClick={() => onSelectClient(c.id)}
              className={`bg-white rounded-xl border p-3 cursor-pointer hover:shadow-md transition-all select-none ${selectedId === c.id ? 'border-blue-400 ring-2 ring-blue-100 shadow-sm' : 'border-slate-200 hover:border-slate-300'}`}>
              <div className="flex items-start gap-2 mb-2">
                <div className={`w-7 h-7 rounded-full ${pr.bg} text-white text-xs font-bold flex items-center justify-center shrink-0`}>{getInitials(c.nome)}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-800 truncate leading-tight">{c.nome}</p>
                  <p className="text-xs text-slate-400 truncate">{c.documento || c.celular || ''}</p>
                </div>
              </div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm font-bold text-red-600">{fmtBRL(c.valorAberto)}</span>
                {c.diasMaxAtraso > 0 && (
                  <span className={`text-xs font-semibold px-1.5 py-0.5 rounded-full ${c.diasMaxAtraso > 60 ? 'bg-red-100 text-red-700' : c.diasMaxAtraso > 30 ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>{c.diasMaxAtraso}d</span>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span className={`text-xs font-medium px-1.5 py-0.5 rounded-full ${pr.badgeCls}`}>{pr.label.split(' ')[0]}</span>
                {intCfg ? (
                  <span className={`flex items-center gap-1 text-xs ${intCfg.color}`}>
                    <intCfg.Icon className="w-3 h-3" />{timeSince(lastInt.data)}
                  </span>
                ) : (
                  <span className="text-xs text-slate-300">{c.interacoes.length} int.</span>
                )}
              </div>
            </div>
          );
        })}
        {clients.length === 0 && (
          <div className={`py-8 text-center text-xs rounded-xl border-2 border-dashed transition-colors ${isDragOver ? 'border-blue-300 text-blue-400 bg-blue-50' : 'border-slate-200 text-slate-300'}`}>
            {isDragOver ? 'Solte aqui' : 'Arraste um cliente'}
          </div>
        )}
      </div>
    </div>
  );
}

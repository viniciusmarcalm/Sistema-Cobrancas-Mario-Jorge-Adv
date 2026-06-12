import { useState, useMemo } from 'react';
import {
  Target, ChevronDown, ChevronUp, Search, UserCheck,
} from 'lucide-react';
import { fmtBRL, fmtPct } from '../utils/formatters';
import TooltipInfo from './TooltipInfo';
import { computePerfilInadimplencia } from '../utils/dataProcessor';

const PERFIL_CONFIG = {
  adimplente:          { label: 'Adimplente',            color: 'bg-green-100 text-green-700',    bar: '#16a34a', dot: 'bg-green-500'   },
  inadimplente_inicio: { label: 'Inadimplente desde 1ª', color: 'bg-red-100 text-red-700',        bar: '#dc2626', dot: 'bg-red-500'     },
  quebrou:             { label: 'Quebrou após N parc.',   color: 'bg-orange-100 text-orange-700',  bar: '#ea580c', dot: 'bg-orange-500'  },
  misto:               { label: 'Padrão misto',           color: 'bg-blue-100 text-blue-700',     bar: '#2563eb', dot: 'bg-blue-500'    },
};

/* ── Componente principal ───────────────────────────────────────────────── */
export default function EficienciaCobranca({ rows = [] }) {
  const [segmento, setSegmento] = useState('Todos');

  const [clientSearch,     setClientSearch]     = useState('');
  const [perfilFiltro,     setPerfilFiltro]     = useState('Todos');
  const [expandedClientes, setExpandedClientes] = useState({});
  const [clientSort,       setClientSort]       = useState({ field: 'totalParcelas', asc: false });

  const perfilSegRows = useMemo(() =>
    segmento !== 'Todos' ? rows.filter(r => r.segmento === segmento) : rows,
  [rows, segmento]);

  const allPerfis = useMemo(() => computePerfilInadimplencia(perfilSegRows), [perfilSegRows]);

  const perfisFiltered = useMemo(() => {
    let r = [...allPerfis];
    if (clientSearch) r = r.filter(c => c.nome.toLowerCase().includes(clientSearch.toLowerCase()));
    if (perfilFiltro !== 'Todos') r = r.filter(c => c.perfil === perfilFiltro);
    return r.sort((a, b) => {
      const va = a[clientSort.field] ?? 0;
      const vb = b[clientSort.field] ?? 0;
      if (typeof va === 'string') return clientSort.asc ? va.localeCompare(vb) : vb.localeCompare(va);
      return clientSort.asc ? va - vb : vb - va;
    });
  }, [allPerfis, clientSearch, perfilFiltro, clientSort]);

  const kpis = useMemo(() => {
    const total       = perfisFiltered.length;
    const adimplentes = perfisFiltered.filter(c => c.perfil === 'adimplente').length;
    const comQuebra   = perfisFiltered.filter(c => c.primeiraVencida !== null);
    const mediaQuebra = comQuebra.length > 0
      ? comQuebra.reduce((s, c) => s + c.primeiraVencida, 0) / comQuebra.length
      : null;
    return { total, adimplentes, inadimplentes: total - adimplentes, mediaQuebra };
  }, [perfisFiltered]);

  const toggleCliente    = (nome) => setExpandedClientes(prev => ({ ...prev, [nome]: !prev[nome] }));
  const handleClientSort = (field) => setClientSort(prev => ({ field, asc: prev.field === field ? !prev.asc : false }));

  if (!rows.length) {
    return <div className="card py-16 text-center text-slate-400">Nenhum dado disponível.</div>;
  }

  return (
    <div className="space-y-6">

      {/* ── Filtros ── */}
      <div className="card flex flex-wrap gap-3 items-center justify-between">
        <div className="flex items-center gap-2">
          <Target className="w-5 h-5 text-slate-500" />
          <h2 className="text-base font-semibold text-slate-800">Eficiência da Cobrança</h2>
          <TooltipInfo text="Analisa o comportamento de pagamento de cada cliente ao longo das parcelas — identificando padrões, pontos de ruptura e perfis de inadimplência." />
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
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar cliente…"
              value={clientSearch}
              onChange={e => setClientSearch(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-sm rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-blue-200 w-48"
            />
          </div>
          <select
            value={perfilFiltro}
            onChange={e => setPerfilFiltro(e.target.value)}
            className="text-sm rounded-lg border border-slate-200 px-3 py-1.5 outline-none focus:ring-2 focus:ring-blue-200 bg-white"
          >
            <option value="Todos">Todos os perfis</option>
            <option value="adimplente">Adimplente</option>
            <option value="inadimplente_inicio">Inadimplente desde a 1ª</option>
            <option value="quebrou">Quebrou após N parcelas</option>
            <option value="misto">Padrão misto</option>
          </select>
          <span className="text-xs text-slate-400">{perfisFiltered.length} clientes</span>
        </div>
      </div>

      {/* ── KPI cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card border-l-4 border-l-slate-300">
          <div className="flex items-center gap-1 mb-2">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Clientes Analisados</p>
            <TooltipInfo text="Total de clientes únicos identificados pela coluna 'Nome' (ou 'Documento' como fallback). Cada cliente agrupa todas as suas cobranças em ordem cronológica pelo Vencimento Original." />
          </div>
          <p className="text-xl font-bold text-slate-800">{kpis.total}</p>
          <p className="text-xs text-slate-400 mt-1">com histórico de cobranças</p>
        </div>
        <div className="card border-l-4 border-l-green-500">
          <div className="flex items-center gap-1 mb-2">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Adimplentes</p>
            <TooltipInfo text="Clientes em que 100% das parcelas têm Situação = 'Recebida'. Fórmula: clientes onde countVencidas = 0. % = Adimplentes ÷ Total de clientes analisados × 100." />
          </div>
          <p className="text-xl font-bold text-green-700">{kpis.adimplentes}</p>
          <p className="text-xs text-slate-400 mt-1">
            {kpis.total > 0 ? fmtPct((kpis.adimplentes / kpis.total) * 100) : '—'} do total
          </p>
        </div>
        <div className="card border-l-4 border-l-red-500">
          <div className="flex items-center gap-1 mb-2">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Com Inadimplência</p>
            <TooltipInfo text="Clientes com ao menos uma parcela com Situação = 'Vencida'. Inclui perfis: 'Inadimplente desde a 1ª', 'Quebrou após N parcelas' e 'Padrão misto'. % = Com Inadimplência ÷ Total × 100." />
          </div>
          <p className="text-xl font-bold text-red-700">{kpis.inadimplentes}</p>
          <p className="text-xs text-slate-400 mt-1">
            {kpis.total > 0 ? fmtPct((kpis.inadimplentes / kpis.total) * 100) : '—'} do total
          </p>
        </div>
        <div className="card border-l-4 border-l-amber-500">
          <div className="flex items-center gap-1 mb-2">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Parcela Média de Quebra</p>
            <TooltipInfo text="Média aritmética da primeira parcela vencida de cada cliente inadimplente. Parcelas ordenadas por Vencimento Original. Ex.: 3ª parcela = clientes tendem a parar de pagar logo no início do compromisso. Fórmula: Σ(primeira parcela vencida) ÷ total de clientes inadimplentes." />
          </div>
          {kpis.mediaQuebra !== null ? (
            <>
              <p className="text-xl font-bold text-amber-700">{kpis.mediaQuebra.toFixed(1)}ª</p>
              <p className="text-xs text-slate-400 mt-1">parcela média de quebra</p>
            </>
          ) : (
            <p className="text-sm text-slate-400 mt-1">Sem inadimplentes</p>
          )}
        </div>
      </div>

      {/* ── Perfil de Inadimplência por Cliente ── */}
      <div className="border-t-2 border-slate-200 pt-6">
        <div className="flex items-center gap-2 mb-1">
          <UserCheck className="w-5 h-5 text-slate-500" />
          <h2 className="text-base font-semibold text-slate-800">Perfil de Inadimplência por Cliente</h2>
          <TooltipInfo text="Ordena todas as cobranças de cada cliente cronologicamente por Vencimento Original, formando uma sequência de parcelas numeradas. Identifica a partir de qual parcela o cliente deixou de pagar." />
        </div>
        <p className="text-xs text-slate-400 mb-5">
          Histórico completo do cliente, independente do filtro de período. O filtro de segmento se aplica aqui.
        </p>

        {/* Tabela de clientes */}
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100">
                {[
                  { f: 'nome',            label: 'Cliente',   align: 'left'   },
                  { f: 'segmento',        label: 'Segmento',  align: 'left'   },
                  { f: 'totalParcelas',   label: 'Parc.',     align: 'right'  },
                  { f: 'totalPagas',      label: 'Pagas',     align: 'right'  },
                  { f: 'totalVencidas',   label: 'Vencidas',  align: 'right'  },
                  { f: 'primeiraVencida', label: 'Quebra na', align: 'right'  },
                  { f: null, label: 'Perfil',    align: 'center', noSort: true },
                  { f: null, label: 'Sequência', align: 'left',   noSort: true },
                  { f: 'valorVencido',    label: 'Em Aberto', align: 'right'  },
                ].map(col => (
                  <th
                    key={col.label}
                    onClick={() => !col.noSort && col.f && handleClientSort(col.f)}
                    className={`py-2 text-xs font-semibold text-slate-500 uppercase tracking-wide select-none
                      ${col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'}
                      ${!col.noSort && col.f ? 'cursor-pointer hover:opacity-80' : ''}
                    `}
                  >
                    {col.label}
                    {!col.noSort && col.f && clientSort.field === col.f && (
                      clientSort.asc
                        ? <ChevronUp className="w-3 h-3 inline ml-0.5" />
                        : <ChevronDown className="w-3 h-3 inline ml-0.5" />
                    )}
                  </th>
                ))}
                <th className="py-2 w-8" />
              </tr>
            </thead>
            <tbody>
              {perfisFiltered.slice(0, 100).map(c => {
                const cfg    = PERFIL_CONFIG[c.perfil];
                const isOpen = expandedClientes[c.nome];
                const MAX_DOTS = 20;
                const visibleParcelas = c.parcelas.slice(0, MAX_DOTS);
                const extra = c.parcelas.length - MAX_DOTS;
                return (
                  <>
                    <tr
                      key={c.nome}
                      onClick={() => toggleCliente(c.nome)}
                      className="border-b border-slate-50 hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 font-medium text-slate-800 max-w-[160px] truncate pr-2">{c.nome}</td>
                      <td className="py-2.5 text-xs text-slate-500">{c.segmento || '—'}</td>
                      <td className="py-2.5 text-right text-slate-700 font-semibold">{c.totalParcelas}</td>
                      <td className="py-2.5 text-right text-green-700 font-medium">{c.totalPagas}</td>
                      <td className="py-2.5 text-right text-red-700 font-medium">{c.totalVencidas}</td>
                      <td className="py-2.5 text-right">
                        {c.primeiraVencida !== null
                          ? <span className="text-xs font-bold text-amber-700">{c.primeiraVencida}ª</span>
                          : <span className="text-xs text-slate-300">—</span>}
                      </td>
                      <td className="py-2.5 text-center">
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${cfg.color}`}>
                          {cfg.label}
                        </span>
                      </td>
                      <td className="py-2.5">
                        <div className="flex items-center gap-0.5">
                          {visibleParcelas.map(p => (
                            <div
                              key={p.num}
                              title={`Parcela ${p.num} — ${p.situacao} — ${p.date?.toLocaleDateString('pt-BR')}`}
                              className={`w-3.5 h-3.5 rounded-sm shrink-0 ${
                                p.isPaga    ? 'bg-green-500' :
                                p.isVencida ? 'bg-red-500'   : 'bg-slate-300'
                              }`}
                            />
                          ))}
                          {extra > 0 && <span className="text-[10px] text-slate-400 ml-1">+{extra}</span>}
                        </div>
                      </td>
                      <td className="py-2.5 text-right text-xs font-semibold text-red-700">
                        {c.valorVencido > 0 ? fmtBRL(c.valorVencido) : '—'}
                      </td>
                      <td className="py-2.5 text-center text-slate-400">
                        {isOpen ? <ChevronUp className="w-4 h-4 inline" /> : <ChevronDown className="w-4 h-4 inline" />}
                      </td>
                    </tr>

                    {isOpen && (
                      <tr key={`${c.nome}__detail`} className="bg-slate-50/80">
                        <td colSpan={10} className="px-4 py-3">
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="border-b border-slate-200">
                                  <th className="py-1.5 text-left font-semibold text-slate-400 uppercase w-10">Nº</th>
                                  <th className="py-1.5 text-left font-semibold text-slate-400 uppercase">Vencimento</th>
                                  <th className="py-1.5 text-center font-semibold text-slate-400 uppercase">Situação</th>
                                  <th className="py-1.5 text-right font-semibold text-slate-400 uppercase">Valor</th>
                                  <th className="py-1.5 text-center font-semibold text-slate-400 uppercase">Data Pgto.</th>
                                  <th className="py-1.5 text-right font-semibold text-slate-400 uppercase">Atraso</th>
                                </tr>
                              </thead>
                              <tbody>
                                {c.parcelas.map(p => (
                                  <tr key={p.num} className={`border-b border-slate-100 ${
                                    p.isPaga ? 'bg-green-50/50' : p.isVencida ? 'bg-red-50/50' : ''
                                  }`}>
                                    <td className="py-1.5 font-bold text-slate-400">#{p.num}</td>
                                    <td className="py-1.5 text-slate-700">
                                      {p.date?.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' })}
                                    </td>
                                    <td className="py-1.5 text-center">
                                      <span className={`px-2 py-0.5 rounded-full font-semibold ${
                                        p.isPaga    ? 'bg-green-100 text-green-700' :
                                        p.isVencida ? 'bg-red-100   text-red-700'   :
                                                      'bg-slate-100 text-slate-600'
                                      }`}>
                                        {p.isPaga ? 'Recebida' : p.isVencida ? 'Vencida' : p.situacao}
                                      </span>
                                    </td>
                                    <td className="py-1.5 text-right font-semibold text-slate-700">{fmtBRL(p.valor)}</td>
                                    <td className="py-1.5 text-center text-slate-500">
                                      {p.dataPagamento
                                        ? p.dataPagamento.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
                                        : '—'}
                                    </td>
                                    <td className="py-1.5 text-right">
                                      {p.diasAtraso > 0
                                        ? <span className="text-red-600 font-medium">{p.diasAtraso}d</span>
                                        : <span className="text-slate-300">—</span>}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
            </tbody>
          </table>
          {perfisFiltered.length > 100 && (
            <p className="text-xs text-slate-400 text-center pt-4 border-t border-slate-100">
              Exibindo os 100 primeiros de {perfisFiltered.length} clientes. Use os filtros para refinar.
            </p>
          )}
          {perfisFiltered.length === 0 && (
            <p className="text-sm text-slate-400 text-center py-8">Nenhum cliente encontrado.</p>
          )}
        </div>
      </div>

    </div>
  );
}

import { useState, useMemo } from 'react';
import { Users, Search, ChevronDown, ChevronUp, Download, ContactRound } from 'lucide-react';
import TooltipInfo from './TooltipInfo';
import { fmtBRL, fmtPct } from '../utils/formatters';
import { PRIORITY_CONFIG } from '../constants';
import { exportRanking } from '../utils/exportXlsx';
import ClienteModal from './ClienteModal';

const SEG_COLOR = {
  'Bancário': 'badge-blue',
  'Agro': 'badge-green',
  'Outros': 'badge-blue',
};

export default function RankingCobranca({ ranking, rows = [], onOpenCRM }) {
  const [search, setSearch] = useState('');
  const [filterPriority, setFilterPriority] = useState('Todos');
  const [filterSeg, setFilterSeg] = useState('Todos');
  const [sortField, setSortField] = useState('score');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedCliente, setSelectedCliente] = useState(null);
  const PAGE_SIZE = 15;

  const handleSort = (field) => {
    if (sortField === field) setSortAsc(a => !a);
    else { setSortField(field); setSortAsc(false); }
    setPage(1);
  };

  const filtered = useMemo(() => ranking
    .filter(c => {
      if (filterPriority !== 'Todos' && c.prioridade !== filterPriority) return false;
      if (filterSeg !== 'Todos' && c.segmento !== filterSeg) return false;
      if (search) {
        const s = search.toLowerCase();
        return (c.nome?.toLowerCase().includes(s) || c.documento?.includes(s) || c.email?.toLowerCase().includes(s));
      }
      return true;
    })
    .sort((a, b) => {
      let va = a[sortField] ?? 0;
      let vb = b[sortField] ?? 0;
      if (typeof va === 'string') va = va.toLowerCase();
      if (typeof vb === 'string') vb = vb.toLowerCase();
      if (va < vb) return sortAsc ? -1 : 1;
      if (va > vb) return sortAsc ? 1 : -1;
      return 0;
    }), [ranking, filterPriority, filterSeg, search, sortField, sortAsc]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const SortHeader = ({ field, children }) => (
    <th
      className="py-2 text-xs font-semibold text-slate-500 uppercase tracking-wide text-right cursor-pointer hover:text-slate-700 select-none"
      onClick={() => handleSort(field)}
    >
      <span className="inline-flex items-center gap-1 justify-end">
        {children}
        {sortField === field ? (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />) : null}
      </span>
    </th>
  );

  const handleExport = () => exportRanking(filtered);

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="card">
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-slate-500" />
            <h2 className="text-base font-semibold text-slate-800">
              Ranking de Cobrança
              <span className="ml-2 text-sm font-normal text-slate-500">({filtered.length} clientes)</span>
            </h2>
            <TooltipInfo text="Ranking por score de risco: Score = Valor Vencido × (1 + log(diasAtraso)/10). Prioridade Alta: vencido > R$10k ou atraso > 60d. Média: > R$3k ou > 30d. Baixa: demais." />
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Buscar cliente..."
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                className="pl-8 pr-3 py-1.5 text-sm rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-blue-200 w-44"
              />
            </div>
            <select
              value={filterPriority}
              onChange={e => { setFilterPriority(e.target.value); setPage(1); }}
              className="text-sm rounded-lg border border-slate-200 px-3 py-1.5 outline-none focus:ring-2 focus:ring-blue-200 bg-white"
            >
              <option>Todos</option>
              <option value="alta">Alta prioridade</option>
              <option value="media">Média prioridade</option>
              <option value="baixa">Baixa prioridade</option>
            </select>
            <select
              value={filterSeg}
              onChange={e => { setFilterSeg(e.target.value); setPage(1); }}
              className="text-sm rounded-lg border border-slate-200 px-3 py-1.5 outline-none focus:ring-2 focus:ring-blue-200 bg-white"
            >
              <option>Todos</option>
              <option>Bancário</option>
              <option>Agro</option>
              <option>Outros</option>
            </select>
            <button
              onClick={handleExport}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white text-sm rounded-lg hover:bg-emerald-700 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Exportar XLSX
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                <th className="py-3 px-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide w-10">#</th>
                <th className="py-3 px-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Cliente</th>
                <th
                  title="Soma da coluna 'Valor' de cobranças com Situação = 'Vencida' para este cliente."
                  className="py-3 px-2 text-xs font-semibold text-slate-500 uppercase tracking-wide text-right cursor-pointer hover:text-slate-700 select-none"
                  onClick={() => handleSort('valorAberto')}
                >
                  <span className="inline-flex items-center gap-1 justify-end">
                    Vencidos
                    {sortField === 'valorAberto' ? (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />) : null}
                  </span>
                </th>
                <th
                  title="Maior número de dias entre o Vencimento Original e hoje nas cobranças vencidas do cliente."
                  className="py-3 px-2 text-xs font-semibold text-slate-500 uppercase tracking-wide text-right cursor-pointer hover:text-slate-700 select-none"
                  onClick={() => handleSort('diasMaxAtraso')}
                >
                  <span className="inline-flex items-center gap-1 justify-end">
                    Atraso
                    {sortField === 'diasMaxAtraso' ? (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />) : null}
                  </span>
                </th>
                <th
                  title="Quantidade de cobranças com Situação = 'Vencida' para este cliente."
                  className="py-3 px-2 text-xs font-semibold text-slate-500 uppercase tracking-wide text-right"
                >
                  Cobranças
                </th>
                <th
                  title="Alta: vencido > R$10k ou atraso > 60d. Média: > R$3k ou > 30d. Baixa: demais."
                  className="py-3 px-2 text-xs font-semibold text-slate-500 uppercase tracking-wide text-center"
                >
                  Prioridade
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-slate-500 uppercase tracking-wide text-left">Ação Recomendada</th>
                {onOpenCRM && <th className="py-3 px-2 w-8" />}
              </tr>
            </thead>
            <tbody>
              {paginated.map((c, i) => {
                const rank = (page - 1) * PAGE_SIZE + i + 1;
                const pConf = PRIORITY_CONFIG[c.prioridade] ?? PRIORITY_CONFIG.baixa;
                return (
                  <tr
                    key={c.nome + i}
                    onClick={() => setSelectedCliente(c)}
                    className="border-b border-slate-50 hover:bg-blue-50/40 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4 text-slate-400 font-mono text-xs">{rank}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-800 leading-tight">{c.nome}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs text-slate-400">{c.documento}</span>
                        <span className={SEG_COLOR[c.segmento] + ' text-xs px-1.5 py-0 rounded-full font-medium ' + (c.segmento === 'Bancário' ? 'bg-blue-100 text-blue-700' : c.segmento === 'Agro' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600')}>
                          {c.segmento}
                        </span>
                      </div>
                      {c.responsavel && c.responsavel !== '—' && (
                        <p className="text-xs text-slate-400 mt-0.5">{c.responsavel}</p>
                      )}
                    </td>
                    <td className="py-3 px-2 text-right font-bold text-red-600">{fmtBRL(c.valorAberto)}</td>
                    <td className="py-3 px-2 text-right">
                      <span className={`text-xs font-semibold ${c.diasMaxAtraso > 60 ? 'text-red-600' : c.diasMaxAtraso > 30 ? 'text-amber-600' : 'text-slate-600'}`}>
                        {c.diasMaxAtraso > 0 ? `${c.diasMaxAtraso}d` : '—'}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-right text-slate-600">{c.countVencido}</td>
                    <td className="py-3 px-2 text-center">
                      <span className={pConf.cls}>{pConf.label}</span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-[200px]">{c.acaoRecomendada}</td>
                    {onOpenCRM && (
                      <td className="py-3 px-2" onClick={e => e.stopPropagation()}>
                        <button
                          onClick={() => onOpenCRM(c)}
                          title="Abrir no CRM"
                          className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <ContactRound className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
              {paginated.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 text-sm">
                    Nenhum cliente encontrado com os filtros selecionados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 bg-slate-50">
            <p className="text-xs text-slate-500">
              Mostrando {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} de {filtered.length}
            </p>
            <div className="flex gap-1">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1 text-xs rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-white cursor-pointer"
              >
                ‹ Anterior
              </button>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-3 py-1 text-xs rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-white cursor-pointer"
              >
                Próximo ›
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Cliente drill-down modal */}
      {selectedCliente && (
        <ClienteModal
          cliente={selectedCliente}
          rows={rows}
          onClose={() => setSelectedCliente(null)}
        />
      )}
    </div>
  );
}

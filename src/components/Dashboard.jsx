import { useState, useMemo, lazy, Suspense } from 'react';
import {
  LayoutDashboard, Users,
  RefreshCw, CalendarCheck, LogOut,
  CloudOff, CheckCircle2, Loader2, Layers, BarChart2, Target,
  ChevronLeft, ChevronRight, ContactRound, TrendingUp,
} from 'lucide-react';
import DiagnosticoGeral from './DiagnosticoGeral';
import AnaliseClientes from './AnaliseClientes';
import RankingCobranca from './RankingCobranca';
import FechamentoMes from './FechamentoMes';
import ComposicaoRecebimento from './ComposicaoRecebimento';
import EvolucaoRecebimento from './EvolucaoRecebimento';
import EficienciaCobranca from './EficienciaCobranca';
import FiltroAvancado from './FiltroAvancado';
import FiltroGrupos from './FiltroGrupos';
import CRMPage from './CRMPage';
import FunilCobranca from './FunilCobranca';
import { useCRM } from '../hooks/useCRM';
import {
  computeClientRanking,
  computeParetoData,
  computeSegmentData,
  filterRows,
} from '../utils/dataProcessor';

const RecuperacaoDinheiroVelho = lazy(() => import('./RecuperacaoDinheiroVelho'));
const MetasRecuperacao         = lazy(() => import('./MetasRecuperacao'));
const ComissaoCobradores       = lazy(() => import('./ComissaoCobradores'));


const TABS = [
  { id: 'diagnostico',   label: 'Diagnóstico',       icon: LayoutDashboard },
  { id: 'composicao',    label: 'Composição',         icon: Layers          },
  { id: 'produtividade', label: 'Produtividade',      icon: BarChart2       },
  { id: 'eficiencia',    label: 'Eficiência',         icon: Target          },
  { id: 'clientes',      label: 'Clientes & Ranking', icon: Users           },
  { id: 'plano',         label: 'Fechamento Mensal',  icon: CalendarCheck   },
  { id: 'crm',           label: 'CRM',                icon: ContactRound    },
  { id: 'funil',         label: 'Funil Comercial',    icon: TrendingUp      },
];

const SAVE_STATUS = {
  saving: { icon: Loader2,      label: 'Salvando…',      cls: 'text-blue-400',  spin: true  },
  saved:  { icon: CheckCircle2, label: 'Salvo',           cls: 'text-green-400', spin: false },
  error:  { icon: CloudOff,     label: 'Erro ao salvar',  cls: 'text-red-400',   spin: false },
};

export default function Dashboard({ rows, fileName, saveStatus = 'idle', onReset, onLogout }) {
  const [activeTab, setActiveTab] = useState('diagnostico');

  // CRM state (lifted so RankingCobranca pode abrir clientes no CRM)
  const { clientes: crmClientes, metas: crmMetas, addCliente, findOrAddCliente, updateCliente, removeCliente, addInteracao, setMeta } = useCRM();
  const [crmOpenId, setCrmOpenId] = useState(null);

  const handleOpenCRM = (clienteRanking) => {
    const id = findOrAddCliente({
      nome: clienteRanking.nome,
      documento: clienteRanking.documento,
      celular: clienteRanking.celular,
      email: clienteRanking.email,
      segmento: clienteRanking.segmento,
      responsavel: clienteRanking.responsavel,
      valorAberto: clienteRanking.valorAberto,
      diasMaxAtraso: clienteRanking.diasMaxAtraso,
      prioridade: clienteRanking.prioridade,
    }, crmClientes);
    setCrmOpenId(id);
    setActiveTab('crm');
  };

  // Filtro global de grupos — aplicado em todas as abas
  const [selectedGrupos, setSelectedGrupos] = useState([]);

  const availableGrupos = useMemo(() => {
    const set = new Set(rows.map(r => r.grupos).filter(g => g != null && g !== ''));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [rows]);

  const globalFilteredRows = useMemo(() =>
    selectedGrupos.length === 0
      ? rows
      : rows.filter(r => selectedGrupos.includes(r.grupos)),
  [rows, selectedGrupos]);

  // Filtros locais da aba Clientes — isolados das demais abas
  const [clienteFilters, setClienteFilters] = useState({
    segmento: 'Todos', situacao: 'Todos',
    periodoMode: 'all', selectedMonths: [], dateFrom: '', dateTo: '',
    valorMin: '', valorMax: '',
  });

  const availableMonths = useMemo(() => {
    const map = {};
    globalFilteredRows.forEach(r => {
      if (r.competenciaKey && r.competenciaKey !== 'Sem data')
        map[r.competenciaKey] = r.competenciaLabel;
    });
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, label]) => ({ key, label }));
  }, [globalFilteredRows]);

  const clienteFilteredRows = useMemo(() => filterRows(globalFilteredRows, {
    segmento: clienteFilters.segmento,
    situacao: clienteFilters.situacao,
    periodoMode: clienteFilters.periodoMode,
    selectedMonths: clienteFilters.selectedMonths,
    dateFrom: clienteFilters.dateFrom,
    dateTo: clienteFilters.dateTo,
    valorMin: clienteFilters.valorMin,
    valorMax: clienteFilters.valorMax,
  }), [globalFilteredRows, clienteFilters]);

  const ranking     = useMemo(() => computeClientRanking(clienteFilteredRows),  [clienteFilteredRows]);
  const paretoData  = useMemo(() => computeParetoData(ranking),                 [ranking]);
  const segmentData = useMemo(() => computeSegmentData(clienteFilteredRows),    [clienteFilteredRows]);

  const clientePeriodoValue = {
    mode: clienteFilters.periodoMode, selectedMonths: clienteFilters.selectedMonths,
    dateFrom: clienteFilters.dateFrom, dateTo: clienteFilters.dateTo,
  };

  const hasActiveClienteFilters =
    clienteFilters.segmento    !== 'Todos' ||
    clienteFilters.situacao    !== 'Todos' ||
    clienteFilters.periodoMode !== 'all'   ||
    clienteFilters.valorMin    !== ''      ||
    clienteFilters.valorMax    !== '';

  const activeLabel = TABS.find(t => t.id === activeTab)?.label ?? '';
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div className="min-h-screen bg-slate-50 flex">

      {/* ── Sidebar ───────────────────────────────────────────────────────────── */}
      <aside className={`${sidebarOpen ? 'w-56' : 'w-14'} transition-all duration-200 shrink-0 bg-slate-900 text-white fixed inset-y-0 left-0 z-50 flex flex-col shadow-xl overflow-hidden`}>

        {/* Logo + collapse button */}
        <div className="px-3 py-4 border-b border-slate-800 flex items-center justify-between gap-2 min-h-[60px]">
          {sidebarOpen ? (
            <>
              <div className="flex-1 text-center min-w-0">
                <p className="text-sm font-bold text-white leading-tight tracking-tight">Painel Analítico</p>
                <p className="text-xs text-slate-400 leading-tight">de Cobranças</p>
              </div>
              <button
                onClick={() => setSidebarOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-500 hover:text-white transition-colors cursor-pointer shrink-0"
                title="Recolher menu"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </>
          ) : (
            <div className="w-full flex justify-center">
              <button
                onClick={() => setSidebarOpen(true)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-500 hover:text-white transition-colors cursor-pointer"
                title="Expandir menu"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Nav items */}
        <nav className="flex-1 px-2 py-4 space-y-0.5 overflow-y-auto">
          {TABS.map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                title={!sidebarOpen ? tab.label : undefined}
                className={`w-full flex items-center py-2.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
                  sidebarOpen ? 'gap-3 px-3 text-left' : 'justify-center px-0'
                } ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {sidebarOpen && tab.label}
              </button>
            );
          })}
        </nav>

        {/* Footer */}
        <div className={`py-4 border-t border-slate-800 space-y-3 ${sidebarOpen ? 'px-4' : 'px-2'}`}>
          {sidebarOpen && (
            <>
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <span className="font-bold text-blue-400">{rows.length}</span>
                <span>registros</span>
              </div>
              {SAVE_STATUS[saveStatus] && (() => {
                const s = SAVE_STATUS[saveStatus];
                const Icon = s.icon;
                return (
                  <div className={`flex items-center gap-1.5 text-xs ${s.cls}`}>
                    <Icon className={`w-3.5 h-3.5 ${s.spin ? 'animate-spin' : ''}`} />
                    <span>{s.label}</span>
                  </div>
                );
              })()}
            </>
          )}
          <button
            onClick={onReset}
            title={!sidebarOpen ? 'Nova planilha' : undefined}
            className={`w-full flex items-center gap-2 text-xs text-slate-400 hover:text-white transition-colors cursor-pointer py-1 ${!sidebarOpen ? 'justify-center' : ''}`}
          >
            <RefreshCw className="w-3.5 h-3.5 shrink-0" />
            {sidebarOpen && 'Nova planilha'}
          </button>
          <button
            onClick={onLogout}
            title={!sidebarOpen ? 'Sair' : undefined}
            className={`w-full flex items-center gap-2 text-xs text-slate-400 hover:text-white transition-colors cursor-pointer py-1 ${!sidebarOpen ? 'justify-center' : ''}`}
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {sidebarOpen && 'Sair'}
          </button>
        </div>
      </aside>

      {/* ── Content area ─────────────────────────────────────────────────────── */}
      <div className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${sidebarOpen ? 'ml-56' : 'ml-14'}`}>

        {/* Top bar */}
        <header className="bg-white border-b border-slate-100 px-6 py-3 flex items-center justify-between sticky top-0 z-40 shadow-sm gap-4">
          <div className="shrink-0">
            <h1 className="text-base font-semibold text-slate-800">{activeLabel}</h1>
            <p className="text-xs text-slate-400 mt-0.5">
              {fileName} · {selectedGrupos.length > 0 ? `${globalFilteredRows.length} de ${rows.length}` : rows.length} registros
            </p>
          </div>
          {availableGrupos.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 shrink-0">Grupo:</span>
              <FiltroGrupos
                grupos={availableGrupos}
                selected={selectedGrupos}
                onChange={setSelectedGrupos}
              />
            </div>
          )}
        </header>

        {/* Main content */}
        <main className={`flex-1 w-full ${activeTab === 'crm' ? 'overflow-hidden flex flex-col' : 'px-6 py-6 max-w-screen-2xl mx-auto overflow-y-auto'}`}>
        {activeTab === 'diagnostico' && (
          <DiagnosticoGeral rows={globalFilteredRows} />
        )}
        {activeTab === 'composicao' && (
          <ComposicaoRecebimento rows={globalFilteredRows} />
        )}
        {activeTab === 'produtividade' && (
          <EvolucaoRecebimento rows={globalFilteredRows} />
        )}
        {activeTab === 'eficiencia' && (
          <EficienciaCobranca rows={globalFilteredRows} />
        )}
        {activeTab === 'clientes' && (
          <div className="space-y-6">
            {/* Filtros da página */}
            <div className="card flex flex-wrap gap-3 items-center justify-between">
              <p className="text-sm font-semibold text-slate-700">Filtros</p>
              <div className="flex flex-wrap gap-2 items-center">
                <select
                  value={clienteFilters.segmento}
                  onChange={e => setClienteFilters(f => ({ ...f, segmento: e.target.value }))}
                  className="text-sm rounded-lg border border-slate-200 px-3 py-1.5 outline-none focus:ring-2 focus:ring-blue-200 bg-white"
                >
                  <option value="Todos">Todos os segmentos</option>
                  <option value="Bancário">Bancário</option>
                  <option value="Agro">Agro</option>
                  <option value="Outros">Outros</option>
                </select>
                <select
                  value={clienteFilters.situacao}
                  onChange={e => setClienteFilters(f => ({ ...f, situacao: e.target.value }))}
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
                  value={clientePeriodoValue}
                  onChange={pf => setClienteFilters(f => ({
                    ...f,
                    periodoMode: pf.mode,
                    selectedMonths: pf.selectedMonths,
                    dateFrom: pf.dateFrom,
                    dateTo: pf.dateTo,
                  }))}
                  dark={false}
                />
                <input
                  type="number"
                  placeholder="Valor mín."
                  value={clienteFilters.valorMin}
                  onChange={e => setClienteFilters(f => ({ ...f, valorMin: e.target.value }))}
                  className="text-sm rounded-lg border border-slate-200 px-3 py-1.5 outline-none focus:ring-2 focus:ring-blue-200 w-28"
                />
                <input
                  type="number"
                  placeholder="Valor máx."
                  value={clienteFilters.valorMax}
                  onChange={e => setClienteFilters(f => ({ ...f, valorMax: e.target.value }))}
                  className="text-sm rounded-lg border border-slate-200 px-3 py-1.5 outline-none focus:ring-2 focus:ring-blue-200 w-28"
                />
                {hasActiveClienteFilters && (
                  <button
                    onClick={() => setClienteFilters({ segmento: 'Todos', situacao: 'Todos', periodoMode: 'all', selectedMonths: [], dateFrom: '', dateTo: '', valorMin: '', valorMax: '' })}
                    className="text-sm text-blue-600 hover:text-blue-800 cursor-pointer"
                  >
                    Limpar filtros
                  </button>
                )}
              </div>
              {hasActiveClienteFilters && (
                <p className="text-xs text-blue-600 w-full">
                  {clienteFilteredRows.length} de {globalFilteredRows.length} registros exibidos
                </p>
              )}
            </div>

            <AnaliseClientes paretoData={paretoData} segmentData={segmentData} />
            <div className="border-t border-slate-200 pt-6">
              <RankingCobranca ranking={ranking} rows={globalFilteredRows} onOpenCRM={handleOpenCRM} />
            </div>
          </div>
        )}
        {activeTab === 'plano' && (
          <FechamentoMes rows={globalFilteredRows} />
        )}
        {activeTab === 'crm' && (
          <CRMPage
            clientes={crmClientes}
            rows={rows}
            onAddCliente={addCliente}
            onUpdateCliente={updateCliente}
            onRemoveCliente={removeCliente}
            onAddInteracao={addInteracao}
            openClienteId={crmOpenId}
          />
        )}
        {activeTab === 'funil' && (
          <FunilCobranca
            clientes={crmClientes}
            metas={crmMetas}
            onSetMeta={setMeta}
          />
        )}
        {activeTab === 'recuperacao' && (
          <Suspense fallback={<div className="py-16 text-center text-sm text-slate-400">Carregando…</div>}>
            <RecuperacaoDinheiroVelho rows={globalFilteredRows} />
          </Suspense>
        )}
        {activeTab === 'metas' && (
          <Suspense fallback={<div className="py-16 text-center text-sm text-slate-400">Carregando…</div>}>
            <MetasRecuperacao rows={globalFilteredRows} />
          </Suspense>
        )}
        {activeTab === 'comissao' && (
          <Suspense fallback={<div className="py-16 text-center text-sm text-slate-400">Carregando…</div>}>
            <ComissaoCobradores />
          </Suspense>
        )}
        </main>
      </div>
    </div>
  );
}

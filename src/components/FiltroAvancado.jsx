/**
 * FiltroAvancado — seletor de período rico.
 *
 * Props:
 *   availableMonths : [{key:'YYYY-MM', label:'jan. 2025'}, ...]
 *   value           : { mode:'all'|'months'|'range', selectedMonths:[], dateFrom:'', dateTo:'' }
 *   onChange        : (newValue) => void
 *   dark            : bool  (true = tema escuro p/ header do Dashboard)
 */
import { useState, useRef, useEffect, useMemo } from 'react';
import { Calendar, ChevronDown, X, Check } from 'lucide-react';

export const PERIODO_INITIAL = {
  mode: 'all',
  selectedMonths: [],
  dateFrom: '',
  dateTo: '',
};

export default function FiltroAvancado({
  availableMonths = [],
  value = PERIODO_INITIAL,
  onChange,
  dark = true,
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const { mode = 'all', selectedMonths = [], dateFrom = '', dateTo = '' } = value;

  /* ── Agrupa meses por ano ── */
  const byYear = useMemo(() => {
    const map = {};
    availableMonths.forEach(m => {
      const year = m.key.slice(0, 4);
      if (!map[year]) map[year] = [];
      map[year].push(m);
    });
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  }, [availableMonths]);

  /* ── Helpers ── */
  const toggleMonth = (key) => {
    const next = selectedMonths.includes(key)
      ? selectedMonths.filter(k => k !== key)
      : [...selectedMonths, key];
    onChange({ ...value, mode: 'months', selectedMonths: next });
  };

  const setMode = (m) => onChange({ mode: m, selectedMonths: [], dateFrom: '', dateTo: '' });

  const clearAll = (e) => {
    e?.stopPropagation();
    onChange(PERIODO_INITIAL);
    setOpen(false);
  };

  /* ── Label do botão ── */
  const hasFilter = mode !== 'all' &&
    (selectedMonths.length > 0 || dateFrom || dateTo);

  const buttonLabel = (() => {
    if (mode === 'all')    return 'Todo período';
    if (mode === 'months') {
      if (!selectedMonths.length) return 'Selecione os meses';
      if (selectedMonths.length === 1) {
        return availableMonths.find(m => m.key === selectedMonths[0])?.label ?? selectedMonths[0];
      }
      return `${selectedMonths.length} meses`;
    }
    if (mode === 'range') {
      const fmt = (d) => d
        ? new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { day:'2-digit', month:'2-digit', year:'2-digit' })
        : '…';
      if (!dateFrom && !dateTo) return 'Defina o intervalo';
      return `${fmt(dateFrom)} → ${fmt(dateTo)}`;
    }
    return 'Período';
  })();

  /* ── Seleção rápida de trimestres / semestres ── */
  const applyQuick = (months) => {
    onChange({ mode: 'months', selectedMonths: months, dateFrom: '', dateTo: '' });
    setOpen(false);
  };

  const quickOptions = useMemo(() => {
    if (!availableMonths.length) return [];
    const all = availableMonths.map(m => m.key).sort();
    const last = (n) => all.slice(-n);
    return [
      { label: 'Últimos 3 meses',  keys: last(3)  },
      { label: 'Últimos 6 meses',  keys: last(6)  },
      { label: 'Últimos 12 meses', keys: last(12) },
    ];
  }, [availableMonths]);

  /* ── Estilos condicionais (dark / light) ── */
  const btnBase = dark
    ? `bg-slate-800 border-slate-700 text-slate-300 hover:text-white`
    : `bg-white border-slate-200 text-slate-700 hover:border-slate-400`;

  const btnActive = `bg-blue-600 border-blue-500 text-white`;

  return (
    <div className="relative" ref={ref}>
      {/* ── Botão principal ── */}
      <button
        onClick={() => setOpen(v => !v)}
        className={`flex items-center gap-1.5 text-xs rounded-lg px-2.5 py-1.5 border transition-colors cursor-pointer ${
          hasFilter ? btnActive : btnBase
        }`}
      >
        <Calendar className="w-3.5 h-3.5 shrink-0" />
        <span className="max-w-[160px] truncate">{buttonLabel}</span>
        {hasFilter && (
          <X
            className="w-3 h-3 hover:text-red-300 cursor-pointer"
            onClick={clearAll}
            title="Limpar filtro"
          />
        )}
        <ChevronDown className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {/* ── Painel dropdown ── */}
      {open && (
        <div className="absolute right-0 top-full mt-1 z-[100] bg-white rounded-xl shadow-2xl border border-slate-100 w-96 p-4">

          {/* Tabs de modo */}
          <div className="flex gap-1 bg-slate-100 rounded-lg p-1 mb-4">
            {[
              { id: 'all',    label: 'Todo período' },
              { id: 'months', label: 'Selecionar meses' },
              { id: 'range',  label: 'Intervalo de datas' },
            ].map(m => (
              <button
                key={m.id}
                onClick={() => setMode(m.id)}
                className={`flex-1 px-2 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                  mode === m.id
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* ── Modo: Todo período ── */}
          {mode === 'all' && (
            <div>
              <p className="text-xs text-slate-400 text-center py-1 mb-3">
                Exibindo todos os {availableMonths.length} meses disponíveis.
              </p>
              {quickOptions.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-slate-500 mb-2">Atalhos rápidos</p>
                  <div className="flex flex-col gap-1.5">
                    {quickOptions.map(o => (
                      <button
                        key={o.label}
                        onClick={() => applyQuick(o.keys)}
                        className="text-left text-xs px-3 py-2 rounded-lg border border-slate-100 hover:bg-blue-50 hover:border-blue-200 text-slate-600 hover:text-blue-700 transition-colors cursor-pointer"
                      >
                        {o.label}
                        <span className="ml-1 text-slate-400">
                          ({availableMonths.find(m => m.key === o.keys[0])?.label} →{' '}
                          {availableMonths.find(m => m.key === o.keys[o.keys.length - 1])?.label})
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── Modo: Meses ── */}
          {mode === 'months' && (
            <div>
              <div className="flex justify-between items-center mb-2">
                <p className="text-xs font-semibold text-slate-600">
                  {selectedMonths.length > 0
                    ? `${selectedMonths.length} meses selecionados`
                    : 'Clique nos meses desejados'}
                </p>
                {selectedMonths.length > 0 && (
                  <button
                    onClick={() => onChange({ ...value, selectedMonths: [] })}
                    className="text-xs text-red-500 hover:text-red-700 cursor-pointer"
                  >
                    Limpar
                  </button>
                )}
              </div>

              {/* Atalhos rápidos */}
              {quickOptions.length > 0 && (
                <div className="flex gap-1 flex-wrap mb-3">
                  {quickOptions.map(o => (
                    <button
                      key={o.label}
                      onClick={() => onChange({ ...value, mode: 'months', selectedMonths: o.keys })}
                      className="text-xs px-2 py-1 rounded-md bg-slate-100 hover:bg-blue-100 text-slate-600 hover:text-blue-700 cursor-pointer transition-colors"
                    >
                      {o.label.replace('Últimos ', '')}
                    </button>
                  ))}
                </div>
              )}

              <div className="max-h-64 overflow-y-auto pr-1 space-y-3">
                {byYear.map(([year, months]) => {
                  const yearKeys = months.map(m => m.key);
                  const allSel   = yearKeys.every(k => selectedMonths.includes(k));
                  return (
                    <div key={year}>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-bold text-slate-600">{year}</span>
                        <button
                          onClick={() => {
                            const next = allSel
                              ? selectedMonths.filter(k => !yearKeys.includes(k))
                              : [...new Set([...selectedMonths, ...yearKeys])];
                            onChange({ ...value, mode: 'months', selectedMonths: next });
                          }}
                          className="text-[10px] text-blue-500 hover:text-blue-700 cursor-pointer"
                        >
                          {allSel ? 'Desmarcar ano' : 'Marcar ano'}
                        </button>
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {months.map(m => {
                          const sel = selectedMonths.includes(m.key);
                          const shortLabel = m.label.split(' ')[0]; // "jan."
                          return (
                            <button
                              key={m.key}
                              onClick={() => toggleMonth(m.key)}
                              title={m.label}
                              className={`flex items-center justify-between px-2 py-1.5 rounded-lg text-xs transition-all cursor-pointer border ${
                                sel
                                  ? 'bg-blue-50 border-blue-300 text-blue-700 font-semibold'
                                  : 'border-slate-100 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                              }`}
                            >
                              <span className="capitalize">{shortLabel}</span>
                              {sel && <Check className="w-3 h-3 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Modo: Intervalo ── */}
          {mode === 'range' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                Filtra por data de referência: <strong>Data de Pagamento</strong> para recebidas
                e <strong>Vencimento Original</strong> para as demais.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-600 block mb-1">De</label>
                  <input
                    type="date"
                    value={dateFrom}
                    max={dateTo || undefined}
                    onChange={e => onChange({ ...value, mode: 'range', dateFrom: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-600 block mb-1">Até</label>
                  <input
                    type="date"
                    value={dateTo}
                    min={dateFrom || undefined}
                    onChange={e => onChange({ ...value, mode: 'range', dateTo: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200"
                  />
                </div>
              </div>
              {(dateFrom || dateTo) && (
                <button
                  onClick={() => onChange({ ...value, dateFrom: '', dateTo: '' })}
                  className="w-full text-xs text-red-500 hover:text-red-700 py-1 cursor-pointer"
                >
                  Limpar intervalo
                </button>
              )}
              {/* Atalhos de intervalo */}
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-1.5">Atalhos</p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: '1ª quinzena do mês atual', getDates: () => {
                      const now = new Date();
                      return [
                        `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-01`,
                        `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-15`,
                      ];
                    }},
                    { label: '2ª quinzena do mês atual', getDates: () => {
                      const now = new Date();
                      const lastDay = new Date(now.getFullYear(), now.getMonth()+1, 0).getDate();
                      return [
                        `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-16`,
                        `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${lastDay}`,
                      ];
                    }},
                    { label: 'Mês atual completo', getDates: () => {
                      const now = new Date();
                      const lastDay = new Date(now.getFullYear(), now.getMonth()+1, 0).getDate();
                      return [
                        `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-01`,
                        `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${lastDay}`,
                      ];
                    }},
                  ].map(o => (
                    <button
                      key={o.label}
                      onClick={() => {
                        const [from, to] = o.getDates();
                        onChange({ ...value, mode: 'range', dateFrom: from, dateTo: to });
                      }}
                      className="text-xs px-2 py-1 rounded-md bg-slate-100 hover:bg-blue-100 text-slate-600 hover:text-blue-700 cursor-pointer transition-colors"
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Botão fechar */}
          <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between items-center">
            {hasFilter && (
              <button onClick={clearAll} className="text-xs text-red-500 hover:text-red-700 cursor-pointer">
                Limpar filtro
              </button>
            )}
            <button
              onClick={() => setOpen(false)}
              className="ml-auto text-xs font-medium text-blue-600 hover:text-blue-800 cursor-pointer"
            >
              Aplicar ✓
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

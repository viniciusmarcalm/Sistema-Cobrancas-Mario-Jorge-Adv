import { useState, useRef, useEffect } from 'react';
import { ChevronDown, X, Search } from 'lucide-react';

export default function FiltroGrupos({ grupos, selected, onChange }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  useEffect(() => {
    if (open && searchRef.current) searchRef.current.focus();
  }, [open]);

  function toggle(grupo) {
    if (selected.includes(grupo)) {
      onChange(selected.filter(g => g !== grupo));
    } else {
      onChange([...selected, grupo]);
    }
  }

  function clearAll() { onChange([]); }

  const filtered = grupos.filter(g =>
    (g || '').toLowerCase().includes(search.toLowerCase())
  );

  const label = selected.length === 0
    ? 'Todos os grupos'
    : selected.length === 1
      ? selected[0] || '(sem grupo)'
      : `${selected.length} grupos`;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(o => !o)}
        className={`flex items-center gap-2 text-sm rounded-lg border px-3 py-1.5 outline-none focus:ring-2 focus:ring-blue-200 bg-white cursor-pointer transition-colors whitespace-nowrap ${
          selected.length > 0
            ? 'border-blue-400 text-blue-700'
            : 'border-slate-200 text-slate-700'
        }`}
      >
        <span>{label}</span>
        {selected.length > 0 ? (
          <X
            className="w-3.5 h-3.5 text-blue-400 hover:text-blue-600 shrink-0"
            onClick={e => { e.stopPropagation(); clearAll(); }}
          />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        )}
      </button>

      {open && (
        <div className="absolute top-full right-0 mt-1 z-50 bg-white border border-slate-200 rounded-xl shadow-lg w-64 flex flex-col">
          {/* Search */}
          <div className="p-2 border-b border-slate-100">
            <div className="flex items-center gap-2 bg-slate-50 rounded-lg px-2.5 py-1.5">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                ref={searchRef}
                type="text"
                placeholder="Buscar grupo…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="flex-1 bg-transparent text-sm outline-none text-slate-700 placeholder-slate-400"
              />
              {search && (
                <X
                  className="w-3 h-3 text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
                  onClick={() => setSearch('')}
                />
              )}
            </div>
          </div>

          {/* Options */}
          <div className="overflow-y-auto max-h-56 py-1">
            {!search && (
              <>
                <button
                  onClick={clearAll}
                  className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-50 cursor-pointer ${
                    selected.length === 0 ? 'font-semibold text-blue-600' : 'text-slate-600'
                  }`}
                >
                  Todos os grupos
                </button>
                <div className="border-t border-slate-100 my-1" />
              </>
            )}

            {filtered.length === 0 && (
              <p className="px-3 py-4 text-sm text-slate-400 text-center">Nenhum grupo encontrado</p>
            )}

            {filtered.map(grupo => (
              <label
                key={grupo}
                className="flex items-center gap-2.5 px-3 py-2 hover:bg-slate-50 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={selected.includes(grupo)}
                  onChange={() => toggle(grupo)}
                  className="w-3.5 h-3.5 rounded accent-blue-600 cursor-pointer shrink-0"
                />
                <span className="text-sm text-slate-700 leading-snug">{grupo || '(sem grupo)'}</span>
              </label>
            ))}
          </div>

          {/* Footer */}
          {selected.length > 0 && (
            <div className="border-t border-slate-100 px-3 py-2 flex items-center justify-between">
              <span className="text-xs text-slate-500">{selected.length} selecionado{selected.length > 1 ? 's' : ''}</span>
              <button onClick={clearAll} className="text-xs text-blue-600 hover:text-blue-800 cursor-pointer">
                Limpar
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

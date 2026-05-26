import { useState, useRef, useEffect } from 'react';
import { ChevronDown, X } from 'lucide-react';

export default function FiltroGrupos({ grupos, selected, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  function toggle(grupo) {
    if (selected.includes(grupo)) {
      onChange(selected.filter(g => g !== grupo));
    } else {
      onChange([...selected, grupo]);
    }
  }

  function selectAll() { onChange([]); }

  const label = selected.length === 0
    ? 'Todos os grupos'
    : selected.length === 1
      ? selected[0] || '(sem grupo)'
      : `${selected.length} grupos`;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(o => !o)}
        className={`flex items-center gap-2 text-sm rounded-lg border px-3 py-1.5 outline-none focus:ring-2 focus:ring-blue-200 bg-white cursor-pointer transition-colors ${
          selected.length > 0
            ? 'border-blue-400 text-blue-700'
            : 'border-slate-200 text-slate-700'
        }`}
      >
        <span>{label}</span>
        {selected.length > 0 ? (
          <X
            className="w-3.5 h-3.5 text-blue-400 hover:text-blue-600"
            onClick={e => { e.stopPropagation(); selectAll(); }}
          />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
        )}
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1 z-50 bg-white border border-slate-200 rounded-xl shadow-lg min-w-[180px] max-h-64 overflow-y-auto py-1">
          <button
            onClick={selectAll}
            className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-50 cursor-pointer ${
              selected.length === 0 ? 'font-semibold text-blue-600' : 'text-slate-600'
            }`}
          >
            Todos os grupos
          </button>
          <div className="border-t border-slate-100 my-1" />
          {grupos.map(grupo => (
            <label
              key={grupo}
              className="flex items-center gap-2.5 px-3 py-2 hover:bg-slate-50 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={selected.includes(grupo)}
                onChange={() => toggle(grupo)}
                className="w-3.5 h-3.5 rounded accent-blue-600 cursor-pointer"
              />
              <span className="text-sm text-slate-700">{grupo || '(sem grupo)'}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

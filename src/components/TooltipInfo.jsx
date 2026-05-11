/**
 * Ícone "?" com tooltip hover explicando o racional de cálculo.
 * Posição automática: padrão = acima (top), mas aceita position="bottom".
 */
export default function TooltipInfo({ text, position = 'top' }) {
  const isTop = position !== 'bottom';
  return (
    <span className="relative group inline-flex cursor-help ml-1 align-middle">
      <span className="w-4 h-4 rounded-full bg-slate-200 hover:bg-blue-100 text-slate-500 hover:text-blue-600 text-xs flex items-center justify-center font-bold transition-colors select-none leading-none">
        ?
      </span>
      <span
        className={`
          absolute left-1/2 -translate-x-1/2 z-50
          hidden group-hover:flex flex-col items-center pointer-events-none
          ${isTop ? 'bottom-5' : 'top-5'}
        `}
      >
        {!isTop && <span className="border-4 border-transparent border-b-slate-800 -mb-px" />}
        <span className="bg-slate-800 text-white text-xs rounded-xl px-3 py-2.5 w-60 leading-relaxed shadow-xl text-center whitespace-normal">
          {text}
        </span>
        {isTop && <span className="border-4 border-transparent border-t-slate-800 -mt-px" />}
      </span>
    </span>
  );
}

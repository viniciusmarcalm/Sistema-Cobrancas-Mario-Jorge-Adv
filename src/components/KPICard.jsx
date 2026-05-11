import TooltipInfo from './TooltipInfo';

export default function KPICard({ title, value, sub, sub2, icon: Icon, color = 'blue', tooltip }) {
  const colors = {
    blue:   'from-blue-50 to-blue-100/50 border-blue-200 text-blue-700',
    red:    'from-red-50 to-red-100/50 border-red-200 text-red-700',
    green:  'from-green-50 to-green-100/50 border-green-200 text-green-700',
    amber:  'from-amber-50 to-amber-100/50 border-amber-200 text-amber-700',
    purple: 'from-purple-50 to-purple-100/50 border-purple-200 text-purple-700',
  };
  const iconColors = {
    blue:   'bg-blue-100 text-blue-600',
    red:    'bg-red-100 text-red-600',
    green:  'bg-green-100 text-green-600',
    amber:  'bg-amber-100 text-amber-600',
    purple: 'bg-purple-100 text-purple-600',
  };

  return (
    <div className={`bg-gradient-to-br ${colors[color]} border rounded-2xl p-5`}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-1">
          <p className="text-xs font-semibold uppercase tracking-wide opacity-70 leading-tight">{title}</p>
          {tooltip && <TooltipInfo text={tooltip} />}
        </div>
        {Icon && (
          <span className={`p-2 rounded-xl ${iconColors[color]}`}>
            <Icon className="w-4 h-4" />
          </span>
        )}
      </div>
      <p className="text-2xl font-bold text-slate-800 leading-none">{value}</p>
      {sub  && <p className="text-xs mt-1.5 opacity-70">{sub}</p>}
      {sub2 && <p className="text-xs mt-0.5 opacity-60 italic">{sub2}</p>}
    </div>
  );
}

import { useState, useMemo, useEffect } from 'react';
import { periodoLabel } from './MetasRecuperacao';

const COBRADORES_KEY = 'mj_cobradores';
const METAS_KEY      = 'mj_metas';
const RECUPERADOS_KEY = 'mj_comissao_recuperados';

const load = (key, def) => { try { return JSON.parse(localStorage.getItem(key)) ?? def; } catch { return def; } };
const save = (key, val) => localStorage.setItem(key, JSON.stringify(val));

const ANOS        = Array.from({ length: 6 }, (_, i) => String(new Date().getFullYear() - 2 + i));
const MESES_NUM   = ['01','02','03','04','05','06','07','08','09','10','11','12'];
const MESES_LABEL = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const TRIMS       = ['Q1','Q2','Q3','Q4'];
const TRIMS_LABEL = ['Q1 — Jan/Mar','Q2 — Abr/Jun','Q3 — Jul/Set','Q4 — Out/Dez'];

const fmt  = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const fPct = v => `${Number(v || 0).toFixed(1)}%`;

function SemaforoTag({ pct }) {
  const cls = pct >= 100
    ? 'text-green-700 bg-green-50 ring-green-200'
    : pct >= 80
    ? 'text-amber-700 bg-amber-50 ring-amber-200'
    : 'text-red-700 bg-red-50 ring-red-200';
  return (
    <span className={`inline-block text-xs font-bold px-2 py-0.5 rounded-full ring-1 ${cls}`}>
      {fPct(pct)}
    </span>
  );
}

export default function ComissaoCobradores() {
  const cobradores  = useMemo(() => load(COBRADORES_KEY, []), []);
  const metas       = useMemo(() => load(METAS_KEY,      []), []);
  const [recuperados, setRecuperados] = useState(() => load(RECUPERADOS_KEY, {}));

  const [tipo, setTipo] = useState('mensal');
  const [ano,  setAno]  = useState(String(new Date().getFullYear()));
  const [mes,  setMes]  = useState(String(new Date().getMonth() + 1).padStart(2, '0'));
  const [trim, setTrim] = useState('Q1');

  useEffect(() => save(RECUPERADOS_KEY, recuperados), [recuperados]);

  const periodo = tipo === 'mensal'     ? `${ano}-${mes}`
                : tipo === 'trimestral' ? `${ano}-${trim}`
                : ano;

  const metasDoPeriodo = useMemo(() =>
    metas.filter(m => m.tipo === tipo && m.periodo === periodo),
    [metas, tipo, periodo]
  );

  const linhas = useMemo(() =>
    metasDoPeriodo.map(m => {
      const cobrador  = cobradores.find(c => c.id === m.cobradorId);
      const rec       = parseFloat(recuperados[m.id] || 0) || 0;
      const pctMeta   = m.valor > 0 ? (rec / m.valor) * 100 : 0;
      const comissao  = rec * (m.taxa / 100);
      return { ...m, nome: cobrador?.nome ?? '—', recuperado: rec, pctMeta, comissao };
    }),
    [metasDoPeriodo, cobradores, recuperados]
  );

  const totais = useMemo(() => ({
    meta:       linhas.reduce((s, l) => s + l.valor,      0),
    recuperado: linhas.reduce((s, l) => s + l.recuperado, 0),
    comissao:   linhas.reduce((s, l) => s + l.comissao,   0),
  }), [linhas]);

  const setRec = (id, val) => setRecuperados(prev => ({ ...prev, [id]: val }));

  return (
    <div className="space-y-6">
      {/* Seletor de período */}
      <div className="card flex flex-wrap items-center gap-3">
        <p className="text-sm font-semibold text-slate-700 mr-1">Período</p>

        <select
          value={tipo}
          onChange={e => setTipo(e.target.value)}
          className="text-sm rounded-lg border border-slate-200 px-3 py-1.5 outline-none focus:ring-2 focus:ring-blue-200 bg-white"
        >
          <option value="mensal">Mensal</option>
          <option value="trimestral">Trimestral</option>
          <option value="anual">Anual</option>
        </select>

        <select
          value={ano}
          onChange={e => setAno(e.target.value)}
          className="text-sm rounded-lg border border-slate-200 px-3 py-1.5 outline-none focus:ring-2 focus:ring-blue-200 bg-white"
        >
          {ANOS.map(a => <option key={a}>{a}</option>)}
        </select>

        {tipo === 'mensal' && (
          <select
            value={mes}
            onChange={e => setMes(e.target.value)}
            className="text-sm rounded-lg border border-slate-200 px-3 py-1.5 outline-none focus:ring-2 focus:ring-blue-200 bg-white"
          >
            {MESES_NUM.map((m, i) => <option key={m} value={m}>{MESES_LABEL[i]}</option>)}
          </select>
        )}

        {tipo === 'trimestral' && (
          <select
            value={trim}
            onChange={e => setTrim(e.target.value)}
            className="text-sm rounded-lg border border-slate-200 px-3 py-1.5 outline-none focus:ring-2 focus:ring-blue-200 bg-white"
          >
            {TRIMS.map((q, i) => <option key={q} value={q}>{TRIMS_LABEL[i]}</option>)}
          </select>
        )}

        <span className="text-xs text-slate-500 ml-auto font-medium">
          {periodoLabel(tipo, periodo)}
        </span>
      </div>

      {/* KPIs de totais */}
      {linhas.length > 0 && (
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: 'Total das Metas',   value: fmt(totais.meta),       color: 'text-blue-600',   ring: 'ring-blue-100'   },
            { label: 'Total Recuperado',  value: fmt(totais.recuperado), color: 'text-green-600',  ring: 'ring-green-100'  },
            { label: 'Total de Comissão', value: fmt(totais.comissao),   color: 'text-purple-600', ring: 'ring-purple-100' },
          ].map(k => (
            <div key={k.label} className={`card ring-1 ${k.ring}`}>
              <p className="text-xs text-slate-500 mb-1">{k.label}</p>
              <p className={`text-2xl font-bold ${k.color}`}>{k.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Tabela de comissão */}
      {metasDoPeriodo.length === 0 ? (
        <div className="card text-center py-16 space-y-2">
          <p className="text-sm text-slate-500 font-medium">Nenhuma meta encontrada para <span className="text-slate-700">{periodoLabel(tipo, periodo)}</span>.</p>
          <p className="text-xs text-slate-400">Cadastre metas individuais na página <strong>Metas de Recuperação</strong>.</p>
        </div>
      ) : (
        <div className="card overflow-auto">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-700">
              Comissão — {periodoLabel(tipo, periodo)}
            </h2>
            <p className="text-xs text-slate-400">Informe o valor recuperado por cada cobrador</p>
          </div>

          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100">
                <th className="text-left py-2 pr-4 text-xs font-semibold text-slate-500 uppercase tracking-wide">Cobrador</th>
                <th className="text-left py-2 pr-4 text-xs font-semibold text-slate-500 uppercase tracking-wide">Meta</th>
                <th className="text-left py-2 pr-4 text-xs font-semibold text-slate-500 uppercase tracking-wide">Recuperado (R$)</th>
                <th className="text-left py-2 pr-4 text-xs font-semibold text-slate-500 uppercase tracking-wide">% da Meta</th>
                <th className="text-left py-2 pr-4 text-xs font-semibold text-slate-500 uppercase tracking-wide">Taxa</th>
                <th className="text-right py-2 text-xs font-semibold text-slate-500 uppercase tracking-wide">Comissão</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map(l => (
                <tr key={l.id} className="border-b border-slate-50 hover:bg-slate-50">
                  <td className="py-3 pr-4 font-medium text-slate-700">{l.nome}</td>
                  <td className="py-3 pr-4 text-blue-600 font-semibold">{fmt(l.valor)}</td>
                  <td className="py-3 pr-4">
                    <input
                      type="number"
                      min="0"
                      value={recuperados[l.id] ?? ''}
                      onChange={e => setRec(l.id, e.target.value)}
                      placeholder="0"
                      className="w-40 text-sm rounded-lg border border-slate-200 px-3 py-1.5 outline-none focus:ring-2 focus:ring-blue-200"
                    />
                  </td>
                  <td className="py-3 pr-4">
                    <SemaforoTag pct={l.pctMeta} />
                  </td>
                  <td className="py-3 pr-4 text-slate-500">{l.taxa}%</td>
                  <td className="py-3 text-right">
                    <span className="font-bold text-purple-600">{fmt(l.comissao)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50">
                <td className="py-2.5 pr-4 font-bold text-slate-700">Total</td>
                <td className="py-2.5 pr-4 font-bold text-blue-600">{fmt(totais.meta)}</td>
                <td className="py-2.5 pr-4 font-bold text-green-600">{fmt(totais.recuperado)}</td>
                <td className="py-2.5 pr-4">
                  <SemaforoTag pct={totais.meta > 0 ? (totais.recuperado / totais.meta) * 100 : 0} />
                </td>
                <td className="py-2.5 pr-4" />
                <td className="py-2.5 text-right font-bold text-purple-600">{fmt(totais.comissao)}</td>
              </tr>
            </tfoot>
          </table>

          <p className="text-xs text-slate-400 mt-3">
            Os valores recuperados são salvos automaticamente. Comissão = valor recuperado × taxa de comissão definida na meta.
          </p>
        </div>
      )}
    </div>
  );
}

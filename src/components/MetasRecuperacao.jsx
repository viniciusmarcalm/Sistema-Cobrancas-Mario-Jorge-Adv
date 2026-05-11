import { useState, useMemo, useEffect } from 'react';
import { Plus, Trash2, Edit2, Check, X } from 'lucide-react';

const COBRADORES_KEY = 'mj_cobradores';
const METAS_KEY      = 'mj_metas';

const load = (key, def) => { try { return JSON.parse(localStorage.getItem(key)) ?? def; } catch { return def; } };
const save = (key, val) => localStorage.setItem(key, JSON.stringify(val));
const uid  = () => Math.random().toString(36).slice(2, 10);

const ANOS        = Array.from({ length: 6 }, (_, i) => String(new Date().getFullYear() - 2 + i));
const MESES_NUM   = ['01','02','03','04','05','06','07','08','09','10','11','12'];
const MESES_LABEL = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const TRIMS       = ['Q1','Q2','Q3','Q4'];
const TRIMS_LABEL = ['Q1 — Jan/Mar','Q2 — Abr/Jun','Q3 — Jul/Set','Q4 — Out/Dez'];

export function periodoLabel(tipo, periodo) {
  if (tipo === 'mensal') {
    const [y, m] = periodo.split('-');
    return `${MESES_LABEL[parseInt(m) - 1]}/${y}`;
  }
  if (tipo === 'trimestral') {
    const [y, q] = periodo.split('-');
    return `${TRIMS_LABEL[parseInt(q[1]) - 1]}/${y}`;
  }
  return periodo;
}

// Verifica se uma data cai dentro do período da meta (para progresso da equipe)
function recuperadoNoPeriodo(rows, tipo, periodo, currentMonth) {
  return rows
    .filter(r => {
      if (!r.competenciaKey || r.competenciaKey >= currentMonth) return false;
      if (r.situacao !== 'recebida' || !r.dataPagamento) return false;
      const pd = r.dataPagamento;
      const payKey = `${pd.getFullYear()}-${String(pd.getMonth() + 1).padStart(2, '0')}`;
      if (tipo === 'mensal') return payKey === periodo;
      if (tipo === 'trimestral') {
        const [y, q] = periodo.split('-');
        const qNum   = parseInt(q[1]);
        const payYear = pd.getFullYear();
        const payMon  = pd.getMonth() + 1; // 1-12
        const qStart  = (qNum - 1) * 3 + 1;
        return String(payYear) === y && payMon >= qStart && payMon < qStart + 3;
      }
      if (tipo === 'anual') return String(pd.getFullYear()) === periodo;
      return false;
    })
    .reduce((s, r) => s + (r.valor || 0), 0);
}

const fmt = v => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

const FORM_EMPTY = { cobradorId: '', tipo: 'mensal', ano: String(new Date().getFullYear()), mes: String(new Date().getMonth() + 1).padStart(2, '0'), trim: 'Q1', valor: '', taxa: '' };

export default function MetasRecuperacao({ rows }) {
  const [cobradores, setCobradores] = useState(() => load(COBRADORES_KEY, []));
  const [metas,      setMetas]      = useState(() => load(METAS_KEY,      []));
  const [section,    setSection]    = useState('metas'); // 'metas' | 'cobradores'

  const [novoCobrador, setNovoCobrador] = useState('');
  const [form,         setForm]         = useState(FORM_EMPTY);
  const [editingId,    setEditingId]    = useState(null);

  useEffect(() => save(COBRADORES_KEY, cobradores), [cobradores]);
  useEffect(() => save(METAS_KEY,      metas),      [metas]);

  const currentMonth = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }, []);

  // ── Cobradores ────────────────────────────────────────────────────────────
  const addCobrador = () => {
    const nome = novoCobrador.trim();
    if (!nome) return;
    setCobradores(prev => [...prev, { id: uid(), nome }]);
    setNovoCobrador('');
  };

  const removeCobrador = id => {
    setCobradores(prev => prev.filter(c => c.id !== id));
    setMetas(prev => prev.filter(m => m.cobradorId !== id));
  };

  // ── Metas ─────────────────────────────────────────────────────────────────
  const getPeriodo = () => {
    if (form.tipo === 'mensal')     return `${form.ano}-${form.mes}`;
    if (form.tipo === 'trimestral') return `${form.ano}-${form.trim}`;
    return form.ano;
  };

  const saveMeta = () => {
    if (!form.cobradorId || !form.valor) return;
    const meta = {
      id:          editingId || uid(),
      cobradorId:  form.cobradorId,
      tipo:        form.tipo,
      periodo:     getPeriodo(),
      valor:       parseFloat(form.valor),
      taxa:        parseFloat(form.taxa) || 0,
    };
    setMetas(prev => editingId
      ? prev.map(m => m.id === editingId ? meta : m)
      : [...prev, meta]
    );
    setEditingId(null);
    setForm(FORM_EMPTY);
  };

  const startEdit = m => {
    setEditingId(m.id);
    let ano = '', mes = '01', trim = 'Q1';
    if (m.tipo === 'mensal')         [ano, mes]  = m.periodo.split('-');
    else if (m.tipo === 'trimestral') [ano, trim] = m.periodo.split('-');
    else ano = m.periodo;
    setForm({ cobradorId: m.cobradorId, tipo: m.tipo, ano, mes, trim, valor: String(m.valor), taxa: String(m.taxa) });
  };

  const cancelEdit = () => { setEditingId(null); setForm(FORM_EMPTY); };

  const cobradorNome = id => cobradores.find(c => c.id === id)?.nome ?? '—';

  // Progresso da equipe por meta
  const metasComProgresso = useMemo(() =>
    [...metas]
      .sort((a, b) => b.periodo.localeCompare(a.periodo))
      .map(m => {
        const rec    = recuperadoNoPeriodo(rows, m.tipo, m.periodo, currentMonth);
        const pctMeta = m.valor > 0 ? (rec / m.valor) * 100 : 0;
        return { ...m, recEquipe: rec, pctMeta };
      }),
    [metas, rows, currentMonth]
  );

  const semaforoClass = pct =>
    pct >= 100 ? 'text-green-600 bg-green-50 ring-green-200'
    : pct >= 80 ? 'text-amber-600 bg-amber-50 ring-amber-200'
    : 'text-red-600 bg-red-50 ring-red-200';

  return (
    <div className="space-y-6">
      {/* Navegação de seção */}
      <div className="flex gap-2">
        {[['metas', 'Metas'], ['cobradores', 'Cobradores']].map(([id, label]) => (
          <button
            key={id}
            onClick={() => setSection(id)}
            className={`px-4 py-2 rounded-lg text-sm font-medium cursor-pointer transition-colors ${
              section === id ? 'bg-blue-600 text-white shadow-sm' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ── Seção Cobradores ────────────────────────────────────────────────── */}
      {section === 'cobradores' && (
        <div className="card space-y-4">
          <h2 className="text-sm font-semibold text-slate-700">Cobradores Cadastrados</h2>
          <div className="flex gap-2">
            <input
              value={novoCobrador}
              onChange={e => setNovoCobrador(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && addCobrador()}
              placeholder="Nome do cobrador"
              className="flex-1 text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200"
            />
            <button
              onClick={addCobrador}
              className="flex items-center gap-1.5 bg-blue-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-700 cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" /> Adicionar
            </button>
          </div>
          {cobradores.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">Nenhum cobrador cadastrado</p>
          ) : (
            <ul className="space-y-2">
              {cobradores.map(c => (
                <li key={c.id} className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-slate-50">
                  <span className="text-sm font-medium text-slate-700">{c.nome}</span>
                  <button
                    onClick={() => removeCobrador(c.id)}
                    className="text-slate-400 hover:text-red-500 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* ── Seção Metas ─────────────────────────────────────────────────────── */}
      {section === 'metas' && (
        <>
          {/* Formulário */}
          <div className="card space-y-4">
            <h2 className="text-sm font-semibold text-slate-700">{editingId ? 'Editar Meta' : 'Nova Meta'}</h2>

            <div className="flex flex-wrap gap-3">
              {/* Cobrador */}
              <select
                value={form.cobradorId}
                onChange={e => setForm(f => ({ ...f, cobradorId: e.target.value }))}
                className="text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 bg-white min-w-[160px]"
              >
                <option value="">Cobrador</option>
                {cobradores.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>

              {/* Tipo */}
              <select
                value={form.tipo}
                onChange={e => setForm(f => ({ ...f, tipo: e.target.value }))}
                className="text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 bg-white"
              >
                <option value="mensal">Mensal</option>
                <option value="trimestral">Trimestral</option>
                <option value="anual">Anual</option>
              </select>

              {/* Ano */}
              <select
                value={form.ano}
                onChange={e => setForm(f => ({ ...f, ano: e.target.value }))}
                className="text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 bg-white"
              >
                {ANOS.map(a => <option key={a}>{a}</option>)}
              </select>

              {/* Mês */}
              {form.tipo === 'mensal' && (
                <select
                  value={form.mes}
                  onChange={e => setForm(f => ({ ...f, mes: e.target.value }))}
                  className="text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 bg-white"
                >
                  {MESES_NUM.map((m, i) => <option key={m} value={m}>{MESES_LABEL[i]}</option>)}
                </select>
              )}

              {/* Trimestre */}
              {form.tipo === 'trimestral' && (
                <select
                  value={form.trim}
                  onChange={e => setForm(f => ({ ...f, trim: e.target.value }))}
                  className="text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 bg-white"
                >
                  {TRIMS.map((q, i) => <option key={q} value={q}>{TRIMS_LABEL[i]}</option>)}
                </select>
              )}

              {/* Valor */}
              <input
                type="number"
                min="0"
                placeholder="Meta (R$)"
                value={form.valor}
                onChange={e => setForm(f => ({ ...f, valor: e.target.value }))}
                className="text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 w-36"
              />

              {/* Taxa de comissão */}
              <input
                type="number"
                min="0"
                max="100"
                step="0.1"
                placeholder="Comissão %"
                value={form.taxa}
                onChange={e => setForm(f => ({ ...f, taxa: e.target.value }))}
                className="text-sm rounded-lg border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 w-32"
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={saveMeta}
                disabled={!form.cobradorId || !form.valor}
                className="flex items-center gap-1.5 bg-blue-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-40 cursor-pointer transition-colors"
              >
                <Check className="w-4 h-4" /> {editingId ? 'Salvar alteração' : 'Adicionar meta'}
              </button>
              {editingId && (
                <button
                  onClick={cancelEdit}
                  className="flex items-center gap-1.5 border border-slate-200 text-slate-600 text-sm px-4 py-2 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  <X className="w-4 h-4" /> Cancelar
                </button>
              )}
            </div>
            {cobradores.length === 0 && (
              <p className="text-xs text-amber-600">
                Nenhum cobrador cadastrado. Acesse a aba <strong>Cobradores</strong> para adicionar.
              </p>
            )}
          </div>

          {/* Lista de metas */}
          {metas.length === 0 ? (
            <div className="card text-center py-14 text-slate-400 text-sm">
              Nenhuma meta cadastrada ainda.
            </div>
          ) : (
            <div className="card overflow-auto">
              <h2 className="text-sm font-semibold text-slate-700 mb-4">Metas Cadastradas</h2>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100">
                    {['Cobrador', 'Tipo', 'Período', 'Meta', 'Comissão %', 'Rec. Equipe*', '% Meta', ''].map(h => (
                      <th key={h} className="text-left py-2 pr-4 text-xs font-semibold text-slate-500 uppercase tracking-wide last:text-right">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {metasComProgresso.map(m => (
                    <tr key={m.id} className="border-b border-slate-50 hover:bg-slate-50">
                      <td className="py-2.5 pr-4 font-medium text-slate-700">{cobradorNome(m.cobradorId)}</td>
                      <td className="py-2.5 pr-4 capitalize text-slate-500">{m.tipo}</td>
                      <td className="py-2.5 pr-4 text-slate-600">{periodoLabel(m.tipo, m.periodo)}</td>
                      <td className="py-2.5 pr-4 font-semibold text-blue-600">{fmt(m.valor)}</td>
                      <td className="py-2.5 pr-4 text-slate-600">{m.taxa}%</td>
                      <td className="py-2.5 pr-4 text-green-600 font-medium">{fmt(m.recEquipe)}</td>
                      <td className="py-2.5 pr-4">
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ring-1 ${semaforoClass(m.pctMeta)}`}>
                          {m.pctMeta.toFixed(1)}%
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="flex gap-2 justify-end">
                          <button onClick={() => startEdit(m)} className="text-slate-400 hover:text-blue-500 cursor-pointer transition-colors">
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => setMetas(prev => prev.filter(x => x.id !== m.id))} className="text-slate-400 hover:text-red-500 cursor-pointer transition-colors">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-xs text-slate-400 mt-3">
                * Rec. Equipe = total recuperado de dinheiro velho pela equipe no período (da base importada). Para atribuição individual, use a página de Comissão.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}

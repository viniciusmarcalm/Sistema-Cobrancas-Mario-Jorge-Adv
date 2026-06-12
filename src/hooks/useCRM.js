import { useState, useCallback } from 'react';

const CRM_KEY = 'mj_crm_v1';
const genId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

function load() {
  try {
    const raw = localStorage.getItem(CRM_KEY);
    if (!raw) return { clientes: [], metas: {} };
    const parsed = JSON.parse(raw);
    // migrate: add metas if missing
    if (!parsed.metas) parsed.metas = {};
    return parsed;
  } catch {
    return { clientes: [], metas: {} };
  }
}

function persist(state) {
  try { localStorage.setItem(CRM_KEY, JSON.stringify(state)); } catch {}
}

export function useCRM() {
  const [state, setState] = useState(load);

  const update = useCallback((updater) => {
    setState(prev => {
      const next = updater(prev);
      persist(next);
      return next;
    });
  }, []);

  const addCliente = useCallback((data) => {
    const id = genId();
    const now = new Date().toISOString();
    update(s => ({
      ...s,
      clientes: [{
        id,
        nome: data.nome || 'Sem nome',
        documento: data.documento || '',
        celular: data.celular || '',
        email: data.email || '',
        segmento: data.segmento || 'Outros',
        responsavel: data.responsavel || '',
        valorAberto: data.valorAberto || 0,
        diasMaxAtraso: data.diasMaxAtraso || 0,
        prioridade: data.prioridade || 'baixa',
        status: 'aguardando',
        tags: [],
        interacoes: [],
        criadoEm: now,
        atualizadoEm: now,
      }, ...s.clientes],
    }));
    return id;
  }, [update]);

  const findOrAddCliente = useCallback((data, currentClientes) => {
    const existing = currentClientes.find(c =>
      (data.documento && c.documento && c.documento === data.documento) ||
      c.nome === data.nome
    );
    if (existing) return existing.id;
    return addCliente(data);
  }, [addCliente]);

  const updateCliente = useCallback((id, changes) => {
    update(s => ({
      ...s,
      clientes: s.clientes.map(c =>
        c.id === id ? { ...c, ...changes, atualizadoEm: new Date().toISOString() } : c
      ),
    }));
  }, [update]);

  const removeCliente = useCallback((id) => {
    update(s => ({ ...s, clientes: s.clientes.filter(c => c.id !== id) }));
  }, [update]);

  const addInteracao = useCallback((clienteId, interacao) => {
    const now = new Date().toISOString();
    update(s => ({
      ...s,
      clientes: s.clientes.map(c =>
        c.id === clienteId
          ? {
              ...c,
              atualizadoEm: now,
              interacoes: [{ id: genId(), ...interacao, data: now }, ...c.interacoes],
            }
          : c
      ),
    }));
  }, [update]);

  // metas: { 'YYYY-MM': valorMeta }
  const setMeta = useCallback((mesKey, valorMeta) => {
    update(s => ({
      ...s,
      metas: { ...s.metas, [mesKey]: Number(valorMeta) || 0 },
    }));
  }, [update]);

  return {
    clientes: state.clientes,
    metas: state.metas,
    addCliente,
    findOrAddCliente,
    updateCliente,
    removeCliente,
    addInteracao,
    setMeta,
  };
}

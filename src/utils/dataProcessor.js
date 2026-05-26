import { getAgingBucket } from './formatters';

// ─── KPIs Gerais ──────────────────────────────────────────────────────────────
/**
 * Receita  = situação "Recebida" → coluna Valor / Valor Líquido
 * Inadimpl = situação "Vencida"  → coluna Valor / Valor Líquido
 * % Inadimplência = Vencido / (Recebido + Vencido) × 100
 */
export function computeKPIs(rows) {
  const recebidas = rows.filter(r => r.situacao === 'recebida');
  const vencidas  = rows.filter(r => r.situacao === 'vencida');

  const totalRecebido        = recebidas.reduce((s, r) => s + r.valor, 0);
  const totalRecebidoLiquido = recebidas.reduce((s, r) => s + (r.valorLiquido || r.valor), 0);
  const totalVencido         = vencidas.reduce((s, r)  => s + r.valor, 0);
  const totalVencidoLiquido  = vencidas.reduce((s, r)  => s + (r.valorLiquido || r.valor), 0);

  const base = totalRecebido + totalVencido;
  const pctInadimplencia = base > 0 ? (totalVencido / base) * 100 : 0;
  const ticketMedio      = vencidas.length > 0 ? totalVencido / vencidas.length : 0;

  // Aging: apenas vencidas, por vencimentoOriginal || vencimento
  const AGING_KEYS = ['Vencimento futuro', '1–30 dias', '31–60 dias', '61–90 dias', '91–120 dias', '121–180 dias', '181–360 dias', '360+ dias'];
  const agingBuckets = Object.fromEntries(AGING_KEYS.map(k => [k, { count: 0, valor: 0, valorLiquido: 0 }]));

  vencidas.forEach(r => {
    const b = r.agingBucket;
    if (agingBuckets[b]) {
      agingBuckets[b].count++;
      agingBuckets[b].valor        += r.valor;
      agingBuckets[b].valorLiquido += r.valorLiquido || r.valor;
    }
  });

  return {
    // Receita
    totalRecebido,
    totalRecebidoLiquido,
    totalRecebidas: recebidas.length,
    // Inadimplência
    totalVencido,
    totalVencidoLiquido,
    totalVencidas: vencidas.length,
    // Percentual
    pctInadimplencia,
    ticketMedio,
    // Meta
    totalRegistros: rows.length,
    agingBuckets,
    // Aliases para compatibilidade
    totalAberto:       totalVencido,
    totalPago:         totalRecebido,
    totalInadimplentes: vencidas.length,
  };
}

// ─── Temporal por Competência (tabela-resumo) ─────────────────────────────────
/**
 * Agrupa por Vencimento Original (ou Vencimento) para visão de carteira por competência.
 * Recebida e Vencida são as categorias principais.
 */
export function computeTemporalData(rows) {
  const byComp = {};

  rows.forEach(r => {
    const key = r.competenciaKey;
    if (!key || key === 'Sem data') return;
    if (!byComp[key]) {
      byComp[key] = {
        key,
        label: r.competenciaLabel,
        valorRecebido: 0, valorRecebidoLiquido: 0, countRecebido: 0,
        valorVencido:  0, valorVencidoLiquido: 0,  countVencido:  0,
        valorPendente: 0, countPendente: 0,
        valorConfirmado: 0, countConfirmado: 0,
        count: 0,
      };
    }
    const c = byComp[key];
    c.count++;
    if (r.situacao === 'recebida') {
      c.valorRecebido        += r.valor;
      c.valorRecebidoLiquido += r.valorLiquido || r.valor;
      c.countRecebido++;
    } else if (r.situacao === 'vencida') {
      c.valorVencido        += r.valor;
      c.valorVencidoLiquido += r.valorLiquido || r.valor;
      c.countVencido++;
    } else if (r.situacao === 'pendente') {
      c.valorPendente += r.valor;
      c.countPendente++;
    } else if (r.situacao === 'confirmada') {
      c.valorConfirmado += r.valor;
      c.countConfirmado++;
    }
  });

  const result = Object.values(byComp).sort((a, b) => a.key.localeCompare(b.key));
  // Backward-compat aliases used by charts
  result.forEach(d => {
    d.valorAberto = d.valorVencido;
    d.valorPago   = d.valorRecebido;
  });
  return result;
}

// ─── Recebimento por Data de Pagamento (gráfico de barras) ────────────────────
/**
 * Agrupa por Data de Pagamento (mês).
 * Fonte: situação "Recebida", coluna "Data de Pagamento".
 */
export function computeRecebimentoTemporal(rows) {
  const byComp = {};
  rows
    .filter(r => r.situacao === 'recebida' && r.dataPagamento)
    .forEach(r => {
      const d = r.dataPagamento;
      const key   = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
      if (!byComp[key]) byComp[key] = { key, label, valor: 0, valorLiquido: 0, count: 0 };
      byComp[key].valor        += r.valor;
      byComp[key].valorLiquido += r.valorLiquido || r.valor;
      byComp[key].count++;
    });
  return Object.values(byComp).sort((a, b) => a.key.localeCompare(b.key));
}

// ─── Inadimplência por Vencimento Original (gráfico de barras) ────────────────
/**
 * Agrupa por Vencimento Original (mês).
 * Fonte: situação "Vencida", coluna "Vencimento Original".
 */
export function computeInadimplenciaTemporal(rows) {
  const byComp = {};
  rows
    .filter(r => r.situacao === 'vencida')
    .forEach(r => {
      const d = r.vencimentoOriginal || r.vencimento;
      if (!d) return;
      const key   = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
      if (!byComp[key]) byComp[key] = { key, label, valor: 0, valorLiquido: 0, count: 0 };
      byComp[key].valor        += r.valor;
      byComp[key].valorLiquido += r.valorLiquido || r.valor;
      byComp[key].count++;
    });
  return Object.values(byComp).sort((a, b) => a.key.localeCompare(b.key));
}

// ─── Ranking de Clientes ──────────────────────────────────────────────────────
export function computeClientRanking(rows) {
  const byCliente = {};

  rows.forEach(r => {
    const clientKey = r.nome || r.documento || `_sem_id_${r._idx}`;
    const key = clientKey;
    if (!byCliente[key]) {
      byCliente[key] = {
        nome: r.nome || r.documento || 'Desconhecido',
        documento: r.documento || '—',
        email: r.email || '—',
        celular: r.celular || '—',
        segmento: r.segmento,
        valorAberto: 0,      // vencidas
        valorTotal: 0,       // todos os registros
        valorPago: 0,        // recebidas
        diasMaxAtraso: 0,
        count: 0,
        countVencido: 0,
        prioridade: 'baixa',
        acaoRecomendada: '',
        responsavel: r.responsavel || r.grupos || '—',
      };
    }
    const c = byCliente[key];
    c.valorAberto += r.valorAberto;         // só vencidas (campo já derivado no parser)
    c.valorTotal  += r.valor;
    c.valorPago   += r.situacao === 'recebida' ? r.valor : 0;
    c.diasMaxAtraso = Math.max(c.diasMaxAtraso, r.diasAtraso || 0);
    c.count++;
    if (r.situacao === 'vencida') c.countVencido++;
  });

  const list = Object.values(byCliente);

  list.forEach(c => {
    c.score = c.valorAberto * (1 + Math.log1p(c.diasMaxAtraso) / 10);
    if (c.valorAberto > 10000 || c.diasMaxAtraso > 60) c.prioridade = 'alta';
    else if (c.valorAberto > 3000  || c.diasMaxAtraso > 30) c.prioridade = 'media';
    else c.prioridade = 'baixa';

    if (c.diasMaxAtraso <= 0)       c.acaoRecomendada = 'Manter monitoramento';
    else if (c.diasMaxAtraso <= 30) c.acaoRecomendada = 'Lembrete amigável (WhatsApp/E-mail)';
    else if (c.diasMaxAtraso <= 60) c.acaoRecomendada = 'Negociação ativa — propor parcelamento';
    else                             c.acaoRecomendada = 'Medidas rígidas (jurídico / negativação)';
  });

  return list.filter(c => c.valorAberto > 0).sort((a, b) => b.score - a.score);
}

// ─── Pareto ───────────────────────────────────────────────────────────────────
export function computeParetoData(ranking) {
  const total = ranking.reduce((s, c) => s + c.valorAberto, 0);
  let accumulated = 0;
  return ranking.map((c, i) => {
    accumulated += c.valorAberto;
    return {
      ...c,
      rank: i + 1,
      pctAcumulado:  total > 0 ? (accumulated / total) * 100 : 0,
      pctIndividual: total > 0 ? (c.valorAberto / total) * 100 : 0,
    };
  });
}

// ─── Segmentos ────────────────────────────────────────────────────────────────
export function computeSegmentData(rows) {
  const bySeg = {};
  rows.forEach(r => {
    const s = r.segmento;
    if (!bySeg[s]) bySeg[s] = { segmento: s, valorAberto: 0, valorRecebido: 0, valorTotal: 0, count: 0 };
    bySeg[s].valorAberto   += r.valorAberto;
    bySeg[s].valorRecebido += r.situacao === 'recebida' ? r.valor : 0;
    bySeg[s].valorTotal    += r.valor;
    bySeg[s].count++;
  });
  return Object.values(bySeg).sort((a, b) => b.valorAberto - a.valorAberto);
}

// ─── Aging ────────────────────────────────────────────────────────────────────
export function computeAgingData(rows) {
  const ORDER = ['Vencimento futuro', '1–30 dias', '31–60 dias', '61–90 dias', '91–120 dias', '121–180 dias', '181–360 dias', '360+ dias'];
  const buckets = Object.fromEntries(
    ORDER.map(k => [k, { bucket: k, valor: 0, valorLiquido: 0, count: 0 }])
  );

  rows.filter(r => r.situacao === 'vencida').forEach(r => {
    const b = r.agingBucket;
    if (buckets[b]) {
      buckets[b].valor        += r.valor;
      buckets[b].valorLiquido += r.valorLiquido || r.valor;
      buckets[b].count++;
    }
  });

  return ORDER.map(k => buckets[k]);
}

// ─── Composição do Recebimento ────────────────────────────────────────────────
/**
 * Para cada mês de caixa (Data de Pagamento), mostra de quais competências
 * (Vencimento Original) veio o dinheiro.
 *
 * Buckets por diferença em meses entre pagamento e competência:
 *   0  → "No prazo"      (dinheiro "novo")
 *   1  → "1 mês antes"
 *   2  → "2 meses antes"
 *  3+  → "3+ meses antes"
 */
export function monthsDiffCalc(payDate, compDate) {
  return (
    (payDate.getFullYear() - compDate.getFullYear()) * 12 +
    (payDate.getMonth()    - compDate.getMonth())
  );
}

function agingBucket(diff) {
  if (diff <= 0) return 'novo';
  if (diff === 1) return '1m';
  if (diff === 2) return '2m';
  return '3m';
}

export function computeComposicaoRecebimento(rows) {
  const recebidas = rows.filter(r => r.situacao === 'recebida' && r.dataPagamento);
  const byPay = {};

  recebidas.forEach(r => {
    const pd = r.dataPagamento;
    const payKey   = `${pd.getFullYear()}-${String(pd.getMonth() + 1).padStart(2, '0')}`;
    const payLabel = pd.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });

    if (!byPay[payKey]) {
      byPay[payKey] = {
        key: payKey, label: payLabel,
        total: 0, novo: 0, '1m': 0, '2m': 0, '3m': 0,
        countTotal: 0, countNovo: 0, countVelho: 0,
        breakdown: {},
      };
    }

    const e = byPay[payKey];
    e.total      += r.valor;
    e.countTotal++;

    const cd = r.vencimentoOriginal || r.vencimento;
    if (cd) {
      const compKey   = `${cd.getFullYear()}-${String(cd.getMonth() + 1).padStart(2, '0')}`;
      const compLabel = cd.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
      const diff      = monthsDiffCalc(pd, cd);
      const bucket    = agingBucket(diff);

      e[bucket] += r.valor;
      if (bucket === 'novo') e.countNovo++; else e.countVelho++;

      if (!e.breakdown[compKey]) {
        e.breakdown[compKey] = { key: compKey, label: compLabel, valor: 0, count: 0, diff };
      }
      e.breakdown[compKey].valor += r.valor;
      e.breakdown[compKey].count++;
    } else {
      e['3m'] += r.valor;
      e.countVelho++;
    }
  });

  return Object.values(byPay)
    .sort((a, b) => a.key.localeCompare(b.key))
    .map(d => ({
      ...d,
      pctNovo:  d.total > 0 ? (d.novo / d.total) * 100 : 0,
      pctVelho: d.total > 0 ? ((d['1m'] + d['2m'] + d['3m']) / d.total) * 100 : 0,
      breakdown: Object.values(d.breakdown).sort((a, b) => a.key.localeCompare(b.key)),
    }));
}

// ─── Evolução da Taxa de Recebimento (por Data de Pagamento) ─────────────────
/**
 * Agrupa por MÊS DE CAIXA (Data de Pagamento).
 * Para cada mês, do total recebido calcula:
 *   recebidoNovo  = pago no mesmo mês de vencimento (dinheiro novo)
 *   recebidoVelho = pago em mês posterior ao vencimento (recuperação)
 *   pctNovo       = recebidoNovo  / totalRecebido × 100
 *   pctVelho      = recebidoVelho / totalRecebido × 100
 *   → pctNovo + pctVelho = 100% sempre
 *
 * Isso revela a composição da produtividade da cobrança:
 *   pctNovo alto  → equipe cobrando no prazo (eficiência corrente)
 *   pctVelho alto → caixa sustentado por recuperação de dívidas antigas
 */
export function computeEvolucaoRecebimento(rows) {
  // Primeiro mês de competência (vencimentoOriginal) de cada nome único —
  // varre TODOS os registros independente de situação.
  const clientePrimeiroMes = {};
  rows.forEach(r => {
    const key = r.competenciaKey;
    if (!key || key === 'Sem data') return;
    const nome = r.nome || r.documento || `_sem_id_${r._idx}`;
    if (!clientePrimeiroMes[nome] || key < clientePrimeiroMes[nome]) {
      clientePrimeiroMes[nome] = key;
    }
  });

  // Contagem de clientes novos por mês de competência
  const novosPorMes = {};
  Object.values(clientePrimeiroMes).forEach(key => {
    novosPorMes[key] = (novosPorMes[key] || 0) + 1;
  });

  const recebidas = rows.filter(r => r.situacao === 'recebida' && r.dataPagamento);

  const byPay = {};

  recebidas.forEach(r => {
    const pd  = r.dataPagamento;
    const key = `${pd.getFullYear()}-${String(pd.getMonth() + 1).padStart(2, '0')}`;
    const label = pd.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });

    if (!byPay[key]) {
      byPay[key] = {
        key, label,
        totalRecebido: 0,
        recebidoNovo:  0,
        recebidoVelho: 0,
        countTotal: 0,
        countNovo:  0,
        countVelho: 0,
      };
    }

    const e = byPay[key];
    e.totalRecebido += r.valor;
    e.countTotal++;

    // Novo = pago no mesmo mês do vencimento OU antecipado (diff <= 0)
    const cd = r.vencimentoOriginal || r.vencimento;
    if (cd) {
      const diff = monthsDiffCalc(pd, cd);
      if (diff <= 0) {
        e.recebidoNovo += r.valor;
        e.countNovo++;
      } else {
        e.recebidoVelho += r.valor;
        e.countVelho++;
      }
    } else {
      // Sem vencimento: considera velho
      e.recebidoVelho += r.valor;
      e.countVelho++;
    }
  });

  return Object.values(byPay)
    .sort((a, b) => a.key.localeCompare(b.key))
    .map(d => ({
      ...d,
      pctNovo:       d.totalRecebido > 0 ? (d.recebidoNovo  / d.totalRecebido) * 100 : 0,
      pctVelho:      d.totalRecebido > 0 ? (d.recebidoVelho / d.totalRecebido) * 100 : 0,
      novosClientes: novosPorMes[d.key] || 0,
    }));
}

// ─── Eficiência da Cobrança: Arrecadação por Faixa de Atraso ─────────────────
/**
 * Para cada pagamento recebido, classifica em qual faixa de atraso estava
 * (em meses) quando foi quitado.
 * Faixas: 0 (no prazo), 1, 2, 3, 4+ meses.
 */
export function computeArrecadacaoPorFaixa(rows) {
  const KEYS = ['0', '1', '2', '3', '4+'];
  const acc = {
    '0':  { key: '0',  label: 'No prazo',  sub: 'Mesmo mês de vencimento',  color: '#16a34a', valor: 0, count: 0 },
    '1':  { key: '1',  label: '1 mês',     sub: '1 mês de atraso',           color: '#ca8a04', valor: 0, count: 0 },
    '2':  { key: '2',  label: '2 meses',   sub: '2 meses de atraso',          color: '#ea580c', valor: 0, count: 0 },
    '3':  { key: '3',  label: '3 meses',   sub: '3 meses de atraso',          color: '#dc2626', valor: 0, count: 0 },
    '4+': { key: '4+', label: '4+ meses',  sub: '4 ou mais meses de atraso', color: '#7f1d1d', valor: 0, count: 0 },
  };

  const recebidas = rows.filter(r => r.situacao === 'recebida' && r.dataPagamento);

  recebidas.forEach(r => {
    const cd = r.vencimentoOriginal || r.vencimento;
    let k;
    if (!cd) {
      k = '4+';
    } else {
      const diff = monthsDiffCalc(r.dataPagamento, cd);
      if (diff <= 0)      k = '0';
      else if (diff === 1) k = '1';
      else if (diff === 2) k = '2';
      else if (diff === 3) k = '3';
      else                 k = '4+';
    }
    acc[k].valor += r.valor;
    acc[k].count++;
  });

  const total = KEYS.reduce((s, k) => s + acc[k].valor, 0);
  const totalCount = recebidas.length;

  return KEYS.map(k => ({
    ...acc[k],
    pct:      total > 0      ? (acc[k].valor / total)      * 100 : 0,
    pctCount: totalCount > 0 ? (acc[k].count / totalCount) * 100 : 0,
    total,
  }));
}

/**
 * Agrupa recebimentos por cobrador (campo responsavel) e por mês de caixa.
 * Dentro de cada cobrador×mês, quebra em faixas de atraso.
 */
export function computeArrecadacaoPorCobrador(rows) {
  const recebidas = rows.filter(r => r.situacao === 'recebida' && r.dataPagamento);

  // key = "cobrador|||YYYY-MM"
  const byKey = {};

  recebidas.forEach(r => {
    const cobrador = r.responsavel || r.grupos || null;
    if (!cobrador) return;

    const pd  = r.dataPagamento;
    const mes = `${pd.getFullYear()}-${String(pd.getMonth() + 1).padStart(2, '0')}`;
    const mesLabel = pd.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });

    const k = `${cobrador}|||${mes}`;
    if (!byKey[k]) {
      byKey[k] = {
        cobrador, mes, mesLabel,
        total: 0, count: 0,
        f0: 0, f1: 0, f2: 0, f3: 0, f4p: 0,
      };
    }

    const e = byKey[k];
    e.total += r.valor;
    e.count++;

    const cd = r.vencimentoOriginal || r.vencimento;
    if (!cd) { e.f4p += r.valor; return; }
    const diff = monthsDiffCalc(pd, cd);
    if (diff <= 0)      e.f0  += r.valor;
    else if (diff === 1) e.f1  += r.valor;
    else if (diff === 2) e.f2  += r.valor;
    else if (diff === 3) e.f3  += r.valor;
    else                 e.f4p += r.valor;
  });

  const entries = Object.values(byKey)
    .sort((a, b) => a.cobrador.localeCompare(b.cobrador) || a.mes.localeCompare(b.mes))
    .map(e => {
      const velho = e.f1 + e.f2 + e.f3 + e.f4p;
      return {
        ...e,
        velho,
        pctF0:    e.total > 0 ? (e.f0  / e.total) * 100 : 0,
        pctF1:    e.total > 0 ? (e.f1  / e.total) * 100 : 0,
        pctF2:    e.total > 0 ? (e.f2  / e.total) * 100 : 0,
        pctF3:    e.total > 0 ? (e.f3  / e.total) * 100 : 0,
        pctF4p:   e.total > 0 ? (e.f4p / e.total) * 100 : 0,
        pctVelho: e.total > 0 ? (velho / e.total) * 100 : 0,
      };
    });

  // Aggregate per cobrador (all periods combined)
  const byCobradorAgg = {};
  entries.forEach(e => {
    if (!byCobradorAgg[e.cobrador]) {
      byCobradorAgg[e.cobrador] = {
        cobrador: e.cobrador,
        total: 0, count: 0,
        f0: 0, f1: 0, f2: 0, f3: 0, f4p: 0,
        meses: [],
      };
    }
    const a = byCobradorAgg[e.cobrador];
    a.total += e.total; a.count += e.count;
    a.f0 += e.f0; a.f1 += e.f1; a.f2 += e.f2; a.f3 += e.f3; a.f4p += e.f4p;
    a.meses.push(e);
  });

  const cobradores = Object.values(byCobradorAgg)
    .sort((a, b) => b.total - a.total)
    .map(a => {
      const velho = a.f1 + a.f2 + a.f3 + a.f4p;
      return {
        ...a,
        velho,
        pctF0:    a.total > 0 ? (a.f0  / a.total) * 100 : 0,
        pctF1:    a.total > 0 ? (a.f1  / a.total) * 100 : 0,
        pctF2:    a.total > 0 ? (a.f2  / a.total) * 100 : 0,
        pctF3:    a.total > 0 ? (a.f3  / a.total) * 100 : 0,
        pctF4p:   a.total > 0 ? (a.f4p / a.total) * 100 : 0,
        pctVelho: a.total > 0 ? (velho / a.total) * 100 : 0,
      };
    });

  const hasData = cobradores.length > 0;
  return { cobradores, hasData };
}

// ─── Perfil de Inadimplência por Cliente ─────────────────────────────────────
/**
 * Para cada cliente, ordena suas cobranças por Vencimento Original,
 * numera sequencialmente (parcela 1, 2, 3…) e identifica o ponto de quebra:
 * a primeira parcela com situação "vencida".
 *
 * Perfis:
 *  adimplente        — zero vencidas
 *  inadimplente_inicio — vencida desde a 1ª parcela
 *  quebrou           — pagou N parcelas, depois quebrou (clara sequência paga→vencida)
 *  misto             — tem pagas e vencidas em padrão irregular
 */
export function computePerfilInadimplencia(rows) {
  const valid = rows.filter(r => r.vencimentoOriginal || r.vencimento);

  const byCliente = {};
  valid.forEach(r => {
    const clientKey = r.nome || r.documento || `_sem_id_${r._idx}`;
    const nome = r.nome || r.documento || 'Desconhecido';
    if (!byCliente[clientKey]) {
      byCliente[clientKey] = {
        nome,
        segmento: r.segmento,
        responsavel: r.responsavel || r.grupos || null,
        items: [],
      };
    }
    byCliente[clientKey].items.push(r);
  });

  return Object.values(byCliente)
    .map(c => {
      const sorted = [...c.items].sort((a, b) => {
        const da = (a.vencimentoOriginal || a.vencimento).getTime();
        const db = (b.vencimentoOriginal || b.vencimento).getTime();
        return da - db;
      });

      let primeiraVencida = null;
      let totalPagas = 0, totalVencidas = 0;
      let totalValor = 0, valorPago = 0, valorVencido = 0;

      const parcelas = sorted.map((r, i) => {
        const isPaga    = r.situacao === 'recebida';
        const isVencida = r.situacao === 'vencida';
        totalValor += r.valor;
        if (isPaga)    { totalPagas++;   valorPago    += r.valor; }
        if (isVencida) {
          totalVencidas++;
          valorVencido += r.valor;
          if (primeiraVencida === null) primeiraVencida = i + 1;
        }
        return {
          num: i + 1,
          situacao: r.situacao,
          valor: r.valor,
          date: r.vencimentoOriginal || r.vencimento,
          dataPagamento: r.dataPagamento,
          diasAtraso: r.diasAtraso,
          isPaga,
          isVencida,
        };
      });

      // Perfil
      let perfil;
      if (totalVencidas === 0) {
        perfil = 'adimplente';
      } else if (primeiraVencida === 1) {
        perfil = 'inadimplente_inicio';
      } else {
        // Verifica se é padrão limpo: todas pagas antes da quebra, todas vencidas/pendentes depois
        const afterBreak = parcelas.slice(primeiraVencida - 1);
        const cleanBreak = afterBreak.every(p => p.isVencida || p.situacao === 'pendente');
        perfil = cleanBreak ? 'quebrou' : 'misto';
      }

      return {
        nome: c.nome,
        segmento: c.segmento,
        responsavel: c.responsavel,
        totalParcelas: parcelas.length,
        totalPagas,
        totalVencidas,
        totalValor,
        valorPago,
        valorVencido,
        primeiraVencida,
        perfil,
        parcelas,
        pctPago: totalValor > 0 ? (valorPago / totalValor) * 100 : 0,
      };
    })
    .sort((a, b) => b.totalParcelas - a.totalParcelas);
}

// ─── Filtros ──────────────────────────────────────────────────────────────────
/**
 * Suporta dois sistemas de filtro de período:
 *
 * LEGADO  (modo antigo, mantido para compatibilidade):
 *   filters.periodo      = 'Todos' | 'Mês atual' | 'Trimestre' | 'Semestre' | 'Ano atual'
 *   filters.competencia  = 'Todos' | 'YYYY-MM'
 *
 * AVANÇADO (novo):
 *   filters.periodoMode  = 'all' | 'months' | 'range'
 *   filters.selectedMonths = ['YYYY-MM', ...]  (modo 'months')
 *   filters.dateFrom     = 'YYYY-MM-DD'        (modo 'range')
 *   filters.dateTo       = 'YYYY-MM-DD'        (modo 'range')
 *
 * O modo avançado tem precedência quando periodoMode !== 'all'.
 * Data de referência: dataPagamento p/ recebidas; vencimentoOriginal || vencimento p/ demais.
 */
export function filterRows(rows, filters) {
  return rows.filter(r => {
    // ── Filtros dimensionais ──────────────────────────────────────────────────
    if (filters.segmento  && filters.segmento  !== 'Todos' && r.segmento  !== filters.segmento)  return false;
    if (filters.situacao  && filters.situacao  !== 'Todos' && r.situacao  !== filters.situacao)  return false;
    if (filters.prioridade && filters.prioridade !== 'Todos' && r.prioridade !== filters.prioridade) return false;
    if (filters.grupos && filters.grupos.length > 0 && !filters.grupos.includes(r.grupos)) return false;

    // ── Filtro de valor ───────────────────────────────────────────────────────
    if (filters.valorMin !== undefined && filters.valorMin !== '' && filters.valorMin !== null) {
      if (r.valor < Number(filters.valorMin)) return false;
    }
    if (filters.valorMax !== undefined && filters.valorMax !== '' && filters.valorMax !== null) {
      if (r.valor > Number(filters.valorMax)) return false;
    }

    // ── Filtro de período avançado ────────────────────────────────────────────
    const periodoMode = filters.periodoMode ?? 'all';

    if (periodoMode === 'months') {
      // Recebidas: data de pagamento. Demais: competência (Vencimento Original)
      const months = filters.selectedMonths ?? [];
      if (months.length > 0) {
        if (r.situacao === 'recebida' && r.dataPagamento) {
          const pd = r.dataPagamento;
          const payKey = `${pd.getFullYear()}-${String(pd.getMonth() + 1).padStart(2, '0')}`;
          if (!months.includes(payKey)) return false;
        } else {
          if (!months.includes(r.competenciaKey)) return false;
        }
      }

    } else if (periodoMode === 'range') {
      // Data de referência: pagamento para recebidas, vencimento para demais
      const ref = (r.situacao === 'recebida' && r.dataPagamento)
        ? r.dataPagamento
        : (r.vencimentoOriginal || r.vencimento);
      if (!ref) return false;
      if (filters.dateFrom) {
        const from = new Date(filters.dateFrom + 'T00:00:00');
        if (ref < from) return false;
      }
      if (filters.dateTo) {
        const to = new Date(filters.dateTo + 'T23:59:59');
        if (ref > to) return false;
      }

    } else {
      // ── Filtro legado ────────────────────────────────────────────────────────
      if (filters.periodo && filters.periodo !== 'Todos') {
        const ref = (r.situacao === 'recebida' && r.dataPagamento)
          ? r.dataPagamento
          : (r.vencimentoOriginal || r.vencimento);
        if (!ref) return false;
        const today = new Date();
        if (filters.periodo === 'Mês atual') {
          if (ref.getMonth() !== today.getMonth() || ref.getFullYear() !== today.getFullYear()) return false;
        } else if (filters.periodo === 'Trimestre') {
          const q = Math.floor(today.getMonth() / 3);
          if (Math.floor(ref.getMonth() / 3) !== q || ref.getFullYear() !== today.getFullYear()) return false;
        } else if (filters.periodo === 'Semestre') {
          const h = Math.floor(today.getMonth() / 6);
          if (Math.floor(ref.getMonth() / 6) !== h || ref.getFullYear() !== today.getFullYear()) return false;
        } else if (filters.periodo === 'Ano atual') {
          if (ref.getFullYear() !== today.getFullYear()) return false;
        }
      }
      if (filters.competencia && filters.competencia !== 'Todos' && r.competenciaKey !== filters.competencia) return false;
    }

    return true;
  });
}

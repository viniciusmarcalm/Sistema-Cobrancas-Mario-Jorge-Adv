import * as XLSX from 'xlsx';

/**
 * Converte um array de objetos em uma planilha XLSX e dispara o download.
 * @param {object[]} rows    - Linhas de dados (array of plain objects)
 * @param {string[]} headers - Nomes das colunas na ordem desejada (chaves do objeto)
 * @param {string[]} labels  - Rótulos visíveis para cada coluna (mesmo comprimento de headers)
 * @param {string}   filename - Nome do arquivo sem extensão
 */
export function exportXlsx(rows, headers, labels, filename = 'exportacao') {
  const wsData = [
    labels,
    ...rows.map(row => headers.map(h => row[h] ?? '')),
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(wsData);

  // Largura automática de colunas (max 40 chars)
  const colWidths = labels.map((label, i) => {
    const maxLen = Math.max(
      label.length,
      ...rows.map(row => String(row[headers[i]] ?? '').length),
    );
    return { wch: Math.min(maxLen + 2, 40) };
  });
  ws['!cols'] = colWidths;

  XLSX.utils.book_append_sheet(wb, ws, 'Dados');
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

// ─── Helpers por tabela ────────────────────────────────────────────────────────

/** Exporta a tabela Detalhe Mensal de AnaliseTemporal */
export function exportAnaliseTemporal(months) {
  const rows = months.map(d => {
    const base = d.valorRecebido + d.valorVencido;
    return {
      mes: d.name,
      cobrancasRec: d.countRecebido,
      valorRecebido: d.valorRecebido,
      valorRecebidoLiq: d.valorRecebidoLiquido,
      cobrancasVen: d.countVencido,
      valorVencido: d.valorVencido,
      valorVencidoLiq: d.valorVencidoLiquido,
      pctInad: base > 0 ? +((d.valorVencido / base) * 100).toFixed(2) : 0,
    };
  });
  exportXlsx(
    rows,
    ['mes', 'cobrancasRec', 'valorRecebido', 'valorRecebidoLiq', 'cobrancasVen', 'valorVencido', 'valorVencidoLiq', 'pctInad'],
    ['Mês', 'Cobr. Rec.', 'Recebido (R$)', 'Rec. Líq. (R$)', 'Cobr. Venc.', 'Vencidos (R$)', 'Venc. Líq. (R$)', '% Inad.'],
    'analise_temporal',
  );
}

/** Exporta a tabela Evolução Mês a Mês de EvolucaoIndicadores */
export function exportEvolucaoIndicadores(chartData) {
  const rows = chartData.map(d => ({
    mes: d.name,
    recebido: d.valorRec,
    vencido: d.valorVen,
    pctInad: d.pctInad !== null ? +d.pctInad.toFixed(2) : '',
    deltaPp: d.deltaPct !== null ? +d.deltaPct.toFixed(2) : '',
    situacao: d.deltaPct === null ? 'Início' :
              d.deltaPct < -0.5  ? 'Melhorou' :
              d.deltaPct >  0.5  ? 'Piorou'   : 'Estável',
  }));
  exportXlsx(
    rows,
    ['mes', 'recebido', 'vencido', 'pctInad', 'deltaPp', 'situacao'],
    ['Mês', 'Recebido (R$)', 'Vencido (R$)', '% Inad.', 'Δ p.p.', 'Situação'],
    'evolucao_indicadores',
  );
}

/** Exporta a tabela Resumo por Mês de ComposicaoRecebimento */
export function exportComposicao(data) {
  const rows = data.map(d => ({
    mes: d.label,
    total: d.total,
    novo: d.novo,
    pctNovo: +d.pctNovo.toFixed(2),
    m1: d['1m'],
    m2: d['2m'],
    m3: d['3m'],
    pctVelho: +d.pctVelho.toFixed(2),
  }));
  exportXlsx(
    rows,
    ['mes', 'total', 'novo', 'pctNovo', 'm1', 'm2', 'm3', 'pctVelho'],
    ['Mês de Caixa', 'Total Recebido (R$)', 'Novo (R$)', '% Novo', '1 Mês (R$)', '2 Meses (R$)', '3+ Meses (R$)', '% Velho'],
    'composicao_recebimento',
  );
}

/** Exporta o Ranking de Cobrança */
export function exportRanking(filtered) {
  const rows = filtered.map((c, i) => ({
    rank: i + 1,
    nome: c.nome,
    documento: c.documento,
    segmento: c.segmento,
    valorAberto: c.valorAberto,
    diasMaxAtraso: c.diasMaxAtraso,
    countVencido: c.countVencido,
    prioridade: c.prioridade,
    acaoRecomendada: c.acaoRecomendada,
    responsavel: c.responsavel,
    celular: c.celular || '—',
    email: c.email,
  }));
  exportXlsx(
    rows,
    ['rank', 'nome', 'documento', 'segmento', 'valorAberto', 'diasMaxAtraso', 'countVencido', 'prioridade', 'acaoRecomendada', 'responsavel', 'celular', 'email'],
    ['Rank', 'Nome', 'Documento', 'Segmento', 'Valor Vencido (R$)', 'Dias Atraso', 'Cobranças', 'Prioridade', 'Ação Recomendada', 'Responsável', 'Celular', 'E-mail'],
    'ranking_cobranca',
  );
}

/** Exporta o drill-down do Aging (modal de faixa de atraso) */
export function exportAgingDrill(bucket, cobr) {
  const rows = cobr.map(r => ({
    nome:       r.nome || '—',
    documento:  r.documento || '—',
    celular:    r.celular || '—',
    valor:      r.valor,
    vencimento: (r.vencimentoOriginal || r.vencimento)
      ? (r.vencimentoOriginal || r.vencimento).toLocaleDateString('pt-BR')
      : '—',
    diasAtraso: r.diasAtraso > 0 ? r.diasAtraso : 0,
  }));
  exportXlsx(
    rows,
    ['nome', 'documento', 'celular', 'valor', 'vencimento', 'diasAtraso'],
    ['Cliente', 'Documento', 'Celular', 'Valor (R$)', 'Vencimento', 'Dias Atraso'],
    `aging_${bucket.replace(/[^a-z0-9]/gi, '_').toLowerCase()}`,
  );
}

/** Exporta o drill-down do mês selecionado em ComposicaoRecebimento */
export function exportComposicaoDrill(monthLabel, breakdown) {
  const rows = breakdown.map(comp => ({
    competencia: comp.label,
    atraso:      comp.diff <= 0 ? 'Mesmo mês' : `${comp.diff} ${comp.diff === 1 ? 'mês' : 'meses'}`,
    valor:       comp.valor,
    count:       comp.count,
    tipo:        comp.diff <= 0 ? 'Novo' : 'Velho',
  }));
  exportXlsx(
    rows,
    ['competencia', 'atraso', 'valor', 'count', 'tipo'],
    ['Competência', 'Atraso', 'Valor Recebido (R$)', 'Qtd Cobranças', 'Tipo'],
    `composicao_detalhe_${monthLabel.replace(/\s+/g, '_')}`,
  );
}

/** Exporta os dados do Fechamento Mensal */
export function exportFechamento(stats, label, topDevedores) {
  if (!stats) return;

  // Sheet 1: KPIs
  const kpiRows = [
    { indicador: 'Total Recebido (R$)',      valor: stats.totalPago },
    { indicador: 'Total Vencido (R$)',        valor: stats.totalVencido },
    { indicador: 'Total Pendente (R$)',       valor: stats.totalPendente },
    { indicador: '% Inadimplência',           valor: +stats.pctInadimplencia.toFixed(2) },
    { indicador: '% Recebimento',             valor: +stats.pctRecebimento.toFixed(2) },
    { indicador: 'Clientes únicos',           valor: stats.totalClientes },
    { indicador: 'Clientes com vencidos',     valor: stats.totalClientesVencidos },
    { indicador: 'Cobranças recebidas',       valor: stats.countPagos },
    { indicador: 'Cobranças vencidas',        valor: stats.countVencidos },
    { indicador: '% Dinheiro novo',           valor: stats.composicao ? +stats.composicao.pctNovo.toFixed(2) : '' },
    { indicador: '% Dinheiro velho',          valor: stats.composicao ? +stats.composicao.pctVelho.toFixed(2) : '' },
  ];

  // Sheet 2: Top devedores
  const devRows = topDevedores.map((c, i) => ({
    rank: i + 1,
    nome: c.nome,
    documento: c.documento,
    segmento: c.segmento,
    celular: c.celular || '—',
    valorVencido: c.valorVencido,
    diasMaxAtraso: c.diasMaxAtraso,
    count: c.count,
  }));

  const wb = XLSX.utils.book_new();

  const wsKpi = XLSX.utils.aoa_to_sheet([
    ['Indicador', 'Valor'],
    ...kpiRows.map(r => [r.indicador, r.valor]),
  ]);
  wsKpi['!cols'] = [{ wch: 30 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsKpi, `KPIs — ${label}`);

  const wsDev = XLSX.utils.aoa_to_sheet([
    ['Rank', 'Nome', 'Documento', 'Segmento', 'Celular', 'Valor Vencido (R$)', 'Dias Atraso', 'Cobranças'],
    ...devRows.map(r => [r.rank, r.nome, r.documento, r.segmento, r.celular, r.valorVencido, r.diasMaxAtraso, r.count]),
  ]);
  wsDev['!cols'] = [{ wch: 6 }, { wch: 35 }, { wch: 18 }, { wch: 12 }, { wch: 18 }, { wch: 20 }, { wch: 12 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, wsDev, 'Top Devedores');

  XLSX.writeFile(wb, `fechamento_${label.replace(/\s+/g, '_')}.xlsx`);
}

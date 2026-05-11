import { supabase } from './supabase';

const SUPABASE_URL = 'https://pbqtytxdveldqsvmgvfr.supabase.co';

// ── helpers ───────────────────────────────────────────────────────────────────

const formatDate = (d) => {
  if (!d || !(d instanceof Date)) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const parseDate = (s) => s ? new Date(s + 'T00:00:00') : null;

// ── Leitura Asaas ─────────────────────────────────────────────────────────────

/**
 * Carrega todas as cobranças sincronizadas do Asaas, paginando em lotes.
 * Filtra apenas registros com asaas_id preenchido.
 */
export async function loadAsaasCobrancas() {
  const PAGE_SIZE = 1000;
  let allData = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('cobrancas')
      .select('*')
      .not('asaas_id', 'is', null)
      .order('vencimento', { ascending: false })
      .range(from, from + PAGE_SIZE - 1);

    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;

    allData = allData.concat(data);
    if (data.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return allData;
}

/**
 * Verifica se há dados Asaas no banco (pelo menos 1 cobrança com asaas_id).
 */
export async function hasAsaasData() {
  const { count, error } = await supabase
    .from('cobrancas')
    .select('id', { count: 'exact', head: true })
    .not('asaas_id', 'is', null);

  if (error) return false;
  return (count ?? 0) > 0;
}

// ── Sync Log ──────────────────────────────────────────────────────────────────

/**
 * Retorna o último registro do sync_log.
 */
export async function getLastSyncLog() {
  const { data, error } = await supabase
    .from('sync_log')
    .select('*')
    .eq('tipo', 'full')
    .order('iniciado_em', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) return null;
  return data;
}

/**
 * Dispara a Edge Function de sync completo via cliente Supabase (CORS seguro).
 * Retorna { ok, total, error }.
 */
export async function triggerFullSync() {
  const { data, error } = await supabase.functions.invoke('asaas-sync-full', {
    method: 'POST',
  });
  if (error) throw new Error(error.message ?? 'Erro ao invocar sync');
  if (!data?.ok) throw new Error(data?.error ?? 'Sync retornou erro');
  return data;
}

// ── URL do webhook (para exibir ao usuário) ───────────────────────────────────

export const WEBHOOK_URL = `${SUPABASE_URL}/functions/v1/asaas-webhook`;

// ── Conversão banco → app ─────────────────────────────────────────────────────

/**
 * Converte uma linha do banco de volta para o formato interno usado pelos componentes.
 */
export function dbRowToAppRow(r) {
  return {
    ...r,
    // datas
    vencimento:             parseDate(r.vencimento),
    vencimentoOriginal:     parseDate(r.vencimento_original),
    dataPagamento:          parseDate(r.data_pagamento),
    dataPagamentoCliente:   parseDate(r.data_pagamento_cliente),
    dataCriacao:            parseDate(r.data_criacao),
    dataCredito:            parseDate(r.data_credito),
    dataCreditoEstimada:    parseDate(r.data_credito_estimada),
    // valores
    valorLiquido:           r.valor_liquido,
    valorOriginal:          r.valor_original,
    valorJuros:             r.valor_juros,
    descontoValor:          r.desconto_valor,
    multaValor:             r.multa_valor,
    jurosPercentual:        r.juros_percentual,
    // status / classificação
    situacaoRaw:            r.situacao_raw,
    formaPagamento:         r.forma_pagamento,
    tipoCobranca:           r.tipo_cobranca,
    // identificadores legados (Excel)
    idExterno:              r.id_externo,
    // identificadores Asaas
    asaasId:                r.asaas_id,
    clienteId:              r.cliente_id,
    numeroParcela:          r.numero_parcela,
    referenciaExterna:      r.referencia_externa,
    urlFatura:              r.url_fatura,
    numeroFatura:           r.numero_fatura,
    nossoNumero:            r.nosso_numero,
    // competência e aging
    competenciaKey:         r.competencia_key,
    competenciaLabel:       r.competencia_label,
    diasAtraso:             r.dias_atraso,
    agingBucket:            r.aging_bucket,
    valorAberto:            r.valor_aberto,
    acaoRecomendada:        r.acao_recomendada,
  };
}

// ── Legado: upload Excel ──────────────────────────────────────────────────────
// Mantido para compatibilidade com dados históricos importados via planilha.

export async function saveCobrancas(fileName, rows) {
  const { data: upload, error: uploadError } = await supabase
    .from('uploads')
    .insert({ nome_arquivo: fileName, total_linhas: rows.length })
    .select('id')
    .single();

  if (uploadError) throw new Error(`Erro ao registrar upload: ${uploadError.message}`);

  const uploadId = upload.id;

  const records = rows.map(r => ({
    upload_id:          uploadId,
    nome:               r.nome        ?? null,
    documento:          r.documento   ?? null,
    id_externo:         r.idExterno   ?? null,
    email:              r.email       ?? null,
    celular:            r.celular     ?? null,
    fone:               r.fone        ?? null,
    responsavel:        r.responsavel ?? null,
    grupos:             r.grupos      ?? null,
    segmento:           r.segmento    ?? null,
    vencimento:         formatDate(r.vencimento),
    vencimento_original: formatDate(r.vencimentoOriginal),
    data_pagamento:     formatDate(r.dataPagamento),
    valor:              r.valor        ?? 0,
    valor_liquido:      r.valorLiquido ?? 0,
    valor_original:     r.valorOriginal ?? 0,
    situacao:           r.situacao    ?? null,
    situacao_raw:       r.situacaoRaw ?? null,
    forma_pagamento:    r.formaPagamento  ?? null,
    tipo_cobranca:      r.tipoCobranca    ?? null,
    descricao:          r.descricao       ?? null,
    competencia_key:    r.competenciaKey  ?? null,
    competencia_label:  r.competenciaLabel ?? null,
    dias_atraso:        r.diasAtraso  ?? 0,
    aging_bucket:       r.agingBucket ?? null,
    valor_aberto:       r.valorAberto ?? 0,
    prioridade:         r.prioridade  ?? null,
    acao_recomendada:   r.acaoRecomendada ?? null,
  }));

  const BATCH = 500;
  for (let i = 0; i < records.length; i += BATCH) {
    const { error } = await supabase
      .from('cobrancas')
      .insert(records.slice(i, i + BATCH));

    if (error) throw new Error(`Erro ao inserir cobranças (lote ${i / BATCH + 1}): ${error.message}`);
  }

  return { uploadId, total: rows.length };
}

export async function listUploads() {
  const { data, error } = await supabase
    .from('uploads')
    .select('*')
    .order('criado_em', { ascending: false });

  if (error) throw new Error(error.message);
  return data;
}

export async function loadCobrancasByUpload(uploadId) {
  const PAGE_SIZE = 1000;
  let allData = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('cobrancas')
      .select('*')
      .eq('upload_id', uploadId)
      .order('criado_em', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;

    allData = allData.concat(data);
    if (data.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return allData;
}

export async function loadLatestUpload() {
  const { data: uploads, error: upErr } = await supabase
    .from('uploads')
    .select('*')
    .order('criado_em', { ascending: false })
    .limit(1)
    .single();

  if (upErr) {
    if (upErr.code === 'PGRST116') return null;
    throw new Error(upErr.message);
  }

  const rows = await loadCobrancasByUpload(uploads.id);
  return { upload: uploads, rows };
}

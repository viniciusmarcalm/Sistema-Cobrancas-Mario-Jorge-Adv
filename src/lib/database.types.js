/**
 * @typedef {Object} Upload
 * @property {string} id
 * @property {string} nome_arquivo
 * @property {number} total_linhas
 * @property {string} criado_em
 */

/**
 * @typedef {Object} Cobranca
 * @property {string}  id
 * @property {string|null} upload_id
 * @property {string|null} nome
 * @property {string|null} documento
 * @property {string|null} id_externo
 * @property {string|null} email
 * @property {string|null} celular
 * @property {string|null} fone
 * @property {string|null} responsavel
 * @property {string|null} grupos
 * @property {string|null} segmento          - 'Bancário' | 'Agro' | 'Outros'
 * @property {string|null} vencimento        - ISO date
 * @property {string|null} vencimento_original - ISO date
 * @property {string|null} data_pagamento    - ISO date
 * @property {number}      valor
 * @property {number}      valor_liquido
 * @property {number}      valor_original
 * @property {string|null} situacao          - 'vencida' | 'recebida' | 'confirmada' | 'pendente' | 'parcial'
 * @property {string|null} situacao_raw
 * @property {string|null} forma_pagamento
 * @property {string|null} tipo_cobranca
 * @property {string|null} descricao
 * @property {string|null} competencia_key   - 'YYYY-MM'
 * @property {string|null} competencia_label - 'jan. 2025'
 * @property {number}      dias_atraso
 * @property {string|null} aging_bucket      - 'Vencimento futuro' | '1–30 dias' | '31–60 dias' | '61–90 dias' | '90+ dias'
 * @property {number}      valor_aberto
 * @property {string|null} prioridade        - 'alta' | 'media' | 'baixa'
 * @property {string|null} acao_recomendada
 * @property {string}      criado_em
 */

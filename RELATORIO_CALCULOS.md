# Relatório Técnico — Cálculos, Premissas e Nomenclaturas
**Painel Analítico de Cobranças · Mario Jorge Advocacia**
Gerado em: 30/04/2026

---

## 1. MODELO DE DADOS — O QUE ENTRA NO SISTEMA

### 1.1 Colunas lidas da planilha Excel

| Coluna na planilha | Campo interno | Observação |
|---|---|---|
| Nome / Cliente / Razão Social | `nome` | Nome do devedor |
| CPF ou CNPJ / CPF/CNPJ / Documento | `documento` | Documento do devedor |
| Identificador Externo | `idExterno` | ID no sistema de origem |
| E-mail | `email` | — |
| Celular / Celular / Fone | `celular` / `fone` | — |
| Responsável | `responsavel` | Cobrador responsável |
| Grupos | `grupos` | Fallback de responsável |
| Vencimento | `vencimento` | Data de vencimento do boleto |
| Vencimento Original | `vencimentoOriginal` | Data original antes de renegociações |
| Data de Pagamento | `dataPagamento` | Data em que o boleto foi pago |
| Valor | `valor` | Valor bruto da cobrança |
| Valor Líquido | `valorLiquido` | Valor após descontar taxas do sistema |
| Valor Original | `valorOriginal` | Valor antes de correções |
| Situação / Status | `situacao` | Status da cobrança (ver § 1.3) |
| Forma de Pagamento | `formaPagamento` | PIX, boleto, etc. |
| Tipo de Cobrança | `tipoCobranca` | — |
| Descrição | `descricao` | — |
| Segmento | derivado de `nome` | Ver § 1.4 |

**Colunas ignoradas (descartadas silenciosamente):** Data de Criação, Data de Confirmação, Data de Crédito, Data Estimada de Crédito, Número da Fatura, Número do Boleto, Usuário.

---

### 1.2 Campos derivados (calculados no momento da leitura)

| Campo | Cálculo | Regra |
|---|---|---|
| `segmento` | Prefixo do `nome` | "BC" ou começa com "BC" → Bancário; "AG" ou começa com "AG" → Agro; demais → Outros |
| `competenciaKey` | `YYYY-MM` de `vencimentoOriginal` | Fallback para `vencimento` se original ausente |
| `competenciaLabel` | Mês/ano por extenso | Ex.: "jan. 2025" |
| `diasAtraso` | Diferença em dias | Para **recebidas**: `dataPagamento − vencimentoOriginal`. Para **vencidas**: `hoje − vencimentoOriginal`. Clamped em 0 (nunca negativo na exibição) |
| `agingBucket` | Faixa de atraso (dias) | Apenas para vencidas. Ver § 1.5 |
| `valorAberto` | `valor` se situacao = "vencida", senão 0 | Usado no ranking e KPIs de inadimplência |
| `prioridade` | Alta / Média / Baixa | Ver § 1.6 |
| `acaoRecomendada` | Texto de ação | Ver § 1.7 |

---

### 1.3 Normalização de Situações

A coluna "Situação" da planilha é mapeada para valores canônicos internos:

| Valor na planilha | Valor interno | Descrição |
|---|---|---|
| "Recebida", "Recebido", "Liquidada", "Quitada" | `recebida` | Cobrança paga — conta como receita |
| "Vencida", "Vencido", "Inadimplente" | `vencida` | Cobrança em aberto — conta como inadimplência |
| "Confirmada", "Confirmado" | `confirmada` | Pagamento confirmado mas não liquidado |
| "Pendente" | `pendente` | Aguardando |
| Qualquer outro valor | mantido como está | Exibido como-está |

> **Premissa fundamental:** apenas `recebida` e `vencida` são usadas nos cálculos financeiros principais. `confirmada` e `pendente` aparecem como complemento.

---

### 1.4 Segmentação de Clientes

Regra aplicada ao campo `nome`:

```
Se o nome começa com "BC" ou contém " BC " → Bancário
Se o nome começa com "AG" ou contém " AG " → Agro
Qualquer outro caso → Outros
```

> Esta é uma **classificação automática por prefixo**, não há campo de segmento na planilha. Mudanças nos padrões de nomeação dos clientes afetam diretamente a classificação.

---

### 1.5 Aging Buckets (faixas de atraso — vencidas)

Calculado sobre `diasAtraso` (dias desde `vencimentoOriginal` até hoje):

| Faixa | Dias |
|---|---|
| Vencimento futuro | ≤ 0 dias |
| 1–30 dias | 1 a 30 dias |
| 31–60 dias | 31 a 60 dias |
| 61–90 dias | 61 a 90 dias |
| 91–120 dias | 91 a 120 dias |
| 121–180 dias | 121 a 180 dias |
| 181–360 dias | 181 a 360 dias |
| 360+ dias | mais de 360 dias |

---

### 1.6 Prioridade de Cobrança

| Condição | Prioridade |
|---|---|
| `valorAberto > R$ 10.000` OU `diasAtraso > 60` | Alta |
| `valorAberto > R$ 3.000` OU `diasAtraso > 30` | Média |
| Qualquer outro caso | Baixa |

---

### 1.7 Ação Recomendada (gerada automaticamente)

| Faixa de atraso | Ação |
|---|---|
| ≤ 0 dias | Manter monitoramento |
| 1–30 dias | Lembrete amigável (WhatsApp/E-mail) |
| 31–60 dias | Negociação ativa — propor parcelamento |
| 61+ dias | Medidas rígidas (jurídico / negativação) |

---

### 1.8 Datas — Regra de Conversão

As datas chegam da planilha como **número serial do Excel** (ex.: 45678). A conversão é:

```
Data JS = (serial - 25569) × 86.400.000 ms → componentes UTC usados diretamente
```

> Isso evita que o fuso horário UTC-3 desloque a data para o dia anterior. Todas as datas são tratadas como meia-noite no horário local.

---

## 2. NOMENCLATURAS GLOBAIS

| Termo | Significado no sistema |
|---|---|
| **Competência** | Mês de referência da cobrança = mês do `vencimentoOriginal` (ou `vencimento`) |
| **Mês de Caixa** | Mês em que o dinheiro entrou = mês da `dataPagamento` |
| **Dinheiro Novo** | Cobrança paga no mesmo mês de competência (`diff ≤ 0` meses) |
| **Dinheiro Velho / Recuperação** | Cobrança paga em mês(es) posterior(es) à competência (`diff ≥ 1`) |
| **diff** | `monthsDiff = (anoPageto − anoVenc) × 12 + (mesPageto − mesVenc)` |
| **Valor Bruto** | Coluna "Valor" da planilha |
| **Valor Líquido** | Coluna "Valor Líquido" (deduzidas taxas). Fallback = Valor Bruto se ausente |
| **Taxa de Inadimplência** | `Vencido ÷ (Vencido + Recebido) × 100` |
| **Ticket Médio Vencido** | `Total Vencido ÷ Qtd. de cobranças vencidas` |
| **Score de Risco (ranking)** | `valorAberto × (1 + ln(1 + diasMaxAtraso) / 10)` — penaliza inadimplência antiga |
| **Parcela (perfil)** | Cada cobrança de um cliente, ordenada cronologicamente pelo `vencimentoOriginal` |
| **Ponto de Quebra** | Número da parcela em que o cliente teve sua primeira cobrança vencida |

---

## 3. PÁGINA — DIAGNÓSTICO GERAL

**Fonte:** todos os registros filtrados pelos controles da página.

### Filtros disponíveis
- Segmento (Todos / Bancário / Agro / Outros)
- Situação (Todos / Vencida / Recebida / Confirmada / Pendente)
- Período avançado (por competência ou intervalo de datas)
- Valor mínimo / máximo

**Data de referência do filtro de período:**
- Para `recebida`: usa `dataPagamento`
- Para demais: usa `vencimentoOriginal` (fallback `vencimento`)

### KPI Cards

| Card | Fórmula |
|---|---|
| **Total Vencidos** | `Σ valor` de registros com `situacao = "vencida"` |
| **Total Recebido** | `Σ valor` de registros com `situacao = "recebida"` |
| **Taxa de Inadimplência** | `Total Vencido ÷ (Total Vencido + Total Recebido) × 100` |
| **Ticket Médio Vencido** | `Total Vencido ÷ Qtd. cobranças vencidas` |

> O "Valor Líquido" exibido no sub-texto usa a coluna `valorLiquido` (ou `valor` como fallback).

### Aging List

- Fonte: apenas registros `situacao = "vencida"`
- Agrupa por `agingBucket` (calculado no parser, ver § 1.5)
- **% do Total** = `valor da faixa ÷ Total Vencido × 100`
- Drill-down: clicar em uma faixa abre modal com todos os registros vencidos daquela faixa, ordenados por `diasAtraso` decrescente

---

## 4. PÁGINA — EVOLUÇÃO

**Fonte:** registros filtrados por segmento e situação (sem filtro de período nos dados brutos — o período é aplicado depois sobre os meses já agregados).

### Dois eixos temporais (importantes!)

| Série | Agrupado por | Campo de valor |
|---|---|---|
| **Recebido** | `dataPagamento` (mês de caixa) | `valor` (ou `valorLiquido`) |
| **Vencido** | `vencimentoOriginal` (competência) | `valor` (ou `valorLiquido`) |

> Isso significa que um mesmo mês no gráfico mostra: receita que **entrou no caixa** naquele mês + inadimplência que **venceu** naquele mês — eixos temporais diferentes, exibidos juntos para análise de tendência.

### KPI Cards

| Card | Cálculo |
|---|---|
| **Melhor Mês — Recebimento** | Mês com maior `Σ valor recebido` (por dataPagamento) |
| **Pior Mês — Inadimplência** | Mês com maior `Σ valor vencido` (por vencimentoOriginal) |
| **Total Recebido** | `Σ` de todos os meses no período filtrado |
| **Total Vencido** | `Σ` de todos os meses no período filtrado |

### Taxa de Inadimplência Mensal

```
% Inad. do mês = Vencido(mês) ÷ (Vencido(mês) + Recebido(mês)) × 100
```

> Quando um mês tem só recebidos ou só vencidos (sem o outro), a taxa ainda é calculada corretamente. Meses com zero em ambos retornam `null` (não plotados na linha).

### Análise de Tendência (Regressão Linear)

Método: **Mínimos Quadrados Ordinários** simples.

```
slope = Σ[(x − x̄)(y − ȳ)] ÷ Σ[(x − x̄)²]
onde x = índice do mês (0, 1, 2...), y = valor da série
```

| Indicador | Interpretação do slope |
|---|---|
| **Tendência Recebimento** | slope > +500 → "Em alta"; slope < -500 → "Em queda"; entre → "Estável" |
| **Tendência Inadimplência** | slope < -0,5 p.p./mês → "Melhorando"; slope > +0,5 → "Piorando"; entre → "Estável" |

### Variação do Período (Δ p.p.)

```
Δ = % Inad. do último mês − % Inad. do primeiro mês
```
> Compara ponto de chegada com ponto de partida, ignorando o caminho.

### Delta Mês a Mês (coluna Δ p.p. na tabela)

```
deltaPct[mês N] = % Inad.(N) − % Inad.(N-1)
```
- Verde (▼): melhora (inadimplência caiu > 0,5 p.p.)
- Vermelho (▲): piora (inadimplência subiu > 0,5 p.p.)
- Neutro (●): estável (variação dentro de ±0,5 p.p.)

### Referência 20% no gráfico
Linha tracejada vermelha em 20% de inadimplência — limiar visual de alerta (não há cálculo, é apenas referência visual).

---

## 5. PÁGINA — COMPOSIÇÃO

**Fonte:** apenas registros `situacao = "recebida"` com `dataPagamento` preenchido.

### Conceito central: diff de meses

```
diff = (anoPageto − anoVenc) × 12 + (mesPageto − mesVenc)
onde: anoVenc/mesVenc = do vencimentoOriginal (fallback: vencimento)
```

| diff | Bucket | Cor |
|---|---|---|
| ≤ 0 | Novo (mesmo mês) | Verde |
| 1 | 1 mês de atraso | Amarelo |
| 2 | 2 meses de atraso | Laranja |
| ≥ 3 | 3+ meses de atraso | Vermelho |

> diff ≤ 0 inclui **pagamentos antecipados** (pagou antes do vencimento).

### Agregação por Mês de Caixa

Para cada `dataPagamento` agrupado por mês:

| Campo | Cálculo |
|---|---|
| `total` | `Σ valor` de todos os recebimentos do mês |
| `novo` | `Σ valor` onde diff ≤ 0 |
| `1m` | `Σ valor` onde diff = 1 |
| `2m` | `Σ valor` onde diff = 2 |
| `3m` | `Σ valor` onde diff ≥ 3 |
| `pctNovo` | `novo ÷ total × 100` |
| `pctVelho` | `(1m + 2m + 3m) ÷ total × 100` |

### Drill-down por Mês

Ao clicar em uma linha da tabela "Resumo por Mês de Caixa", abre modal com todos os registros recebidos naquele mês. Cada linha mostra: Cliente, Competência (vencOriginal), Atraso em meses (diff), Segmento, Valor, Tipo (Novo/Velho).

---

## 6. PÁGINA — PRODUTIVIDADE

**Fonte:** apenas registros `situacao = "recebida"` com `dataPagamento`.

### Classificação Novo vs. Velho

Idêntica à página Composição:
- **Novo** (`diff ≤ 0`): pago no mesmo mês do vencimento ou antes
- **Velho** (`diff ≥ 1`): recuperação de competência anterior

### Agregação por Mês de Caixa

| Campo | Cálculo |
|---|---|
| `totalRecebido` | `Σ valor` do mês |
| `recebidoNovo` | `Σ valor` onde diff ≤ 0 |
| `recebidoVelho` | `Σ valor` onde diff ≥ 1 |
| `pctNovo` | `recebidoNovo ÷ totalRecebido × 100` |
| `pctVelho` | `recebidoVelho ÷ totalRecebido × 100` |

> `pctNovo + pctVelho = 100%` sempre (dentro de um mês com recebimentos).

### Linha de Referência 50%

Linha tracejada em 50% de `pctNovo` — abaixo de 50% indica que mais da metade do caixa vem de recuperação (não de cobrança corrente).

### KPI Cards da tabela

| Card | Cálculo |
|---|---|
| **Total Arrecadado** | `Σ totalRecebido` de todos os meses do período |
| **Média % Novo** | `Σ recebidoNovo ÷ Σ totalRecebido × 100` (média ponderada) |
| **Média % Velho** | `Σ recebidoVelho ÷ Σ totalRecebido × 100` (média ponderada) |

---

## 7. PÁGINA — EFICIÊNCIA

**Premissa especial:** a análise de perfil de clientes usa **todos os registros do segmento** (histórico completo), sem filtro de período — para não distorcer a sequência cronológica das parcelas.

### 7.1 KPI Cards de Topo

| Card | Cálculo |
|---|---|
| **Clientes Analisados** | Contagem de clientes únicos (por `nome`) com ao menos 1 cobrança com data de vencimento |
| **Adimplentes** | Clientes com zero cobranças `vencidas` em toda a história |
| **Com Inadimplência** | Total − Adimplentes |
| **Quebra Média** | `Σ primeiraVencida ÷ Qtd. clientes com primeiraVencida ≠ null` |

### 7.2 Sequência de Parcelas por Cliente

Para cada cliente:
1. Filtra registros que têm `vencimentoOriginal` ou `vencimento`
2. Ordena cronologicamente por `vencimentoOriginal` (fallback `vencimento`) crescente
3. Numera sequencialmente: parcela 1, 2, 3…
4. `primeiraVencida` = número da primeira parcela com `situacao = "vencida"` (null se nenhuma)

### 7.3 Classificação de Perfil

| Perfil | Condição |
|---|---|
| **Adimplente** | Nenhuma cobrança vencida (totalVencidas = 0) |
| **Inadimplente desde 1ª** | primeiraVencida = 1 (nunca pagou) |
| **Quebrou** | primeiraVencida > 1 E todas as parcelas a partir de primeiraVencida são vencidas ou pendentes (quebra limpa) |
| **Padrão Misto** | primeiraVencida > 1 mas após a quebra há pagamentos intercalados (padrão irregular) |

### 7.4 Curva de Retenção

Para cada posição N de parcela (1ª, 2ª, 3ª…):
```
cohort = clientes com totalParcelas ≥ N
pagos  = cohort onde parcelas[N-1].isPaga = true
vencidos = cohort onde parcelas[N-1].isVencida = true
outros = cohort − pagos − vencidos

pctPaga    = pagos    ÷ cohort × 100
pctVencida = vencidos ÷ cohort × 100
pctOutras  = outros   ÷ cohort × 100
```

> A curva para quando o cohort fica abaixo de 3 clientes. Máximo de 20 posições.

### 7.5 Distribuição do Ponto de Quebra

Histograma contando quantos clientes tiveram sua `primeiraVencida` em cada posição (1ª, 2ª, … 10ª+). Base: `perfisFiltered` (responde ao filtro de perfil, busca e mín. de parcelas).

### 7.6 Mapa de Comportamento

- Ordena todos os clientes: inadimplentes com quebra mais precoce aparecem primeiro, adimplentes no final
- Exibe até 80 clientes
- Cada célula = uma parcela; cor: verde (recebida), vermelho (vencida), cinza (outro)
- Célula com borda laranja = `primeiraVencida` daquele cliente
- Máximo de 20 colunas (parcelas)

### 7.7 Insights Automáticos

| Insight | Cálculo |
|---|---|
| **Maior queda na curva** | Encontra i onde `pctPaga[i-1] − pctPaga[i]` é máximo. Dispara se queda > 3 p.p. |
| **% sem 3ª parcela** | Clientes com `primeiraVencida ≤ 2` ÷ total × 100. Dispara se > 5% |
| **Fidelização pós 5ª** | Adimplentes com ≥5 parcelas ÷ total com ≥5 parcelas × 100. Exige cohort ≥ 3 |

### 7.8 Tabela Individual (Perfil por Cliente)

Filtros adicionais: busca por nome, mín. de parcelas (1–5), perfil.  
Ordenação: qualquer coluna clicável.  
Expansão: clicar no cliente mostra tabela com cada parcela numerada, vencimento, situação, valor, data de pagamento e dias de atraso.

---

## 8. PÁGINA — CLIENTES & RANKING

**Filtros:** segmento, situação, período (por competência), valor mín/máx.

### Cálculos por Cliente (Ranking)

Para cada cliente agrupado por `nome`:

| Campo | Cálculo |
|---|---|
| `valorAberto` | `Σ valorAberto` (só vencidas, campo derivado no parser) |
| `valorTotal` | `Σ valor` de todos os registros |
| `valorPago` | `Σ valor` de registros `recebida` |
| `diasMaxAtraso` | `max(diasAtraso)` de todos os seus registros |
| `score` | `valorAberto × (1 + ln(1 + diasMaxAtraso) ÷ 10)` |
| `prioridade` | Baseada em `valorAberto` e `diasMaxAtraso` (ver § 1.6) |

**Ordenação padrão:** `score` decrescente (maior dívida + maior tempo em atraso aparece primeiro).

> Apenas clientes com `valorAberto > 0` aparecem no ranking.

### Curva de Pareto

```
total = Σ valorAberto de todos os clientes no ranking
pctAcumulado[i] = Σ valorAberto[0..i] ÷ total × 100
pctIndividual[i] = valorAberto[i] ÷ total × 100
```

### Análise por Segmento

Para cada segmento (Bancário, Agro, Outros):

| Campo | Cálculo |
|---|---|
| `valorAberto` | `Σ valorAberto` de registros do segmento |
| `valorRecebido` | `Σ valor` de registros `recebida` do segmento |
| `valorTotal` | `Σ valor` de todos os registros do segmento |

---

## 9. PÁGINA — FECHAMENTO MENSAL

### 9.1 Seleção de Mês

- O usuário escolhe um mês de caixa (= `dataPagamento`)
- **Mês anterior** é calculado automaticamente como `mês − 1` (com ajuste de ano)

### 9.2 Métricas do Mês Selecionado

| Métrica | Fonte | Cálculo |
|---|---|---|
| **Total Recebido** | `situacao = "recebida"` E `dataPagamento` no mês | `Σ valor` |
| **Total Vencidos** | `situacao = "vencida"` E `vencimentoOriginal` no mês | `Σ valor` |
| **Taxa de Inadimplência** | — | `Total Vencido ÷ (Total Vencido + Total Recebido) × 100` |
| **Ticket Médio** | — | `Total Recebido ÷ Qtd. cobranças recebidas` |

### 9.3 Composição do Recebimento (Novo vs. Velho)

Aplicada ao conjunto de cobranças recebidas do mês:

| Bucket | diff (meses) | Cálculo de diff |
|---|---|---|
| Dinheiro Novo | diff ≤ 0 | `(anoPageto − anoVenc)×12 + (mesPageto − mesVenc)` |
| 1 mês atraso | diff = 1 | idem |
| 2 meses atraso | diff = 2 | idem |
| 3+ meses atraso | diff ≥ 3 | idem |

```
pctNovo  = novo  ÷ totalPago × 100
pctVelho = (m1 + m2 + m3p) ÷ totalPago × 100
```

### 9.4 Taxa de Recuperação por Faixa de Atraso

Exibida somente quando há "Dinheiro Velho" (m1 + m2 + m3p > 0):

```
velhoTotal = m1 + m2 + m3p
pctM1  = m1  ÷ velhoTotal × 100
pctM2  = m2  ÷ velhoTotal × 100
pctM3p = m3p ÷ velhoTotal × 100
```

> Mostra **de onde veio a recuperação**: 1, 2 ou 3+ meses atrás.

### 9.5 Comparativo com Mês Anterior

```
Δ Recebimento = totalPago(mês) − totalPago(mês-1)
% variação    = Δ ÷ totalPago(mês-1) × 100

Δ Inadimplência = pctInad(mês) − pctInad(mês-1)  [em p.p.]
```

### 9.6 Narrativa Automática

Gerada por `gerarNarrativa()`. Regras:

| Condição | Texto |
|---|---|
| `pctNovo ≥ 70%` | "Boa eficiência — dinheiro novo" |
| `pctVelho ≥ 60%` | "Caixa sustentado por recuperação" |
| `pctInadimplencia > 50%` | Classificada como "crítica" |
| `pctInadimplencia 30–50%` | "Elevada" |
| `pctInadimplencia 15–30%` | "Moderada" |
| `pctInadimplencia < 15%` | "Baixa" |
| `Δinad < -0,5 p.p.` + `pctVelho > 40%` | Alerta: melhora pode não ser estrutural |
| `Δinad < -0,5 p.p.` + `pctNovo ≥ 60%` | Melhora com base sólida |
| `ΔRec > 5%` do mês anterior | Comentário sobre crescimento |

---

## 10. FILTRO AVANÇADO DE PERÍODO (componente compartilhado)

Disponível nas páginas Diagnóstico, Evolução, Produtividade e Clientes & Ranking.

| Modo | Comportamento |
|---|---|
| **Todos** | Sem filtro de data |
| **Por meses** | Filtra por `competenciaKey` (YYYY-MM) do `vencimentoOriginal` |
| **Por intervalo** | Para `recebida`: compara `dataPagamento`; para demais: compara `vencimentoOriginal` |

---

## 11. FONTE DE DADOS — SUPABASE

- **Tabela `uploads`:** registra cada upload com nome do arquivo, data e total de linhas
- **Tabela `cobrancas`:** armazena todos os campos processados do Excel, vinculados ao `upload_id`
- **Ao fazer login:** sistema busca automaticamente o upload mais recente e carrega todas as suas cobranças
- **Paginação:** dados são buscados em lotes de 1.000 registros (limite da API do Supabase) até trazer o total completo
- **Ao carregar nova planilha:** o sistema salva em segundo plano (não bloqueia o painel) em lotes de 500 registros por vez

---

## 12. LIMITAÇÕES E PREMISSAS IMPORTANTES

1. **Segmentação por prefixo:** a classificação Bancário/Agro/Outros depende de os nomes dos clientes começarem com "BC" ou "AG". Clientes renomeados sem esses prefixos vão para "Outros" automaticamente.

2. **Um registro = uma cobrança:** o sistema não agrupa boletos duplicados. Se o mesmo cliente aparece duas vezes na planilha, são tratados como duas cobranças distintas.

3. **Data de referência dupla:** recebimentos usam `dataPagamento` (mês de caixa) enquanto inadimplência usa `vencimentoOriginal` (competência). Comparar os dois na mesma tela (como na página Evolução) é intencional e revela distorções temporais.

4. **diff de meses é exato por mês calendário:** não considera dias dentro do mês. Uma cobrança com vencimento em 28/jan paga em 01/fev tem diff = 1 (1 mês de atraso), mesmo com apenas 3 dias de diferença.

5. **Parcelas são inferidas:** a sequência de parcelas por cliente é derivada ordenando cobranças por `vencimentoOriginal`. Se houver cobranças com a mesma data para o mesmo cliente, a ordem entre elas é arbitrária.

6. **Prioridade e ação recomendada:** geradas automaticamente com limiares fixos (R$ 3k/10k e 30/60 dias). Esses valores estão em `src/constants/index.js` e podem ser ajustados.

7. **Tendência linear:** a regressão linear é uma aproximação. Com poucos meses (menos de 3–4), a tendência pode ser enganosa.

8. **Curva de retenção mínima:** a curva para quando o cohort fica abaixo de 3 clientes para evitar percentuais sem significado estatístico.

---

*Documento gerado automaticamente a partir do código-fonte. Para revisar qualquer cálculo, os arquivos relevantes são:*
- `src/utils/excelParser.js` — leitura e derivação de campos
- `src/utils/formatters.js` — conversão de datas, aging, segmento, prioridade
- `src/utils/dataProcessor.js` — todas as funções de agregação e análise
- `src/constants/index.js` — limiares e configurações
- `src/components/` — lógica de exibição e filtros por página

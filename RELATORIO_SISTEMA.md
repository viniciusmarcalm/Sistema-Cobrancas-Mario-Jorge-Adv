# Painel Analítico de Cobranças — Guia do Sistema

**Mario Jorge Advocacia · Desenvolvido por Bybrain**

---

## O que é o sistema

O Painel Analítico de Cobranças é uma ferramenta de inteligência de dados que transforma a planilha de cobranças em análises visuais e indicadores estratégicos. O objetivo é dar à equipe uma visão clara do estado atual da inadimplência, do ritmo de recuperação e do comportamento de cada cliente — substituindo a leitura manual de linhas por insights acionáveis.

---

## Como funciona tecnicamente

O sistema lê um arquivo Excel (.xlsx) com os dados de cobranças e processa cada linha gerando os seguintes campos derivados automaticamente:

| Campo derivado | Fonte e lógica |
|---|---|
| **Situação normalizada** | Padroniza variações de texto (ex.: "Recebida", "RECEBIDA", "rec.") em quatro categorias: `recebida`, `vencida`, `confirmada`, `pendente` |
| **Dias de atraso** | Para vencidas: dias entre Vencimento Original e hoje. Para recebidas: dias entre Vencimento Original e Data de Pagamento |
| **Aging bucket** | Classifica em 8 faixas de atraso (1–30d, 31–60d … 360+d) |
| **Competência** | Mês/ano do Vencimento Original (ex.: `2025-03`) — referência temporal da dívida |
| **Segmento** | Detectado pelo nome: prefixo "BC" = Bancário, "AG" = Agro, demais = Outros |
| **Prioridade** | Alta: valor > R$10.000 ou > 60 dias. Média: > R$3.000 ou > 30 dias. Baixa: demais |

---

## Páginas do Sistema

---

### 1. Diagnóstico

**Propósito:** Visão geral instantânea da carteira — a "foto" do momento.

#### KPIs principais

| Indicador | Fórmula | O que significa |
|---|---|---|
| **Total Vencidos** | Σ Valor onde Situação = Vencida | Estoque de inadimplência ativa em valor bruto |
| **Total Recebido** | Σ Valor onde Situação = Recebida | Volume financeiro recuperado no período |
| **Taxa de Inadimplência** | Vencidos ÷ (Vencidos + Recebidos) × 100 | Percentual da carteira que está em atraso. Considera apenas as duas categorias de receita principal |
| **Ticket Médio Vencido** | Total Vencido ÷ Qtd. cobranças vencidas | Tamanho médio de cada dívida em aberto — indica se o problema é concentrado ou pulverizado |

> **Por que excluir "confirmada" e "pendente" do cálculo de inadimplência?** Confirmadas e pendentes ainda não têm situação definitiva. Incluí-las distorceria o percentual — tratamos apenas o que já é fato: pago ou vencido.

#### Aging List — Vencidos por Faixa de Atraso

Distribui todas as cobranças vencidas em 8 faixas de tempo em atraso. Cada faixa é clicável e abre a lista completa das cobranças daquela faixa com exportação para Excel.

**Racional:** Dívidas mais antigas têm probabilidade de recuperação progressivamente menor. A faixa 1–30 dias é onde a cobrança ativa tem maior retorno; dívidas acima de 180 dias geralmente demandam abordagem jurídica.

**Referência de mercado:**
- 1–30 dias: recuperação ativa via contato direto
- 31–90 dias: negociação e proposta de parcelamento
- 91–180 dias: medidas formais (notificação extrajudicial)
- 360+ dias: ação judicial ou negociação com desconto expressivo

#### Evolução de Indicadores

Gráfico combinado mês a mês com:
- **Barras verdes:** volume recebido por mês (agrupado pela Data de Pagamento)
- **Barras vermelhas:** volume vencido por mês (agrupado pelo Vencimento Original)
- **Linha laranja:** % de inadimplência do mês
- **Linha tracejada vermelha:** referência de 20% (meta sugerida)

A tabela abaixo do gráfico mostra a variação em pontos percentuais (Δ p.p.) mês a mês — verde quando a inadimplência caiu, vermelho quando subiu.

**Insights possíveis:**
- Meses em que o volume recebido supera o vencido indicam aceleração da recuperação
- Picos de inadimplência recorrentes no mesmo período do ano sugerem sazonalidade do setor
- Linha de % acima de 50% por múltiplos meses consecutivos indica necessidade de revisão da política de crédito

---

### 2. Composição

**Propósito:** Entender de onde vem o dinheiro recuperado — se está vindo de dívidas novas (dentro do prazo esperado) ou de recuperação de carteira antiga.

#### Dinheiro Novo vs. Dinheiro Velho

Classifica cada cobrança recebida em duas categorias:

| Categoria | Critério | Interpretação |
|---|---|---|
| **Dinheiro novo** | Pago no mesmo mês do vencimento ou antes (diferença ≤ 0 meses) | Pagamento regular, dentro do fluxo esperado |
| **Dinheiro velho** | Pago com pelo menos 1 mês de atraso em relação ao vencimento original | Recuperação de carteira inadimplente |

**Racional:** Uma operação de cobrança saudável tem dinheiro novo como componente majoritário do recebimento. Se a composição está invertida — com mais dinheiro velho — significa que a equipe está vivendo de recuperação de atrasos, e não de adimplência corrente.

**Insights possíveis:**
- % crescente de dinheiro novo = carteira se estabilizando e clientes pagando no prazo
- % crescente de dinheiro velho = equipe de cobrança ativa mas inadimplência estrutural continua alta
- Queda abrupta no recebimento total com aumento da proporção de dinheiro novo = carteira nova menor, velha já recuperada

---

### 3. Produtividade

**Propósito:** Acompanhar a evolução do ritmo de recuperação ao longo do tempo, identificando se a operação está acelerando ou desacelerando.

Combina os dados de recebimento mensal com a entrada de novos clientes (primeira ocorrência de cada cliente na base) para distinguir crescimento de carteira de recuperação da carteira existente.

**Insights possíveis:**
- Meses com alto volume recebido mas poucos clientes novos indicam recuperação concentrada em poucos devedores grandes
- Queda no recebimento acompanhada de queda em novos clientes sugere redução do volume de cobranças originadas
- Tendência crescente ao longo de múltiplos meses valida a efetividade da estratégia de cobrança

---

### 4. Eficiência

**Propósito:** Ir além dos números agregados e entender o **comportamento de pagamento individual** de cada cliente — identificando padrões e pontos de ruptura.

#### Como funciona

Para cada cliente, o sistema ordena todas as suas cobranças cronologicamente (pelo Vencimento Original) formando uma sequência numerada de parcelas. A partir dessa sequência, classifica o cliente em um dos quatro perfis:

| Perfil | Critério | Interpretação |
|---|---|---|
| **Adimplente** | Todas as parcelas pagas | Cliente sem histórico de atraso |
| **Inadimplente desde a 1ª** | Nunca pagou nenhuma parcela | Possível erro cadastral, fraude ou cobrança indevida |
| **Quebrou após N parcelas** | Pagou N parcelas e parou | Cliente que entrou em dificuldade em determinado momento |
| **Padrão misto** | Alternância irregular de pagos e vencidos | Comportamento errático — paga esporadicamente |

A coluna **Sequência** exibe dots visuais: verde = parcela paga, vermelho = parcela vencida. Isso permite ver, de relance, onde está o ponto de quebra de cada cliente.

#### KPI: Parcela Média de Quebra

Indica em qual parcela, em média, os clientes inadimplentes começaram a não pagar. Por exemplo, "3ª parcela" significa que os clientes tendem a quebrar logo no início do compromisso — o que pode indicar que o prazo de parcelamento está além da capacidade de pagamento.

**Insights possíveis:**
- Alta concentração de "Inadimplente desde a 1ª": revisar processo de originação e análise de crédito
- "Quebrou após N parcelas" com N baixo (1–3): reforçar contato preventivo nas primeiras parcelas
- Clientes "mistos" com alto valor em aberto: candidatos a renegociação com desconto
- Comparação por segmento (Bancário vs. Agro) pode revelar diferentes perfis de risco

---

### 5. Clientes & Ranking

**Propósito:** Identificar quais clientes representam o maior risco financeiro e priorizar o esforço de cobrança com base em dados objetivos.

#### Sistema de Score de Prioridade

Cada cliente recebe uma pontuação calculada como:

```
Score = Valor em Aberto × (1 + log(1 + Dias de Atraso) / 10)
```

O logaritmo amplifica o impacto do tempo de atraso sem deixar que ele domine completamente o valor financeiro. Assim, um cliente com R$ 50.000 em aberto há 10 dias pode ter score menor que um cliente com R$ 30.000 há 200 dias — porque o risco real de não-recuperação do segundo é muito maior.

O ranking final ordena clientes do maior para o menor score, priorizando automaticamente quem deve ser abordado primeiro.

#### Análise de Pareto (80/20)

Identifica qual proporção de clientes concentra 80% do valor total em aberto. Em carteiras típicas, 20% dos devedores respondem por 80% da inadimplência — confirmando onde concentrar os recursos de cobrança.

#### Segmentação

Distribui a carteira entre os segmentos (Bancário, Agro, Outros) mostrando valor em aberto, valor recebido e taxa de inadimplência por segmento. Permite identificar se um segmento específico está puxando os indicadores negativos.

**Insights possíveis:**
- Clientes no topo do ranking com mais de 180 dias de atraso são candidatos prioritários a ação jurídica
- Alta concentração de valor em poucos clientes (Pareto muito concentrado) = risco de carteira; diversificação necessária
- Segmento com inadimplência muito acima da média pode indicar crise setorial ou fragilidade no processo de aprovação daquele perfil

#### Filtros disponíveis

A página de Clientes & Ranking possui filtros independentes das demais páginas: segmento, situação, período de competência, e faixa de valor. Útil para análises segmentadas sem afetar o restante do painel.

---

### 6. Fechamento Mensal

**Propósito:** Comparar dois períodos lado a lado para avaliar a evolução dos indicadores e embasar a reunião mensal de resultados.

#### Como funciona

O usuário seleciona dois períodos (ex.: abril vs. março) e o sistema calcula automaticamente a variação de cada indicador. Cada linha da tabela de comparação exibe:

- Valor do período A e do período B
- Delta absoluto (diferença)
- Seta de tendência: verde quando o indicador melhorou, vermelho quando piorou

Os indicadores comparados incluem: volume recebido, volume vencido, % de inadimplência, % de dinheiro novo, % de dinheiro velho, quantidade de cobranças recebidas e cobranças vencidas.

**Racional:** A comparação entre períodos é mais informativa do que olhar um número isolado. Uma inadimplência de 45% é preocupante — mas se em dois meses ela caiu de 65% para 45%, o movimento é positivo e a estratégia está funcionando.

**Insights possíveis:**
- Delta negativo consistente na inadimplência ao longo de múltiplos fechamentos = estratégia eficaz, manter curso
- Delta positivo em dinheiro novo com delta negativo em dinheiro velho = carteira se normalizando
- Volume recebido estável com inadimplência crescente = o volume de cobranças geradas está aumentando mais rápido que a recuperação

---

## Filtros do Sistema

Todas as páginas possuem filtros que operam de forma **independente** entre si — ajustar o filtro no Diagnóstico não afeta o Ranking de Clientes, por exemplo.

| Filtro | Função |
|---|---|
| **Segmento** | Bancário, Agro ou Outros — baseado no prefixo do nome do cliente |
| **Situação** | Recebida, Vencida, Confirmada, Pendente |
| **Período** | Seleção por meses específicos de competência ou intervalo de datas |
| **Valor mín./máx.** | Restringe a análise a cobranças dentro de uma faixa de valor |

O botão **"Limpar filtros"** aparece automaticamente quando algum filtro está ativo e restaura a visão completa da carteira.

---

## Glossário

| Termo | Definição no sistema |
|---|---|
| **Competência** | Mês e ano do Vencimento Original da cobrança — representa *quando* a dívida deveria ter sido paga |
| **Vencimento Original** | Data original de vencimento (antes de renegociações, se houver) |
| **Data de Pagamento** | Data em que o pagamento foi efetivamente confirmado |
| **Valor Bruto** | Valor nominal da cobrança conforme planilha |
| **Valor Líquido** | Valor após desconto de taxas do sistema de cobrança |
| **Aging** | Estratificação das dívidas vencidas por tempo de atraso |
| **Score de prioridade** | Pontuação que combina valor em aberto e tempo de atraso para rankear devedores |
| **Dinheiro velho** | Pagamento recebido com pelo menos 1 mês de atraso em relação ao vencimento original |
| **Dinheiro novo** | Pagamento recebido no prazo (mesmo mês do vencimento ou antes) |

---

*Painel Analítico de Cobranças · Mario Jorge Advocacia · Desenvolvido por Bybrain*

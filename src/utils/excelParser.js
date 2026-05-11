import * as XLSX from 'xlsx';
import { excelDateToJS, getSegmento, daysBetween, getAgingBucket, getPriority, getAcaoRecomendada } from './formatters';

// Columns mapped to internal field names.
// '_ignorar' = explicitly discarded per business rules.
const COLUMN_MAP = {
  // Cliente
  'nome': 'nome',
  'cliente': 'nome',
  'razão social': 'nome',
  'razao social': 'nome',

  // Documento
  'cpf ou cnpj': 'documento',
  'cpf/cnpj': 'documento',
  'cpf': 'documento',
  'cnpj': 'documento',
  'documento': 'documento',

  // Identificadores internos
  'identificador': 'id',
  'identificador externo': 'idExterno',

  // Contato
  'email': 'email',
  'e-mail': 'email',
  'celular': 'celular',
  'fone': 'fone',
  'celular / fone': 'celular',

  // Datas usadas
  'vencimento': 'vencimento',
  'vencimento original': 'vencimentoOriginal',
  'data de pagamento': 'dataPagamento',

  // Datas desconsideradas
  'data de criação': '_ignorar',
  'data de criacao': '_ignorar',
  'data de confirmação': '_ignorar',
  'data de confirmacao': '_ignorar',
  'data de crédito': '_ignorar',
  'data de credito': '_ignorar',
  'data estimada de crédito': '_ignorar',
  'data estimada de credito': '_ignorar',

  // Valores
  'valor': 'valor',
  'valor original': 'valorOriginal',
  'valor líquido': 'valorLiquido',
  'valor liquido': 'valorLiquido',

  // Colunas desconsideradas
  'número da fatura': '_ignorar',
  'numero da fatura': '_ignorar',
  'número do boleto': '_ignorar',
  'numero do boleto': '_ignorar',
  'usuário': '_ignorar',
  'usuario': '_ignorar',

  // Status / classificação
  'situação': 'situacao',
  'situacao': 'situacao',
  'status': 'situacao',
  'forma de pagamento': 'formaPagamento',
  'tipo de cobrança': 'tipoCobranca',
  'tipo de cobranca': 'tipoCobranca',

  // Gestão
  'descrição': 'descricao',
  'descricao': 'descricao',
  'grupos': 'grupos',
  'responsável': 'responsavel',
  'responsavel': 'responsavel',
};

const normalizeKey = (k) =>
  String(k).toLowerCase().trim().replace(/\s+/g, ' ');

/**
 * Normaliza a situação para valores internos canônicos.
 * Para fins de Receita/Inadimplência apenas 'recebida' e 'vencida' são usadas.
 * As demais aparecem como complemento.
 */
export const parseSituacao = (raw) => {
  if (!raw) return 'desconhecido';
  const s = String(raw).toLowerCase().trim();

  // Receita: Recebida
  if (s === 'recebida' || s === 'recebido') return 'recebida';
  if (s.includes('liquidada') || s.includes('quitada')) return 'recebida';

  // Inadimplência: Vencida
  if (s === 'vencida' || s === 'vencido') return 'vencida';
  if (s.includes('inadimplente')) return 'vencida';

  // Complementares
  if (s === 'confirmada' || s === 'confirmado') return 'confirmada';
  if (s === 'pendente') return 'pendente';
  if (s.includes('parcial')) return 'parcial';

  return s; // retorna o valor bruto se não reconhecido
};

const parseNumber = (v) => {
  if (v === null || v === undefined || v === '') return 0;
  if (typeof v === 'number') return v;
  const s = String(v).replace(/[R$\s]/g, '').replace(/\./g, '').replace(',', '.');
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
};

export async function parseExcelFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array', cellDates: false });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: true });

        if (!rawRows.length) {
          reject(new Error('Planilha vazia ou sem dados reconhecíveis.'));
          return;
        }

        // Build column mapping
        const sampleRow = rawRows[0];
        const originalKeys = Object.keys(sampleRow);
        const keyMapping = {};   // originalKey → internalField
        const unmappedCols = [];

        originalKeys.forEach(k => {
          const norm = normalizeKey(k);
          const mapped = COLUMN_MAP[norm];
          if (mapped && mapped !== '_ignorar') {
            keyMapping[k] = mapped;
          } else if (!mapped) {
            unmappedCols.push(k);
          }
          // '_ignorar': silently discarded
        });

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const rows = rawRows.map((raw, idx) => {
          const row = { _idx: idx };

          // Map known columns
          originalKeys.forEach(k => {
            const mapped = keyMapping[k];
            if (mapped) row[mapped] = raw[k];
          });

          // Parse dates
          row.vencimento         = excelDateToJS(row.vencimento);
          row.vencimentoOriginal = excelDateToJS(row.vencimentoOriginal);
          row.dataPagamento      = excelDateToJS(row.dataPagamento);

          // Parse values — "Valor" e "Valor Líquido" conforme regras de negócio
          row.valor        = parseNumber(row.valor);
          row.valorLiquido = parseNumber(row.valorLiquido) || row.valor; // fallback to valor
          row.valorOriginal = parseNumber(row.valorOriginal || row.valor);

          // Normalize status
          row.situacaoRaw = row.situacao;
          row.situacao    = parseSituacao(row.situacao);

          // Referência de data para aging: Vencimento Original (se disponível), senão Vencimento
          const refDate = row.vencimentoOriginal || row.vencimento;

          // Dias de atraso
          let diasAtraso = null;
          if (refDate) {
            if (row.situacao === 'recebida' && row.dataPagamento) {
              // Para recebidas: atraso = dias entre venc. original e data de pagamento
              diasAtraso = daysBetween(refDate, row.dataPagamento);
            } else if (row.situacao === 'vencida') {
              // Para vencidas: atraso = dias desde venc. original até hoje
              diasAtraso = daysBetween(refDate, today);
            }
          }
          const rawDias = diasAtraso !== null ? diasAtraso : null;
          row.diasAtraso  = rawDias !== null ? Math.max(0, rawDias) : 0;
          // Aging bucket: apenas para vencidas (dias reais, não clampados)
          row.agingBucket = row.situacao === 'vencida'
            ? getAgingBucket(rawDias)
            : 'Sem atraso';

          // Vencidos: soma de "Valor" apenas para situação "Vencida"
          row.valorAberto = row.situacao === 'vencida' ? row.valor : 0;

          // Segmento: BC = Bancário, AG = Agro
          row.segmento = getSegmento(row.nome);

          // Competência baseada em Vencimento Original (ou Vencimento como fallback)
          const compDate = row.vencimentoOriginal || row.vencimento;
          if (compDate) {
            row.competenciaKey   = `${compDate.getFullYear()}-${String(compDate.getMonth() + 1).padStart(2, '0')}`;
            row.competenciaLabel = compDate.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
          } else {
            row.competenciaKey   = 'Sem data';
            row.competenciaLabel = 'Sem data';
          }

          // Priority & recommended action
          row.prioridade      = getPriority(row.valorAberto, row.diasAtraso);
          row.acaoRecomendada = getAcaoRecomendada(row.diasAtraso);

          return row;
        });

        resolve({ rows, unmappedCols, sheetName, totalSheets: workbook.SheetNames.length });
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('Falha ao ler o arquivo.'));
    reader.readAsArrayBuffer(file);
  });
}

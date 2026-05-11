import { PRIORITY_THRESHOLDS } from '../constants';

export const fmtBRL = (value) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value ?? 0);

export const fmtPct = (value, decimals = 1) =>
  `${(value ?? 0).toFixed(decimals)}%`;

export const fmtDate = (date) => {
  if (!date) return '—';
  if (typeof date === 'string') return date;
  if (date instanceof Date) {
    return date.toLocaleDateString('pt-BR');
  }
  return String(date);
};

export const fmtShortDate = (date) => {
  if (!date) return '—';
  if (date instanceof Date) {
    return date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
  }
  return String(date);
};

// Convert Excel serial date to JS Date
// IMPORTANT: always create a "local midnight" date to avoid UTC-3 timezone
// shifting dates to the previous day/month/year.
export const excelDateToJS = (serial) => {
  if (serial === null || serial === undefined || serial === '') return null;

  // Already a Date (e.g. from SheetJS cellDates:true)
  if (serial instanceof Date) {
    if (isNaN(serial.getTime())) return null;
    // Extract UTC components to get the intended calendar date
    return new Date(serial.getUTCFullYear(), serial.getUTCMonth(), serial.getUTCDate());
  }

  // Excel serial number (most common path)
  if (typeof serial === 'number') {
    const utc = (serial - 25569) * 86400000;
    const tmp = new Date(utc);
    if (isNaN(tmp.getTime())) return null;
    // Use UTC accessors so the date is NOT shifted by local timezone
    return new Date(tmp.getUTCFullYear(), tmp.getUTCMonth(), tmp.getUTCDate());
  }

  // String fallback: handle Brazilian format DD/MM/YYYY (or DD/MM/YY)
  if (typeof serial === 'string') {
    const s = serial.trim();
    // DD/MM/YYYY
    const br = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (br) return new Date(+br[3], +br[2] - 1, +br[1]);
    // DD/MM/YY
    const brShort = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2})$/);
    if (brShort) return new Date(2000 + +brShort[3], +brShort[2] - 1, +brShort[1]);
    // YYYY-MM-DD (ISO)
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return new Date(+iso[1], +iso[2] - 1, +iso[3]);
    // Last resort
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }

  return null;
};

export const daysBetween = (d1, d2) => {
  if (!d1 || !d2) return null;
  const diff = d2.getTime() - d1.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
};

export const getAgingBucket = (days) => {
  if (days === null || days === undefined) return 'Sem data';
  if (days <= 0)   return 'Vencimento futuro';
  if (days <= 30)  return '1–30 dias';
  if (days <= 60)  return '31–60 dias';
  if (days <= 90)  return '61–90 dias';
  if (days <= 120) return '91–120 dias';
  if (days <= 180) return '121–180 dias';
  if (days <= 360) return '181–360 dias';
  return '360+ dias';
};

export const getSegmento = (nome) => {
  if (!nome) return 'Outros';
  if (/\bBC[\s\-]/i.test(nome) || nome.toUpperCase().startsWith('BC')) return 'Bancário';
  if (/\bAG[\s\-]/i.test(nome) || nome.toUpperCase().startsWith('AG')) return 'Agro';
  return 'Outros';
};

export const getPriority = (valorAberto, diasAtraso) => {
  if (!valorAberto || valorAberto <= 0) return 'baixa';
  if (diasAtraso > PRIORITY_THRESHOLDS.diasAlta  || valorAberto > PRIORITY_THRESHOLDS.valorAlta)  return 'alta';
  if (diasAtraso > PRIORITY_THRESHOLDS.diasMedia || valorAberto > PRIORITY_THRESHOLDS.valorMedia) return 'media';
  return 'baixa';
};

export const getAcaoRecomendada = (diasAtraso) => {
  if (!diasAtraso || diasAtraso <= 0) return 'Manter monitoramento';
  if (diasAtraso <= 30) return 'Lembrete amigável (WhatsApp/E-mail)';
  if (diasAtraso <= 60) return 'Negociação ativa — propor parcelamento';
  return 'Medidas rígidas (jurídico / negativação)';
};

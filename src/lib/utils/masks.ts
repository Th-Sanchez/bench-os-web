const MAX_CURRENCY_DIGITS = 11;

export function unmaskDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export function maskInteger(value: string, maxLength = 4): string {
  return unmaskDigits(value).slice(0, maxLength);
}

export function maskCurrencyBRL(raw: string): string {
  const digits = unmaskDigits(raw).slice(0, MAX_CURRENCY_DIGITS);
  if (!digits) return '';
  const cents = Number.parseInt(digits, 10);
  if (!Number.isFinite(cents) || cents <= 0) return '';
  const padded = String(cents).padStart(3, '0');
  const integerPart = padded.slice(0, -2);
  const decimalPart = padded.slice(-2);
  const formattedInt = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${formattedInt},${decimalPart}`;
}

export function formatCurrencyInput(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return '';
  }
  return maskCurrencyBRL(String(Math.round(value * 100)));
}

export function parseCurrencyBRL(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return 0;

  if (trimmed.includes(',')) {
    const normalized = trimmed.replace(/[^\d,]/g, '').replace(',', '.');
    const parsed = Number.parseFloat(normalized);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) / 100 : 0;
  }

  const cleaned = trimmed.replace(/[^\d.]/g, '');
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) / 100 : 0;
}

export function maskPhoneBR(raw: string): string {
  const digits = unmaskDigits(raw).slice(0, 11);
  if (!digits) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return digits.replace(/^(\d{2})(\d+)/, '($1) $2');
  if (digits.length <= 10) return digits.replace(/^(\d{2})(\d{4})(\d+)/, '($1) $2-$3');
  return digits.replace(/^(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
}

export function unmaskCpfCnpj(value: string): string {
  return value.toUpperCase().replace(/[^0-9A-Z]/g, '');
}

export function maskCpfCnpj(raw: string): string {
  const cleaned = unmaskCpfCnpj(raw).slice(0, 14);
  if (!cleaned) return '';

  const hasLetters = /[A-Z]/.test(cleaned);
  if (!hasLetters && cleaned.length <= 11) {
    return cleaned
      .replace(/^(\d{3})(\d)/, '$1.$2')
      .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3-$4');
  }

  // CNPJ (numeric or RFB 2026 alphanumeric): positions 13-14 (check digits) are digits only
  const base = cleaned.slice(0, 12);
  const dv = cleaned.slice(12, 14).replace(/\D/g, '');
  const cnpj = `${base}${dv}`;

  return cnpj
    .replace(/^([0-9A-Z]{2})([0-9A-Z])/, '$1.$2')
    .replace(/^([0-9A-Z]{2})\.([0-9A-Z]{3})([0-9A-Z])/, '$1.$2.$3')
    .replace(/^([0-9A-Z]{2})\.([0-9A-Z]{3})\.([0-9A-Z]{3})([0-9A-Z])/, '$1.$2.$3/$4')
    .replace(/^([0-9A-Z]{2})\.([0-9A-Z]{3})\.([0-9A-Z]{3})\/([0-9A-Z]{4})(\d)/, '$1.$2.$3/$4-$5');
}

const VALID_BR_DDDS = new Set([
  '11', '12', '13', '14', '15', '16', '17', '18', '19',
  '21', '22', '24', '27', '28',
  '31', '32', '33', '34', '35', '37', '38',
  '41', '42', '43', '44', '45', '46', '47', '48', '49',
  '51', '53', '54', '55',
  '61', '62', '63', '64', '65', '66', '67', '68', '69',
  '71', '73', '74', '75', '77', '79',
  '81', '82', '83', '84', '85', '86', '87', '88', '89',
  '91', '92', '93', '94', '95', '96', '97', '98', '99',
]);

function allCharsEqual(value: string): boolean {
  return value.length === 0 || /^(.)\1+$/.test(value);
}

export function isValidCpf(raw: string): boolean {
  const digits = unmaskDigits(raw);
  if (digits.length !== 11 || allCharsEqual(digits)) return false;

  let sum1 = 0;
  for (let i = 0; i < 9; i++) {
    sum1 += Number(digits[i]) * (10 - i);
  }
  const dv1 = (sum1 * 10) % 11 === 10 ? 0 : (sum1 * 10) % 11;
  if (dv1 !== Number(digits[9])) return false;

  let sum2 = 0;
  for (let i = 0; i < 10; i++) {
    sum2 += Number(digits[i]) * (11 - i);
  }
  const dv2 = (sum2 * 10) % 11 === 10 ? 0 : (sum2 * 10) % 11;
  return dv2 === Number(digits[10]);
}

export function isValidCnpj(raw: string): boolean {
  const normalized = unmaskCpfCnpj(raw);
  if (normalized.length !== 14 || allCharsEqual(normalized)) return false;
  if (!/^[0-9A-Z]{12}\d{2}$/.test(normalized)) return false;

  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  let sum1 = 0;
  for (let i = 0; i < 12; i++) {
    sum1 += (normalized.charCodeAt(i) - 48) * w1[i];
  }
  const rem1 = sum1 % 11;
  const dv1 = rem1 < 2 ? 0 : 11 - rem1;
  if (dv1 !== Number(normalized[12])) return false;

  const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  let sum2 = 0;
  for (let i = 0; i < 13; i++) {
    sum2 += (normalized.charCodeAt(i) - 48) * w2[i];
  }
  const rem2 = sum2 % 11;
  const dv2 = rem2 < 2 ? 0 : 11 - rem2;
  return dv2 === Number(normalized[13]);
}

export function isValidCpfOrCnpj(raw: string): boolean {
  const normalized = unmaskCpfCnpj(raw);
  if (normalized.length === 11 && /^\d{11}$/.test(normalized)) return isValidCpf(normalized);
  if (normalized.length === 14) return isValidCnpj(normalized);
  return false;
}

export function isValidBrazilianPhone(raw: string): boolean {
  let digits = unmaskDigits(raw);
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
    digits = digits.slice(2);
  }
  if (digits.length !== 10 && digits.length !== 11) return false;
  if (!VALID_BR_DDDS.has(digits.slice(0, 2))) return false;
  const local = digits.slice(2);
  if (allCharsEqual(local)) return false;
  if (digits.length === 11) {
    return local[0] === '9' && local[1] !== '0';
  }
  return local[0] >= '2' && local[0] <= '5';
}

export function formatBRL(value: number | null | undefined, locale: 'pt-BR' | 'en' = 'pt-BR'): string {
  const amount = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(amount);
}

export function formatDate(iso: string | null | undefined, locale: 'pt-BR' | 'en' = 'pt-BR'): string {
  if (!iso) return '—';
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T12:00:00` : iso;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function formatDateTime(iso: string | null | undefined, locale: 'pt-BR' | 'en' = 'pt-BR'): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getMonthRange(year: number, monthZeroIndexed: number): { from: string; to: string } {
  const first = new Date(year, monthZeroIndexed, 1);
  const last = new Date(year, monthZeroIndexed + 1, 0);
  return { from: toIsoDate(first), to: toIsoDate(last) };
}

export function buildWhatsappDirectUrl(phone: string | null | undefined, text?: string): string | null {
  if (!phone) return null;
  const digits = unmaskDigits(phone);
  if (!digits) return null;
  const withCountry = digits.length <= 11 ? `55${digits}` : digits;
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${withCountry}${query}`;
}

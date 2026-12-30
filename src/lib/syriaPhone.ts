const DIGIT_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

function toLatinDigits(value: string): string {
  return value.replace(/[٠-٩۰-۹]/g, (ch) => DIGIT_MAP[ch] ?? ch);
}

/**
 * Validates and normalizes a Syrian mobile phone number to E.164 format (+9639XXXXXXXX).
 * Accepts: 09XXXXXXXX, 9XXXXXXXX, 9639XXXXXXXX, 009639XXXXXXXX, +9639XXXXXXXX
 * (including spaces, dashes, or Arabic/Persian digits).
 */
export function normalizeSyrianPhone(raw: string): string | null {
  const cleaned = toLatinDigits(raw).replace(/[\s\-()./]/g, '');
  if (!cleaned) return null;

  let local = cleaned;
  if (local.startsWith('+963')) {
    local = local.slice(4);
  } else if (local.startsWith('00963')) {
    local = local.slice(5);
  } else if (local.startsWith('963')) {
    local = local.slice(3);
  }

  if (local.startsWith('0')) {
    local = local.slice(1);
  }

  if (!/^9\d{8}$/.test(local)) {
    return null;
  }

  return `+963${local}`;
}

export function isValidSyrianPhone(raw: string): boolean {
  return normalizeSyrianPhone(raw) !== null;
}

export function formatSyrianPhone(raw?: string | null): string {
  if (!raw) return '—';
  const normalized = normalizeSyrianPhone(raw);
  if (!normalized) return raw;
  const digits = normalized.slice(4); // 9XXXXXXXX
  return `+963 ${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 9)}`;
}

export const SYRIA_PHONE_ERROR =
  'يرجى إدخال رقم موبايل سوري صحيح (مثال: 0933123456 أو +963933123456).';

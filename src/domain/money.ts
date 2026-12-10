import { fail, ok, type Result } from './result';

/** All money is CAD integer cents. Floats never reach domain state. */

const cadFormatter = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' });

export function formatCad(cents: number): string {
  assertCents(cents);
  return cadFormatter.format(cents / 100);
}

export function assertCents(cents: number): void {
  if (!Number.isSafeInteger(cents)) throw new Error(`Money must be integer cents, got ${cents}`);
}

export function sumCents(values: readonly number[]): number {
  return values.reduce((total, value) => {
    assertCents(value);
    return total + value;
  }, 0);
}

/**
 * Parses a user-entered dollar amount ("125", "125.5", "$1,250.00") into cents
 * using string arithmetic, so no floating-point rounding is involved.
 */
export function parseCadToCents(input: string): Result<number> {
  const cleaned = input.trim().replace(/^\$/, '').replace(/,/g, '');
  const m = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!m) return fail('VALIDATION', 'Enter an amount in dollars, for example 125 or 125.50.');
  const dollars = Number(m[1]);
  const fraction = (m[2] ?? '').padEnd(2, '0');
  return ok(dollars * 100 + Number(fraction));
}

/** Formats cents for an editable input ("1250.50"). */
export function centsToInputValue(cents: number): string {
  assertCents(cents);
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

import { describe, expect, it } from 'vitest';
import { centsToInputValue, formatCad, parseCadToCents, sumCents } from '@/domain/money';

describe('money', () => {
  it('formats integer cents as CAD', () => {
    expect(formatCad(48_000)).toBe('$480.00');
    expect(formatCad(5)).toBe('$0.05');
    expect(formatCad(123_456_789)).toBe('$1,234,567.89');
  });

  it('rejects non-integer cents', () => {
    expect(() => formatCad(10.5)).toThrow();
    expect(() => sumCents([100, 0.1])).toThrow();
  });

  it('sums cents exactly where floats would drift', () => {
    expect(sumCents([10, 20])).toBe(30); // 0.1 + 0.2 !== 0.3 in floats
    expect(sumCents([])).toBe(0);
  });

  it('parses user-entered dollars without floating-point error', () => {
    expect(parseCadToCents('125')).toEqual({ ok: true, value: 12_500 });
    expect(parseCadToCents('125.5')).toEqual({ ok: true, value: 12_550 });
    expect(parseCadToCents('$1,250.05')).toEqual({ ok: true, value: 125_005 });
    expect(parseCadToCents('0.29')).toEqual({ ok: true, value: 29 });
    expect(parseCadToCents('1.005').ok).toBe(false);
    expect(parseCadToCents('-5').ok).toBe(false);
    expect(parseCadToCents('abc').ok).toBe(false);
  });

  it('formats cents for editable inputs', () => {
    expect(centsToInputValue(12_550)).toBe('125.50');
    expect(centsToInputValue(7)).toBe('0.07');
  });
});

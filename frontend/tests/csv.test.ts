import { describe, expect, it } from 'vitest';
import { csvCell, csvDocument } from '../src/utils/csv';

describe('CSV export safety', () => {
  it.each(['=', '+', '-', '@'])('prefixes formula-like values beginning with %s', (prefix) => {
    expect(csvCell(`${prefix}SUM(A1:A2)`)).toBe(`'${prefix}SUM(A1:A2)`);
  });

  it('escapes commas, quotes, and line breaks', () => {
    expect(csvDocument([['Customer, A', 'He said "yes"', 'line\nbreak']])).toBe(
      '"Customer, A","He said ""yes""","line\nbreak"\r\n',
    );
  });

  it('keeps numeric values numeric-looking in the CSV', () => {
    expect(csvCell(-5)).toBe('-5');
  });
});

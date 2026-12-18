import { describe, expect, it } from 'vitest';
import { isLowStock } from '../src/utils/stock';

describe('minimum stock semantics', () => {
  it('does not flag positive stock when minStock is zero', () => {
    expect(isLowStock(5, 0)).toBe(false);
  });

  it('treats zero stock as out of stock when minStock is zero', () => {
    expect(isLowStock(0, 0)).toBe(true);
  });

  it('flags stock below a positive threshold', () => {
    expect(isLowStock(4, 5)).toBe(true);
  });

  it('flags stock equal to a positive threshold', () => {
    expect(isLowStock(5, 5)).toBe(true);
  });

  it('does not flag stock above a positive threshold', () => {
    expect(isLowStock(6, 5)).toBe(false);
  });
});

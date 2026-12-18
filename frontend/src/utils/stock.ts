export function isLowStock(stock: number, minStock: number) {
  return stock === 0 || (minStock > 0 && stock <= minStock);
}

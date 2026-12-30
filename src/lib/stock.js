/** Low-stock warnings are optional: only products with a warning level are flagged. */
export const isLowStock = (p) =>
  p.trackStock && p.lowStockLevel != null && (p.stock ?? 0) <= p.lowStockLevel

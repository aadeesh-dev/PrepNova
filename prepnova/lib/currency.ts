export function toPaise(amount: string | number): number {
  const n = typeof amount === "string" ? parseFloat(amount) : amount;
  if (isNaN(n) || !isFinite(n)) return 0;
  return Math.round(n * 100);
}

export function fromPaise(paise: number): string {
  return (paise / 100).toFixed(2);
}

export function sumLineItems<T>(
  items: T[],
  getPrice: (item: T) => string | number,
  getQuantity: (item: T) => number
): string {
  const totalPaise = items.reduce(
    (sum, item) => sum + toPaise(getPrice(item)) * getQuantity(item),
    0
  );
  return fromPaise(totalPaise);
}

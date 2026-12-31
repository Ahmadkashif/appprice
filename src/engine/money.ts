/** Money is whole cents. */
/** a * b / c on whole numbers, to the nearest whole, halves away from zero. */
export function share(a: number, b: number, c: number): number {
  const top = BigInt(a) * BigInt(b), low = BigInt(c), minus = top < 0n, t = minus ? -top : top, r = (t * 2n + low) / (low * 2n);
  return Number(minus ? -r : r);
}

/** "$1,234.50", "(12.00)", "1234.5-" to cents. Null when it is not an amount. */
export function cents(text: string): number | null {
  const s = text.trim().replace(/\u2212/g, "-"), minus = /^\(.*\)$/.test(s) || /^-|-$|^\$\s*-/.test(s) || /\bCR$/i.test(s);
  const t = s.replace(/^\(|\)$|\bCR$|[$\s-]|USD/gi, "");
  if (!/^(\d+|\d{1,3}(,\d{3})+)?(\.\d{1,4})?$/.test(t) || !/\d/.test(t)) return null;
  const [whole, part = ""] = t.replace(/,/g, "").split("."), n = share(Number((whole || "0") + part.padEnd(4, "0")), 1, 100);
  return Number.isSafeInteger(n) ? (minus && n ? -n : n) : null;
}

export const dollars = (c: number) => `${c < 0 ? "-" : ""}$${(Math.floor(Math.abs(c) / 100)).toLocaleString("en-US")}.${String(Math.abs(c) % 100).padStart(2, "0")}`;

/** Shares a whole amount out by weight. The parts always add up to the amount: the odd cents go to the largest remainders. */
export function split(amount: number, weights: number[]): number[] {
  let w = weights.map((x) => Math.max(0, x)), sum = w.reduce((a, b) => a + b, 0);
  if (!w.length) return [];
  if (!sum) { w = w.map(() => 1); sum = w.length; }
  const exact = w.map((x) => (amount * x) / sum), out = exact.map(Math.floor), left = amount - out.reduce((a, b) => a + b, 0);
  exact.map((x, i) => [x - out[i]!, i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, left).forEach(([, i]) => out[i]!++);
  return out;
}

/** Did a price change work? Counts before and after, against the rest of the menu over the same days. */
import { addDays, days } from "./dates.ts";

export type Sale = { day: string; dish: string; qty: number; /** Price of one, in cents. */ price: number };
export type Change = { dish: string; day: string; from: number; to: number };
export type Answer = {
  change: Change; weeks: number; /** How many were sold before and after, over the same number of weeks. */ before: number; after: number;
  /** Change in sales after taking out what the rest of the menu did: -0.1 is 10% fewer. With the lowest and highest that fit. */
  effect: number; low: number; high: number;
};
/** Real sales jump about more than chance alone would have them. Set on half of the real records in docs/MEASUREMENTS.md, checked on the other half. */
export const SPREAD = 2.5;
export const Z = 1.645; // nine times in ten
export const LEAST = 30, WEEKS = { least: 2, most: 8 };

/** Finds the day a dish's usual price moved by 3% or more and stayed there. */
export function findChanges(sales: Sale[], dish: string): Change[] {
  const perDay = new Map<string, Map<number, number>>();
  for (const s of sales) if (s.dish === dish && s.price > 0) { const d = perDay.get(s.day) ?? perDay.set(s.day, new Map()).get(s.day)!; d.set(s.price, (d.get(s.price) ?? 0) + s.qty); }
  const usual = [...perDay].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([day, m]) => ({ day, price: [...m].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]![0] }));
  const out: Change[] = [];
  let at = usual[0]?.price ?? 0;
  for (let i = 1; i < usual.length; i++) {
    const p = usual[i]!.price;
    if (Math.abs(p / at - 1) < 0.03) continue;
    // One odd day is a discount or a slip. Three days in a row at the new price are a change.
    if (usual.slice(i, i + 3).length === 3 && usual.slice(i, i + 3).every((u) => Math.abs(u.price / p - 1) < 0.03)) { out.push({ dish, day: usual[i]!.day, from: at, to: p }); at = p; }
  }
  return out;
}

/** Null when there is too little to say anything. `others` are dishes whose own price stayed put. */
export function didItWork(sales: Sale[], c: Change, others: Set<string>, first: string, last: string, spread = SPREAD): Answer | null {
  const weeks = Math.min(WEEKS.most, Math.floor(days(first, addDays(c.day, -1)) / 7), Math.floor(days(c.day, last) / 7));
  if (weeks < WEEKS.least) return null;
  const a = addDays(c.day, -7 * weeks), b = addDays(c.day, 7 * weeks - 1), week = (d: string) => Math.floor((days(a, d) - 1) / 7);
  const mine = new Array<number>(weeks * 2).fill(0), rest = new Array<number>(weeks * 2).fill(0);
  for (const s of sales) if (s.day >= a && s.day <= b) { if (s.dish === c.dish) mine[week(s.day)]! += s.qty; else if (others.has(s.dish)) rest[week(s.day)]! += s.qty; }
  const sum = (l: number[], x: number, y: number) => l.slice(x, y).reduce((n, v) => n + v, 0), y0 = sum(mine, 0, weeks), y1 = sum(mine, weeks, weeks * 2), z0 = sum(rest, 0, weeks), z1 = sum(rest, weeks, weeks * 2);
  if (y0 < LEAST || z0 < LEAST * 2 || z1 < LEAST * 2) return null;
  // How far each week strays from its own half's share of the menu, compared with what chance alone gives.
  let stray = 0, free = 0;
  for (const [f, t, y, z] of [[0, weeks, y0, z0], [weeks, weeks * 2, y1, z1]] as const) {
    if (!y) continue;
    const share = y / (y + z);
    for (let i = f; i < t; i++) { const n = mine[i]! + rest[i]!; if (n) stray += (mine[i]! - n * share) ** 2 / (n * share * (1 - share)); }
    free += weeks - 1;
  }
  const over = Math.max(1, free ? stray / free : 1), log = Math.log((y1 + 0.5) / z1) - Math.log((y0 + 0.5) / z0), wide = Z * Math.sqrt(over * (1 / (y0 + 0.5) + 1 / (y1 + 0.5) + 1 / z0 + 1 / z1) + (spread * drift(weeks)) ** 2);
  return { change: c, weeks, before: y0, after: y1, effect: Math.exp(log) - 1, low: Math.exp(log - wide) - 1, high: Math.exp(log + wide) - 1 };
}
/** Tastes and seasons move a dish even when its price stands still. */
const drift = (weeks: number) => 0.05 * Math.sqrt(weeks);

export type Verdict = "better" | "worse" | "too soon";
/** Against the sales that can be lost (see price.ts). */
export function verdict(a: Answer | null, canLose: number): Verdict {
  if (!a) return "too soon";
  return a.low > -canLose ? "better" : a.high < -canLose ? "worse" : "too soon";
}

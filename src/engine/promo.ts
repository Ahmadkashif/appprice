import type { OrderResult } from "./profit.ts";
import type { Dish, Order, Promo } from "./types.ts";
import { addDays, days } from "./dates.ts";

export type PromoResult = {
  orders: number; discount: number; /** Profit on the orders with a known cost. */ profit: number | null; known: number;
  /** What these orders would have earned more without the offer, had they all come anyway. */ loses: number;
  /** Part of these orders that must be ones you would not have had. Null when even a new order loses money. */ mustBeNew: number | null;
  /** The part that looks new, lowest and highest, against the same number of weeks before. Null when they can't be compared. */ looksNew: { low: number; high: number } | null;
  pays: "yes" | "no" | "too soon";
  perDay: number; before: number | null;
};
export const inPromo = (p: Promo, o: Order) => o.app === p.app && p.from <= o.day && o.day <= p.to && o.fees.discount > 0 && (!p.dishes.length || o.lines.some((l) => l.dish && p.dishes.includes(l.dish)));

/**
 * An offer pays only through orders it brings. With profit P on its orders, and L lost on them had they come anyway,
 * the part x that must be new solves x * P = (1 - x) * L.
 * Without the offer, money off is money kept. A free item is one item not cooked, and no fee on it.
 */
export function promoResult(p: Promo, all: OrderResult[], through: string, dishes: Map<string, Dish>): PromoResult {
  const app = all.filter((r) => r.order.app === p.app), mine = app.filter((r) => inPromo(p, r.order)), known = mine.filter((r) => r.profit !== null), profit = known.length ? known.reduce((n, r) => n + r.profit!, 0) : null;
  const plain = app.filter((r) => !r.order.fees.discount && r.order.sales > 0), from = plain.length ? plain : known, total = (l: OrderResult[], f: (r: OrderResult) => number) => l.reduce((n, r) => n + f(r), 0), fee = (r: OrderResult) => r.order.fees.commission + r.order.fees.processing;
  const rate = total(from, fee) / Math.max(1, total(from, (r) => r.order.sales));
  const loses = Math.round(total(known, (r) => {
    const o = r.order, d = o.fees.discount;
    if (p.kind === "off") return d + fee(r) - rate * o.sales;
    const l = r.parts.find((x) => x.dish && (!p.dishes.length || p.dishes.includes(x.dish)) && x.sales > 0), c = l && dishes.get(l.dish!)?.cost, one = l ? l.sales / l.qty : 0;
    return (c && one ? (Math.min(l.qty, d / one)) * ((c.food ?? 0) + c.pack) : d) + fee(r) - rate * (o.sales - d);
  }));
  const to = p.to < through ? p.to : through, long = Math.max(1, days(p.from, to)), first = app.reduce((d, r) => (r.order.day < d ? r.order.day : d), "9999-12-31");
  // Whole weeks, so that Fridays are compared with Fridays.
  const weeks = Math.min(8, Math.floor(long / 7)) * 7, start = addDays(p.from, -weeks), can = weeks >= 7 && start >= first;
  const count = (a: string, b: string) => app.filter((r) => a <= r.order.day && r.order.day <= b).length;
  const last = addDays(p.from, weeks - 1), during = can ? count(p.from, last) : 0, before = can ? count(start, addDays(p.from, -1)) : null, offered = can ? mine.filter((r) => r.order.day <= last).length : 0;
  // Orders jump about from week to week, by about twice what chance alone gives.
  const wide = 1.645 * Math.sqrt(2 * (during + (before ?? 0))), part = (n: number) => Math.min(1, Math.max(0, n / offered)), looksNew = before === null || !offered ? null : { low: part(during - before - wide), high: part(during - before + wide) };
  const mustBeNew = profit === null || profit <= 0 ? null : loses <= 0 ? 0 : loses / (loses + profit);
  return {
    orders: mine.length, discount: total(mine, (r) => r.order.fees.discount), profit, known: known.length, loses,
    mustBeNew, looksNew, pays: !known.length ? "too soon" : mustBeNew === null ? "no" : mustBeNew === 0 ? "yes" : !looksNew ? "too soon" : looksNew.low > mustBeNew ? "yes" : looksNew.high < mustBeNew ? "no" : "too soon",
    perDay: mine.length / long, before: before === null ? null : before / weeks,
  };
}

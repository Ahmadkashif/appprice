/** Sums for one dish on one app: what is left, and the price that leaves what the owner wants. */
export type Goal = { kind: "same" } | { kind: "share"; pct: number } | { kind: "least"; cents: number };
export type Ending = "99" | "95" | "49" | "25" | "0";
export const ENDINGS: Record<Ending, { label: string; at: number[] }> = {
  "99": { label: "$12.99", at: [99] }, "95": { label: "$12.95", at: [95] }, "49": { label: "$12.49 or $12.99", at: [49, 99] },
  "25": { label: "Quarters, $12.25", at: [0, 25, 50, 75] }, "0": { label: "Any cent", at: [] },
};
export type Dish = { /** The app's price now. */ now: number; /** The in-store price. */ store: number | null; food: number; pack: number; /** This dish's part of a bag. */ bag: number };
/** `fees` and `offers` are parts of a dollar of sales. `flat` is what the app charges for each order whatever its size, for this dish's part. */
export type Rates = { fees: number; offers: number; flat?: number };

const own = (d: Dish) => d.food + d.pack + d.bag;
/** What is left of one sale at a price. */
export const left = (price: number, d: Dish, r: Rates) => Math.round(price * (1 - r.fees - r.offers)) - (r.flat ?? 0) - own(d);
/** What one sale leaves at the counter, with the same food and no bag. */
export const atCounter = (d: Dish) => (d.store === null ? null : d.store - d.food);

export type Grade = "loses" | "thin" | "fine";
/** Thin: it leaves less than half of what a sale at the counter leaves. Without an in-store price, less than a fifth of the app price. */
export const grade = (leaves: number, price: number, counter: number | null): Grade => (leaves < 0 ? "loses" : leaves < (counter !== null && counter > 0 ? counter / 2 : price / 5) ? "thin" : "fine");

/** The first price at or above `p` with an ending the owner likes. */
export function roundUp(p: number, ending: Ending): number {
  const at = ENDINGS[ending].at, c = Math.ceil(p - 1e-9);
  if (!at.length) return c;
  const base = Math.floor(c / 100) * 100;
  for (const add of [0, 100]) for (const e of at) if (base + add + e >= c) return base + add + e;
  return c;
}
function roundDown(p: number, ending: Ending): number {
  const at = ENDINGS[ending].at, base = Math.floor(p / 100) * 100;
  if (!at.length) return Math.floor(p);
  for (const add of [0, -100]) for (const e of [...at].reverse()) if (base + add + e <= p) return base + add + e;
  return Math.floor(p);
}

export type Suggestion = {
  price: number; /** What is left of one sale now, and at the new price. */ leftNow: number; leftThen: number; aim: number | null;
  state: "fine" | "raise" | "limit" | "never" | "no store price";
  /** The price the goal needs, before the owner's limit. Null when no price can reach it. */ needed: number | null;
  /** Part of the sales that can be lost before the new price earns less than the old. 1 when the old price earned nothing. */ canLose: number | null;
};

/** Never lowers a price, and never goes above the owner's limit over the in-store price. */
export function suggest(d: Dish, r: Rates, goal: Goal, limitPct: number, ending: Ending): Suggestion {
  const leftNow = left(d.now, d, r), keep = 1 - r.fees - r.offers, fine = (state: Suggestion["state"], aim: number | null, needed: number | null): Suggestion => ({ price: d.now, leftNow, leftThen: leftNow, aim, state, needed, canLose: null });
  if (d.store === null) return fine("no store price", null, null);
  const cost = own(d) + (r.flat ?? 0), part = goal.kind === "share" ? goal.pct / 100 : 0, aimFor = (p: number) => (goal.kind === "same" ? d.store! - d.food : goal.kind === "least" ? goal.cents : Math.ceil(p * part - 1e-9));
  if (keep - part <= 0.02) return fine("never", null, null);
  const enough = (p: number) => left(p, d, r) >= aimFor(p);
  if (enough(d.now)) return fine("fine", aimFor(d.now), d.now);
  let needed = roundUp((cost + (goal.kind === "share" ? 0 : aimFor(0))) / (keep - part), ending);
  // Rounding to cents can leave the goal one cent short.
  while (!enough(needed)) needed = roundUp(needed + 1, ending);
  const top = Math.floor((d.store * (100 + limitPct)) / 100), price = needed <= top ? needed : Math.max(d.now, roundDown(top, ending)), then = left(price, d, r);
  if (price <= d.now) return fine("limit", aimFor(needed), needed);
  return { price, leftNow, leftThen: then, aim: aimFor(needed), state: price === needed ? "raise" : "limit", needed, canLose: canLose(leftNow, then) };
}
/** The part of sales that can go before the higher price earns less in all. */
export const canLose = (now: number, then: number) => (then <= 0 ? 0 : now <= 0 ? 1 : Math.max(0, 1 - now / then));

/** Several dishes sold as one. The bag is counted once. */
export type Bundle = { dishes: { now: number; food: number; pack: number }[]; bag: number };
export function bundle(b: Bundle, r: Rates, ending: Ending, atLeast: number) {
  const sum = (f: (d: Bundle["dishes"][number]) => number) => b.dishes.reduce((n, d) => n + f(d), 0), apart = sum((d) => d.now), one: Dish = { now: apart, store: apart, food: sum((d) => d.food), pack: sum((d) => d.pack), bag: b.bag };
  const keep = 1 - r.fees - r.offers;
  if (keep <= 0.02) return null;
  let lowest = roundUp((own(one) + (r.flat ?? 0) + atLeast) / keep, ending);
  while (left(lowest, one, r) < atLeast) lowest = roundUp(lowest + 1, ending);
  return { apart, lowest, leftApart: left(apart, one, r), leftAt: (p: number) => left(p, one, r), works: lowest < apart };
}

import { split } from "./money.ts";
import { addFees, type App, type Charge, type Cost, type Dish, type Fees, FEES, type ItemTotals, type Line, noFees, type Order, type Promo, taken } from "./types.ts";

export type Books = { orders: Order[]; charges: Charge[]; totals: ItemTotals[]; dishes: Dish[]; promos: Promo[]; /** Bags, cutlery and napkins for one order. */ bag: number };
/** One dish in one order, with its part of everything that order cost. */
export type Part = { name: string; dish: string | null; qty: number; sales: number; fees: Fees; food: number | null; pack: number; bag: number; profit: number | null };
export type OrderResult = {
  order: Order; /** Sales less everything the app took. */ kept: number;
  food: number | null; pack: number; bag: number;
  /** Null while something about the food is not known. */ profit: number | null;
  why: "" | "no items" | "no cost"; parts: Part[];
};

const costOf = (c: Cost | undefined, qty: number) => (c && c.food !== null ? { food: c.food * qty, pack: c.pack * qty } : null);
const covers = (p: Promo, o: Order, dish: string | null) => p.app === o.app && p.from <= o.day && o.day <= p.to && dish !== null && p.dishes.includes(dish);

/**
 * Shares one order's money among its dishes. Percentages follow the price, so they are shared by price.
 * A discount goes to the dishes its offer is on, when the order holds one. The bag is shared by the number of items.
 */
export function parts(lines: Line[], sales: number, fees: Fees, bag: number, dishes: Map<string, Dish>, onOffer: (dish: string | null) => boolean = () => false): Part[] {
  const known = lines.every((l) => l.amount !== null), byPrice = lines.map((l) => (known ? l.amount! : l.qty)), byCount = lines.map((l) => l.qty);
  const sold = split(sales, byPrice), offered = lines.map((l, i) => (onOffer(l.dish) ? byPrice[i]! : 0)), bags = split(bag, byCount);
  const each = Object.fromEntries(FEES.map((k) => [k, split(fees[k], k === "discount" && offered.some((x) => x > 0) ? offered : byPrice)])) as Record<(typeof FEES)[number], number[]>;
  return lines.map((l, i) => {
    const f = noFees(), c = l.dish ? costOf(dishes.get(l.dish)?.cost, l.qty) : null;
    for (const k of FEES) f[k] = each[k][i]!;
    return { name: l.name, dish: l.dish, qty: l.qty, sales: sold[i]!, fees: f, food: c?.food ?? null, pack: c?.pack ?? 0, bag: bags[i]!, profit: c ? sold[i]! - taken(f) - c.food - c.pack - bags[i]! : null };
  });
}

export function orderResult(o: Order, b: Pick<Books, "bag" | "promos">, dishes: Map<string, Dish>): OrderResult {
  // An order that brought nothing and cost nothing was cancelled before it was made.
  const idle = !o.sales && !taken(o.fees) && !o.lines.length, bag = idle ? 0 : b.bag, kept = o.sales - taken(o.fees);
  const all = parts(o.lines, o.sales, o.fees, bag, dishes, (d) => b.promos.some((p) => covers(p, o, d)));
  const whole = all.length > 0 && all.every((p) => p.food !== null), food = whole ? all.reduce((n, p) => n + p.food!, 0) : null, pack = all.reduce((n, p) => n + p.pack, 0);
  return { order: o, kept, food, pack, bag, profit: food === null ? null : kept - food - pack - bag, why: whole ? "" : all.length ? "no cost" : "no items", parts: all };
}

export type DishResult = {
  key: string; dish: string | null; name: string; app: App; qty: number; sales: number; fees: Fees; food: number | null; pack: number; bag: number; profit: number | null;
  /** False when the app only gave totals, so that its fees are an average over all its orders. */ exact: boolean;
};
export type Sum = {
  orders: number; sales: number; fees: Fees; kept: number; /** Charges that belong to no order. */ charges: number;
  /** How much of the sales the costs below cover, and the profit on just that part. */
  known: { orders: number; sales: number; kept: number; /** The restaurant's own offers in these sales. */ offers: number; food: number; pack: number; bag: number; profit: number };
  losing: number; lost: number;
};
export type Results = { orders: OrderResult[]; dishes: DishResult[]; apps: Map<App, Sum>; all: Sum; /** Item totals left unused, and why. */ unused: { totals: ItemTotals; why: string }[] };

const empty = (): Sum => ({ orders: 0, sales: 0, fees: noFees(), kept: 0, charges: 0, known: { orders: 0, sales: 0, kept: 0, offers: 0, food: 0, pack: 0, bag: 0, profit: 0 }, losing: 0, lost: 0 });
function add(a: Sum, b: Sum): Sum {
  const known = { ...a.known }; for (const k of Object.keys(known) as (keyof Sum["known"])[]) known[k] += b.known[k];
  return { orders: a.orders + b.orders, sales: a.sales + b.sales, fees: addFees(a.fees, b.fees), kept: a.kept + b.kept, charges: a.charges + b.charges, known, losing: a.losing + b.losing, lost: a.lost + b.lost };
}

/** Everything about some days, from the orders up. The dishes add up to the orders, and the orders to the total. */
export function results(b: Books): Results {
  const dishes = new Map(b.dishes.map((d) => [d.id, d])), orders = b.orders.map((o) => orderResult(o, b, dishes)), apps = new Map<App, Sum>(), out = new Map<string, DishResult>(), unused: Results["unused"] = [];
  const sum = (app: App) => { let s = apps.get(app); if (!s) apps.set(app, (s = empty())); return s; };
  const put = (app: App, p: Part, exact: boolean) => {
    const key = `${app}|${p.dish ?? `?${p.name.trim().toLowerCase()}`}`, d = out.get(key);
    if (!d) { out.set(key, { key, dish: p.dish, name: p.dish ? dishes.get(p.dish)?.name ?? p.name : p.name, app, qty: p.qty, sales: p.sales, fees: p.fees, food: p.food, pack: p.pack, bag: p.bag, profit: p.profit, exact }); return; }
    d.qty += p.qty; d.sales += p.sales; d.fees = addFees(d.fees, p.fees); d.pack += p.pack; d.bag += p.bag; d.exact &&= exact;
    d.food = d.food === null || p.food === null ? null : d.food + p.food; d.profit = d.profit === null || p.profit === null ? null : d.profit + p.profit;
  };
  const know = (s: Sum, n: number, sales: number, kept: number, offers: number, food: number, pack: number, bag: number) => { const k = s.known; k.orders += n; k.sales += sales; k.kept += kept; k.offers += offers; k.food += food; k.pack += pack; k.bag += bag; k.profit += kept - food - pack - bag; };
  for (const r of orders) {
    const s = sum(r.order.app); s.orders++; s.sales += r.order.sales; s.fees = addFees(s.fees, r.order.fees); s.kept += r.kept;
    if (r.profit !== null) { know(s, 1, r.order.sales, r.kept, r.order.fees.discount, r.food!, r.pack, r.bag); if (r.profit < 0) { s.losing++; s.lost -= r.profit; } }
    for (const p of r.parts) put(r.order.app, p, true);
  }
  for (const c of b.charges) sum(c.app).charges += c.amount;
  // Totals by item stand in only for orders whose items we don't have. Two totals for the same day would count twice.
  const taken_ = new Set<string>();
  for (const t of [...b.totals].sort((x, y) => (x.from < y.from ? -1 : 1))) {
    const mine = orders.filter((r) => r.order.app === t.app && t.from <= r.order.day && r.order.day <= t.to), bare = mine.filter((r) => r.why === "no items");
    if (!mine.length) { unused.push({ totals: t, why: "There are no orders for these days yet." }); continue; }
    if (!bare.length) { unused.push({ totals: t, why: "The orders already have their own items." }); continue; }
    if (bare.length < mine.length) { unused.push({ totals: t, why: "Some of these orders have their own items, so the totals would count them twice." }); continue; }
    if (bare.some((r) => taken_.has(r.order.id))) { unused.push({ totals: t, why: "Another item report covers some of the same days." }); continue; }
    for (const r of bare) taken_.add(r.order.id);
    const sales = bare.reduce((n, r) => n + r.order.sales, 0), fees = bare.reduce((f, r) => addFees(f, r.order.fees), noFees()), bag = bare.reduce((n, r) => n + r.bag, 0), all = parts(t.lines, sales, fees, bag, dishes);
    for (const p of all) put(t.app, p, false);
    const good = all.filter((p) => p.profit !== null), total = (f: (p: Part) => number) => good.reduce((n, p) => n + f(p), 0);
    know(sum(t.app), good.length === all.length ? bare.length : 0, total((p) => p.sales), total((p) => p.sales - taken(p.fees)), total((p) => p.fees.discount), total((p) => p.food!), total((p) => p.pack), total((p) => p.bag));
  }
  const all = [...apps.values()].reduce(add, empty());
  return { orders, dishes: [...out.values()], apps, all, unused };
}

/** The part of each dollar of sales that an app keeps on these orders, and what the restaurant's own offers cost, as fractions. */
export function rates(s: Pick<Sum, "sales" | "fees">): { fees: number; offers: number } | null {
  if (s.sales <= 0) return null;
  const f = s.fees;
  return { fees: Math.max(0, (f.commission + f.processing + f.marketing + f.other) / s.sales), offers: Math.max(0, f.discount / s.sales) };
}

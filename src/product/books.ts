import { apps as known, appName as stock } from "../engine/apps.ts";
import { type Answer, didItWork, type Sale, verdict, type Verdict } from "../engine/change.ts";
import { type Check as Payouts, checkOf, sayCheck, sure } from "../engine/check.ts";
import { addDays, daysBetween, monthEnd, monthOf } from "../engine/dates.ts";
import { type Event, mergeOrders, nearest, offBy, payoutWay, plainName } from "../engine/read/columns.ts";
import { bundle, canLose, ENDINGS, type Ending, type Goal, left, suggest } from "../engine/price.ts";
import { rates, results, type Results } from "../engine/profit.ts";
import { type PromoResult, promoResult } from "../engine/promo.ts";
import { type Ingredient, recipeCost } from "../engine/recipe.ts";
import type { App, Charge, Dish, Fees, ItemTotals, Line, Order, Promo } from "../engine/types.ts";
import { db } from "../server/db.ts";
import { type BundleRow, type DishRow, dishRows, ingredients, type OfferRow, type Recipe, type ReportRow, type Shop, shopOf, type Where } from "./records.ts";

type Read = Pick<Where, "id" | "data">;
/** Stands for things that cost nothing, such as cutlery. */
export const NONE = "none";
export type View = { row: DishRow; id: string; name: string; category: string; store: number | null; food: number | null; pack: number; prices: Record<App, number>; recipe: Recipe | null };
/** A name an app uses that we can't match to a dish yet. */
export type Unknown = { name: string; qty: number; amount: number; apps: App[]; near: string[] };
export type FullOrder = Order & { key: string; tax: number; tip: number; off: number | null };
export type Book = {
  shop: Shop; dishes: View[]; stock: Ingredient[]; orders: FullOrder[]; charges: Charge[]; totals: ItemTotals[]; offers: OfferRow[]; reports: ReportRow[];
  names: { id: string; name: string; dish: string | null }[]; unknown: Unknown[]; first: string; last: string; months: string[];
  /** The usual delivery price in the latest orders. */ seen: Map<string, number>; engine: Dish[]; promos: Promo[];
};

export const foodOf = (d: Pick<DishRow, "food" | "recipe">, stock: Map<string, Ingredient>) => { if (!d.recipe) return d.food; const r = JSON.parse(d.recipe) as Recipe; return recipeCost(r.uses, stock, r.portions, r.waste); };
export const orderKey = (o: Pick<Order, "app" | "ref" | "day">) => [o.app, o.day, o.ref].map(encodeURIComponent).join("~");

/** Everything one workspace has, worked out again from its own rows each time. */
export function book(ws: Read): Book {
  const all = <T>(sql: string) => db().prepare(sql).all(ws.id) as T[], shop = shopOf(ws), stock = ingredients(ws), byId = new Map(stock.map((i) => [i.id, i]));
  const dishes: View[] = dishRows(ws).map((row) => ({ row, id: row.id, name: row.name, category: row.category, store: row.store, food: foodOf(row, byId), pack: row.pack, prices: JSON.parse(row.prices), recipe: row.recipe ? JSON.parse(row.recipe) : null }));
  const names = all<{ id: string; name: string; plain: string; dish_id: string | null }>("select id, name, plain, dish_id from item_name where workspace_id = ? order by name"), to = new Map<string, string>([...dishes.map((d) => [plainName(d.name), d.id] as const), ...names.map((n) => [n.plain, n.dish_id ?? NONE] as const)]);
  const lost = new Map<string, Unknown>(), line = (app: App, l: { name: string; qty: number; amount: number | null }): Line => {
    const p = plainName(l.name), dish = to.get(p) ?? null;
    if (!dish) { const u = lost.get(p) ?? { name: l.name, qty: 0, amount: 0, apps: [], near: [] }; u.qty += l.qty; u.amount += l.amount ?? 0; if (!u.apps.includes(app)) u.apps.push(app); lost.set(p, u); }
    return { name: l.name, dish, qty: l.qty, amount: l.amount };
  };

  // Each app's orders, from all its reports together.
  const reports = ws.data.list<ReportRow>("report", { desc: true, limit: 5000 }), when = new Map(reports.map((r) => [r.id, `${r.created_at}|${r.id}`])), group = <T extends { app: string }>(rows: T[]) => { const m = new Map<string, T[]>(); for (const r of rows) { const l = m.get(r.app); if (l) l.push(r); else m.set(r.app, [r]); } return m; };
  type E = Omit<Event, "fees"> & Fees & { report_id: string; app: string };
  const orders: FullOrder[] = [], events = group(all<E>("select * from order_event where workspace_id = ?")), lines = group(all<{ report_id: string; app: string; ref: string; day: string | null; name: string; qty: number; amount: number | null }>("select report_id, app, ref, day, name, qty, amount from order_line where workspace_id = ? order by rowid"));
  for (const [app, rows] of events) {
    const batches = new Map<string, { at: string; events: Event[] }>();
    for (const { report_id, app: _, commission, processing, marketing, discount, refund, other, ...e } of rows) { const b = batches.get(report_id) ?? { at: when.get(report_id)!, events: [] }; b.events.push({ ...e, fees: { commission, processing, marketing, discount, refund, other } }); batches.set(report_id, b); }
    const mine = mergeOrders([...batches.values()]), way = payoutWay(mine), byRef = new Map<string, FullOrder[]>();
    for (const o of mine) { const full: FullOrder = { ...o, id: "", key: "", app, lines: [], off: offBy(o, way) }; full.key = full.id = orderKey(full); orders.push(full); const k = o.ref.toLowerCase(); byRef.set(k, [...(byRef.get(k) ?? []), full]); }
    // When two item reports hold the same order, the one added last is used.
    const items = new Map<FullOrder, { at: string; lines: { name: string; qty: number; amount: number | null }[] }>();
    for (const l of lines.get(app) ?? []) {
      const these = byRef.get(l.ref.toLowerCase()); if (!these) continue;
      const o = these.length === 1 || !l.day ? these[0]! : these.reduce((a, b) => (Math.abs(daysBetween(b.day, l.day!)) < Math.abs(daysBetween(a.day, l.day!)) ? b : a)), at = when.get(l.report_id)!, had = items.get(o);
      if (!had || had.at < at) items.set(o, { at, lines: [l] }); else if (had.at === at) had.lines.push(l);
    }
    for (const [o, i] of items) o.lines = i.lines.map((l) => line(app, l));
  }
  orders.sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : a.key < b.key ? -1 : 1));

  // A charge that is in two reports for the same days counts once.
  const charges: Charge[] = [], groups = new Map<string, Map<string, Charge[]>>();
  for (const c of all<Charge & { report_id: string }>("select id, report_id, app, day, what, amount from charge where workspace_id = ? order by day desc, id")) { const k = `${c.app}|${c.day}|${c.what}|${c.amount}`, m = groups.get(k) ?? new Map<string, Charge[]>(); m.set(c.report_id, [...(m.get(c.report_id) ?? []), { id: c.id, app: c.app, day: c.day, what: c.what, amount: c.amount }]); groups.set(k, m); }
  for (const m of groups.values()) charges.push(...[...m.values()].reduce((a, b) => (b.length > a.length ? b : a)));

  const sums = new Map<string, Line[]>();
  for (const t of all<{ report_id: string; name: string; qty: number; amount: number }>("select report_id, name, qty, amount from item_total where workspace_id = ? order by rowid")) sums.set(t.report_id, [...(sums.get(t.report_id) ?? []), line(reports.find((r) => r.id === t.report_id)!.app, t)]);
  const totals = reports.filter((r) => r.kind === "totals").map((r): ItemTotals => ({ id: r.id, app: r.app, from: r.from_day, to: r.to_day, lines: sums.get(r.id) ?? [] }));

  const seen = new Map<string, number>(), tally = new Map<string, Map<number, number>>();
  for (const o of orders) if (o.kind === "delivery") for (const l of o.lines) if (l.dish && l.dish !== NONE && l.amount) { const k = `${o.app}|${l.dish}`, m = tally.get(k) ?? new Map<number, number>(); tally.set(k, m); if ([...m.values()].reduce((a, b) => a + b, 0) < 15) { const p = Math.round(l.amount / l.qty); m.set(p, (m.get(p) ?? 0) + 1); } }
  for (const [k, m] of tally) seen.set(k, [...m].reduce((a, b) => (b[1] > a[1] ? b : a))[0]);

  const offers = ws.data.list<OfferRow>("offer", { order: "from_day", desc: true }), dates = [...orders.map((o) => o.day), ...charges.map((c) => c.day)].sort(), months = [...new Set(dates.map(monthOf))].reverse();
  const unknown = [...lost.values()].sort((a, b) => b.qty - a.qty).map((u) => ({ ...u, near: nearest(u.name, dishes) }));
  return {
    shop, dishes, stock, orders, charges, totals, offers, reports, names: names.map((n) => ({ id: n.id, name: n.name, dish: n.dish_id })), unknown, first: dates[0] ?? "", last: dates.at(-1) ?? "", months, seen,
    engine: [...dishes.map((d): Dish => ({ id: d.id, name: d.name, aliases: [], category: d.category, store: d.store, cost: { food: d.food, pack: d.pack } })), { id: NONE, name: "Costs nothing", aliases: [], category: "", store: null, cost: { food: 0, pack: 0 } }],
    promos: offers.map((o) => ({ id: o.id, name: o.name, kind: o.kind, app: o.app, from: o.from_day, to: o.to_day, dishes: JSON.parse(o.dishes) as string[] })),
  };
}
export const appName = (b: Pick<Book, "shop">, id: App) => b.shop.apps.find((a) => a.id === id)?.name ?? stock(id);
export const appIds = (b: Book) => [...new Set([...b.shop.apps.map((a) => a.id), ...b.reports.map((r) => r.app)])];

/** The results for some days. */
export function over(b: Book, from: string, to: string, only: (o: FullOrder) => boolean = () => true): Results {
  const within = (d: string) => from <= d && d <= to;
  return results({ orders: b.orders.filter((o) => within(o.day) && only(o)), charges: b.charges.filter((c) => within(c.day)), totals: b.totals.filter((t) => t.from <= to && t.to >= from && within(t.from) && within(t.to)), dishes: b.engine, promos: b.promos, bag: b.shop.bag });
}
export const inMonth = (b: Book, m: string) => over(b, `${m}-01`, monthEnd(`${m}-01`));
/** The month to show: the one asked for, or the last with orders. */
export const pickMonth = (b: Book, asked?: string) => (asked && b.months.includes(asked) ? asked : b.months[0] ?? "");

/** What an app takes from a delivery order, from the restaurant's own last eight weeks, or from its plan when there are too few. */
export type Rate = { fees: number; offers: number; from: "orders" | "plan"; orders: number; bag: number; /** These orders against the app's own payouts. */ check: Payouts };
const rated = new WeakMap<Book, Map<App, Rate>>();
export function rateOf(b: Book, app: App): Rate {
  const mine = rated.get(b) ?? new Map<App, Rate>(), had = mine.get(app) ?? workRate(b, app);
  mine.set(app, had); rated.set(b, mine);
  return had;
}
function workRate(b: Book, app: App): Rate {
  const mine = b.orders.filter((o) => o.app === app && o.kind === "delivery"), last = mine[0]?.day ?? "", r = last ? over(b, addDays(last, -55), last, (o) => o.app === app && o.kind === "delivery") : null;
  // A refund is a slip in one order and is not a rate, so it is left out of the price.
  const got = r && rates(r.all), items = r ? r.orders.flatMap((o) => o.order.lines).filter((l) => l.dish !== NONE).reduce((n, l) => n + l.qty, 0) : 0, withItems = r ? r.orders.filter((o) => o.order.lines.length).length : 0, bag = items ? Math.round((b.shop.bag * withItems) / items) : b.shop.bag, set = b.shop.apps.find((a) => a.id === app);
  const check = checkOf((r?.orders ?? []).map((o) => o.order as FullOrder));
  return got && r!.all.orders >= 20 ? { ...got, from: "orders", orders: r!.all.orders, bag, check } : { fees: (set?.delivery ?? 0) / 100, offers: 0, from: "plan", orders: r?.all.orders ?? 0, bag, check };
}
export const priceOf = (b: Book, d: Pick<View, "id" | "prices">, app: App): number | null => d.prices[app] ?? b.seen.get(`${app}|${d.id}`) ?? null;

export type Now = { app: App; price: number; rate: Rate; left: number | null };
/** What one of a dish leaves today at each app's delivery price. */
export const nowAt = (b: Book, d: View): Now[] => b.shop.apps.flatMap((a) => { const price = priceOf(b, d, a.id), rate = rateOf(b, a.id); return price === null ? [] : [{ app: a.id, price, rate, left: d.food === null ? null : left(price, { now: price, store: d.store, food: d.food, pack: d.pack, bag: rate.bag }, { fees: rate.fees, offers: 0 }) }]; });

export function offerResults(b: Book): { offer: OfferRow; dishes: string[]; result: PromoResult }[] {
  const all = over(b, "0000-01-01", "9999-12-31").orders, map = new Map(b.engine.map((d) => [d.id, d]));
  return b.offers.map((o, i) => ({ offer: o, dishes: b.promos[i]!.dishes, result: promoResult(b.promos[i]!, all, b.last, map) }));
}

// Price lists

export type Plan = { app: App; goal: Goal; limit: number; ending: Ending; offers: boolean };
export type ListRow = { id: string; name: string; app: App; goal: string; limit_pct: number; ending: Ending; rates: string; state: "draft" | "approved"; approved_by: string; approved_at: string | null; live_on: string | null; finished_at: string | null; created_at: string };
/** The ticked prices of a list as somebody approved them, before it was opened again. */
export type ApprovedRow = { id: string; list_id: string; approved_by: string; approved_at: string; opened_by: string; lines: string; created_at: string };
export type LineRow = { id: string; list_id: string; dish_id: string | null; name: string; position: number; now: number; store: number | null; food: number; pack: number; bag: number; sold: number; suggested: number; state: string; needed: number | null; chosen: number; ticked: number };
export type Kept = { fees: number; offers: number; from: Rate["from"]; orders: number; /** Not there on lists made before we kept it. */ check?: Payouts };
/** The suggestions for each dish, and the dishes left out with the reason. */
export function planPrices(b: Book, p: Plan) {
  const r = rateOf(b, p.app), use: Kept = { fees: r.fees, offers: p.offers ? r.offers : 0, from: r.from, orders: r.orders, check: r.check }, out: { name: string; id: string; why: string }[] = [], since = b.last ? addDays(b.last, -27) : "", sold = new Map<string, number>();
  for (const o of b.orders) if (o.app === p.app && o.kind === "delivery" && o.day >= since) for (const l of o.lines) if (l.dish) sold.set(l.dish, (sold.get(l.dish) ?? 0) + l.qty);
  const lines = b.dishes.flatMap((d) => {
    const now = priceOf(b, d, p.app), why = now === null ? `It has no ${appName(b, p.app)} price.` : d.food === null ? "Its food cost is not known." : d.store === null ? "It has no in-store price." : "";
    if (why) { out.push({ name: d.name, id: d.id, why }); return []; }
    const s = suggest({ now: now!, store: d.store, food: d.food!, pack: d.pack, bag: r.bag }, use, p.goal, p.limit, p.ending);
    return [{ dish_id: d.id, name: d.name, now: now!, store: d.store, food: d.food!, pack: d.pack, bag: r.bag, sold: sold.get(d.id) ?? 0, suggested: s.price, state: s.state, needed: s.needed, chosen: s.price, ticked: s.price > now! && sure(r.check) }];
  }).sort((x, y) => Number(y.ticked) - Number(x.ticked) || y.sold - x.sold || (x.name < y.name ? -1 : 1));
  return { rates: use, lines, out };
}
/** What the payouts don't confirm about some orders, app by app. Empty when they confirm everything. */
export function doubts(b: Pick<Book, "shop">, orders: FullOrder[]): { app: App; say: string; check: Payouts }[] {
  return [...new Set(orders.map((o) => o.app))].map((app) => ({ app, check: checkOf(orders.filter((o) => o.app === app)) })).filter((d) => !sure(d.check)).map((d) => ({ ...d, say: sayCheck(d.check, appName(b, d.app)) }));
}
/** The same for the rates that today's prices are worked out with. */
export const rateDoubts = (b: Book, ids: App[] = b.shop.apps.map((a) => a.id)) => ids.map((app) => ({ app, check: rateOf(b, app).check })).filter((d) => !sure(d.check)).map((d) => ({ ...d, say: sayCheck(d.check, appName(b, d.app)) }));
export const listCheck = (b: Book, l: Pick<ListRow, "rates" | "app">) => (JSON.parse(l.rates) as Kept).check ?? rateOf(b, l.app).check;
export const goalWords = (g: Goal, usd: (c: number) => string) => (g.kind === "same" ? "Leave as much as a sale at the counter" : g.kind === "share" ? `Leave ${g.pct}% of the price` : `Leave at least ${usd(g.cents)} a dish`);
export const lineSum = (l: LineRow, r: Kept) => { const d = { now: l.now, store: l.store, food: l.food, pack: l.pack, bag: l.bag }, a = left(l.now, d, r), z = left(l.chosen, d, r); return { leftNow: a, leftThen: z, canLose: l.chosen > l.now ? canLose(a, z) : null }; };
export { ENDINGS };

export type Check = { line: LineRow; answer: Answer | null; canLose: number; verdict: Verdict };
/** How the ticked dishes sold since the new prices went in, against the dishes whose price stayed put. */
export function checkList(b: Book, l: ListRow, lines: LineRow[]): { rows: Check[]; ready: string; hasItems: boolean } {
  const kept = JSON.parse(l.rates) as Kept, sales: Sale[] = b.orders.flatMap((o) => (o.app === l.app && o.kind === "delivery" ? o.lines.flatMap((x) => (x.dish && x.dish !== NONE ? [{ day: o.day, dish: x.dish, qty: x.qty, price: x.amount ? Math.round(x.amount / x.qty) : 0 }] : [])) : []));
  const changed = new Set(lines.filter((x) => x.ticked && x.chosen !== x.now).map((x) => x.dish_id)), others = new Set(sales.map((s) => s.dish).filter((d) => !changed.has(d))), days = sales.map((s) => s.day).sort(), first = days[0] ?? "", last = days.at(-1) ?? "";
  const rows = !l.live_on || !first ? [] : lines.filter((x) => x.dish_id && changed.has(x.dish_id)).map((line): Check => {
    const answer = didItWork(sales, { dish: line.dish_id!, day: l.live_on!, from: line.now, to: line.chosen }, others, first, last), lose = lineSum(line, kept).canLose ?? 0;
    return { line, answer, canLose: lose, verdict: verdict(answer, lose) };
  });
  return { rows, ready: l.live_on ? addDays(l.live_on, 14) : "", hasItems: sales.length > 0 };
}

/** What a combo leaves, against the same dishes sold one by one. Null when a cost or price is missing. */
export function comboSum(b: Book, x: Pick<BundleRow, "app" | "price"> & { dishes: string[] }) {
  const list = x.dishes.map((id) => b.dishes.find((d) => d.id === id)), r = rateOf(b, x.app), prices = list.map((d) => (d ? priceOf(b, d, x.app) : null));
  if (list.some((d) => !d || d.food === null) || prices.some((p) => p === null)) return null;
  const apart = list.map((d, i) => left(prices[i]!, { now: prices[i]!, store: null, food: d!.food!, pack: d!.pack, bag: 0 }, { fees: r.fees, offers: 0 })), alone = Math.max(...apart) - b.shop.bag;
  const s = bundle({ dishes: list.map((d, i) => ({ now: prices[i]!, food: d!.food!, pack: d!.pack })), bag: b.shop.bag }, { fees: r.fees, offers: 0 }, "0", Math.max(0, alone));
  return s && { apart: s.apart, leftApart: s.leftApart, left: s.leftAt(x.price), alone, lowest: s.lowest, works: s.lowest < s.apart };
}
/** Dishes that are often in one order together. */
export function pairs(b: Book, most = 5): { a: string; b: string; n: number; app: App }[] {
  const n = new Map<string, { a: string; b: string; n: number; app: App }>();
  for (const o of b.orders) { const d = [...new Set(o.lines.map((l) => l.dish).filter((x): x is string => !!x && x !== NONE))].sort(); for (let i = 0; i < d.length; i++) for (let j = i + 1; j < d.length; j++) { const k = `${o.app}|${d[i]}|${d[j]}`, x = n.get(k); if (x) x.n++; else n.set(k, { a: d[i]!, b: d[j]!, n: 1, app: o.app }); } }
  return [...n.values()].filter((x) => x.n >= 3).sort((x, y) => y.n - x.n).slice(0, most);
}
export { known as stockApps };

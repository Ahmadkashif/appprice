import { addDays, days, monthEnd, weekday } from "../engine/dates.ts";
import { guess } from "../engine/read/columns.ts";
import { csvRows } from "../engine/read/sheet.ts";
import type { Unit } from "../engine/recipe.ts";
import { record as write } from "../server/audit.ts";
import type { Scoped } from "../server/scoped.ts";
import { book, type LineRow } from "./books.ts";
import { changeList, makeList } from "./lists.ts";
import { addDish, addReport, BundleShape, DishShape, IngredientShape, type IngredientRow, OfferShape, saveBundle, saveOffer, saveShop, setNames, ShopShape, type Where } from "./records.ts";
import { monthName } from "./words.ts";
import { today } from "../server/zone.ts";

/** The same made-up numbers every time. */
function dice(seed: number) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
type Item = { name: string; category: string; store: number; food?: number; pack: number; dd: number; ue: number; often: number; aka?: string; portions?: number; waste?: number; recipe?: [string, number, Unit][] };
const STOCK: [string, number, number, Unit][] = [["Sub roll, 12 inch", 1260, 18, "each"], ["Sub roll, 8 inch", 1140, 24, "each"], ["Salami", 4350, 8, "lb"], ["Capicola", 5190, 8, "lb"], ["Provolone", 3480, 9, "lb"], ["Shaved ribeye", 8900, 10, "lb"], ["Iceberg lettuce", 189, 1.4, "lb"], ["Tomatoes", 2875, 25, "lb"], ["White onions", 1650, 25, "lb"], ["House dressing", 1120, 1, "gal"], ["Pickle chips", 1390, 1, "gal"]];
const MENU: Item[] = [
  { name: "Italian sub", category: "Subs", store: 1295, pack: 28, dd: 1395, ue: 1495, often: 20, aka: "Italian Sub (12 in)", recipe: [["Sub roll, 12 inch", 1, "each"], ["Salami", 3, "oz"], ["Capicola", 2.5, "oz"], ["Provolone", 2, "oz"], ["Iceberg lettuce", 1.5, "oz"], ["Tomatoes", 2.5, "oz"], ["House dressing", 1, "fl oz"]], waste: 4 },
  { name: "Cheesesteak", category: "Subs", store: 1395, pack: 32, dd: 1495, ue: 1595, often: 17, recipe: [["Sub roll, 12 inch", 1, "each"], ["Shaved ribeye", 7, "oz"], ["Provolone", 2, "oz"], ["White onions", 2, "oz"]], waste: 5 },
  { name: "Turkey club sub", category: "Subs", store: 1275, food: 438, pack: 28, dd: 1375, ue: 1475, often: 12 },
  { name: "Meatball sub", category: "Subs", store: 1195, food: 352, pack: 34, dd: 1295, ue: 1395, often: 11 },
  { name: "Veggie sub", category: "Subs", store: 1050, food: 246, pack: 28, dd: 1150, ue: 1250, often: 7 },
  { name: "Tuna melt", category: "Subs", store: 1150, food: 381, pack: 30, dd: 1250, ue: 1350, often: 6 },
  { name: "Kids turkey sub", category: "Subs", store: 625, food: 288, pack: 28, dd: 675, ue: 725, often: 6 },
  { name: "Chicken wings, 8", category: "Sides", store: 1195, food: 815, pack: 36, dd: 1195, ue: 1195, often: 12, aka: "8pc Chicken Wings" },
  { name: "Mozzarella sticks", category: "Sides", store: 795, food: 262, pack: 24, dd: 850, ue: 895, often: 9 },
  { name: "Seasoned fries", category: "Sides", store: 425, food: 96, pack: 22, dd: 475, ue: 495, often: 22 },
  { name: "Kettle chips", category: "Sides", store: 225, food: 92, pack: 0, dd: 245, ue: 260, often: 13 },
  { name: "Side Caesar", category: "Sides", store: 595, food: 184, pack: 30, dd: 645, ue: 675, often: 6 },
  { name: "Tomato soup, pint", category: "Soups", store: 650, food: 171, pack: 38, dd: 695, ue: 725, often: 5 },
  { name: "Chocolate chip cookie", category: "Sweets", store: 275, food: 71, pack: 6, dd: 295, ue: 310, often: 12 },
  { name: "Fountain drink", category: "Drinks", store: 275, food: 38, pack: 24, dd: 295, ue: 310, often: 14 },
  { name: "Bottled water", category: "Drinks", store: 200, food: 31, pack: 0, dd: 225, ue: 235, often: 8 },
];
const m = (c: number) => (c / 100).toFixed(2), q = (s: string) => (/[",]/.test(s) ? `"${s}"` : s);

/** Fills a sample workspace through the same steps a restaurant takes. Every name and amount here is made up. */
export async function seedSample({ id, data }: { id: string; data: Scoped }) {
  const ws: Where = { id, data, userId: null, userName: "Sam Sample" }, end = monthEnd(addDays(`${today(ws).slice(0, 8)}01`, -1)), months: string[] = [];
  for (let d = end, i = 0; i < 4; i++) { months.unshift(d); d = addDays(`${d.slice(0, 8)}01`, -1); }
  const start = `${months[0]!.slice(0, 8)}01`, live = addDays(end, -55), rand = dice(28);
  saveShop(ws, ShopShape.parse({ bag: 54, nyc: false, apps: [{ id: "doordash", name: "DoorDash", plan: "Plus", delivery: 25, pickup: 6 }, { id: "ubereats", name: "Uber Eats", plan: "Premium", delivery: 30, pickup: 7 }] }));
  const stock = new Map(STOCK.map(([name, pack, size, unit]) => [name, data.insert<IngredientRow>("ingredient", IngredientShape.parse({ name, pack, size, unit })).id]));
  const ids = new Map(MENU.map((x) => [x.name, addDish(ws, DishShape.parse({ name: x.name, category: x.category, store: x.store, food: x.food ?? null, pack: x.pack, prices: { doordash: x.dd, ubereats: x.ue }, recipe: x.recipe ? { portions: x.portions ?? 1, waste: x.waste ?? 0, uses: x.recipe.map(([n, qty, unit]) => ({ ingredient: stock.get(n)!, qty, unit })) } : null })).id]));

  // The prices the restaurant changed eight weeks before the last day.
  const first = book(ws), made = makeList(ws, first, { name: "First fix, DoorDash", app: "doordash", goal: { kind: "share", pct: 40 }, limit: 25, ending: "49", offers: false }), lines = data.list<LineRow>("price_line", { where: { list_id: made.id }, order: "position" });
  const keep = new Set(["Chicken wings, 8", "Italian sub", "Cheesesteak", "Kids turkey sub", "Turkey club sub"]);
  changeList(ws, made.id, { do: "lines", lines: lines.map((l) => ({ id: l.id, chosen: l.chosen, ticked: keep.has(l.name) && l.chosen !== l.now })) }, today(ws));
  changeList(ws, made.id, { do: "approve" }, today(ws)); changeList(ws, made.id, { do: "live", day: live }, today(ws)); data.update("price_list", made.id, { approved_at: `${addDays(live, -1)}T15:00:00.000Z` });
  const now = new Map(lines.filter((l) => keep.has(l.name)).map((l) => [l.name, l.chosen]));

  const total = MENU.reduce((n, x) => n + x.often, 0), pick = (list = MENU) => { let r = rand() * (list === MENU ? total : list.reduce((n, x) => n + x.often, 0)); for (const x of list) if ((r -= x.often) < 0) return x; return list[0]!; };
  const subs = MENU.filter((x) => x.category === "Subs"), extra = MENU.filter((x) => x.category !== "Subs"), WEEK = [1.1, 0.75, 0.8, 0.9, 1, 1.35, 1.3];
  const offerFrom = addDays(end, -27), wingsFrom = addDays(end, -48), wingsTo = addDays(end, -20);
  type Row = { ref: string; day: string; pickup: boolean; items: { x: Item; qty: number; amount: number }[]; sales: number; off: number; refund: number };
  const make = (app: "dd" | "ue", perDay: number) => {
    const out: Row[] = [];
    for (let day = start; day <= end; day = addDays(day, 1)) {
      const boost = app === "dd" && day >= offerFrom ? 1.12 : app === "ue" && day >= wingsFrom && day <= wingsTo ? 1.2 : 1, n = Math.round(perDay * WEEK[weekday(day)]! * boost * (0.75 + rand() * 0.5) + days(start, day) / 120);
      for (let i = 0; i < n; i++) {
        const got = new Map<Item, number>(), add = (x: Item) => got.set(x, (got.get(x) ?? 0) + 1);
        add(rand() < 0.86 ? pick(subs) : pick()); if (rand() < 0.62) add(pick(extra)); if (rand() < 0.34) add(pick()); if (rand() < 0.18) add(pick(subs));
        const items = [...got].map(([x, qty]) => ({ x, qty, amount: qty * (app === "ue" ? x.ue : day >= live ? now.get(x.name) ?? x.dd : x.dd) })), sales = items.reduce((s, l) => s + l.amount, 0);
        const wings = items.find((l) => l.x.name === "Chicken wings, 8"), off = app === "dd" ? (day >= offerFrom && sales >= 2000 && rand() < 0.6 ? 500 : 0) : wings && day >= wingsFrom && day <= wingsTo ? Math.round(wings.amount / wings.qty) : 0;
        out.push({ ref: app === "dd" ? `D${(100000 + out.length * 7 + 28).toString(36).toUpperCase()}` : `${(0x4a000 + out.length * 13).toString(16)}-sample-${out.length}`, day, pickup: rand() < 0.12, items, sales, off, refund: rand() < 0.02 ? items[0]!.amount : 0 });
      }
    }
    return out;
  };
  const send = async (app: string, kind: "orders" | "items", name: string, text: string) => addReport(ws, { name, bytes: new TextEncoder().encode(text) }, { app, kind, sheet: "", from: "", to: "", guess: guess(csvRows(text), kind) });
  const dd = make("dd", 7.5), ue = make("ue", 5);
  for (const e of months) {
    const from = `${e.slice(0, 8)}01`, label = monthName(e.slice(0, 7)).toLowerCase().replace(" ", "-"), within = (r: Row) => from <= r.day && r.day <= e, D = dd.filter(within), U = ue.filter(within);
    const ads: string[] = []; for (let d = from; d <= e; d = addDays(d, 1)) if (weekday(d) === 1) ads.push(`${d},Ad fee,,Sponsored listing,,0.00,0.00,0.00,0.00,-35.00,0.00,-35.00`);
    await send("doordash", "orders", `doordash-financials-${label}.csv`, ["Timestamp local date,Transaction type,DoorDash order ID,Description,Order type,Subtotal,Commission,Payment processing fee,Customer discounts (funded by you),Marketing fees,Error charges,Net total", ...D.map((r) => { const c = Math.round(r.sales * (r.pickup ? 0.06 : 0.25)), k = r.off ? 99 : 0; return [r.day, "Order", r.ref, "", r.pickup ? "Pickup" : "Delivery", m(r.sales), m(-c), "0.00", m(-r.off), m(-k), m(-r.refund), m(r.sales - c - r.off - k - r.refund)].join(","); }), ...ads].join("\n"));
    await send("doordash", "items", `doordash-product-mix-${label}.csv`, ["Order date,DoorDash order ID,Item name,Quantity,Total price", ...D.flatMap((r) => r.items.map((l) => [r.day, r.ref, q(l.x.aka ?? l.x.name), l.qty, m(l.amount)].join(",")))].join("\n"));
    await send("ubereats", "orders", `uber-eats-payments-${label}.csv`, ["Order UUID,Order date,Dining mode,Sales (excl. tax),Tax on sales,Promotions on items,Marketplace fee,Refunds (excl. tax),Total payout", ...U.map((r) => { const c = Math.round(r.sales * (r.pickup ? 0.07 : 0.3)), t = Math.round(r.sales * 0.08); return [r.ref, r.day, r.pickup ? "Pickup" : "Delivery", m(r.sales), m(t), m(-r.off), m(-c), m(-r.refund), m(r.sales + t - r.off - c - r.refund)].join(","); })].join("\n"));
    await send("ubereats", "items", `uber-eats-items-${label}.csv`, ["Order UUID,Order date,Item,Qty,Unit price", ...U.flatMap((r) => r.items.map((l) => [r.ref, r.day, q(l.x.name), l.qty, m(l.amount / l.qty)].join(",")))].join("\n"));
  }
  setNames(ws, MENU.filter((x) => x.aka).map((x) => ({ name: x.aka!, dish: ids.get(x.name)! })));
  saveOffer(ws, OfferShape.parse({ name: "$5 off orders of $20", kind: "off", app: "doordash", from_day: offerFrom, to_day: end, dishes: [] }));
  saveOffer(ws, OfferShape.parse({ name: "Free wings", kind: "free", app: "ubereats", from_day: wingsFrom, to_day: wingsTo, dishes: [ids.get("Chicken wings, 8")!] }));
  const of = (...n: string[]) => n.map((x) => ids.get(x)!);
  saveBundle(ws, BundleShape.parse({ name: "Kids lunch", app: "doordash", dishes: of("Kids turkey sub", "Kettle chips", "Fountain drink"), price: 1195 }));
  saveBundle(ws, BundleShape.parse({ name: "Italian and fries", app: "ubereats", dishes: of("Italian sub", "Seasoned fries", "Fountain drink"), price: 2095 }));
  makeList(ws, book(ws), { name: "Uber Eats, next", app: "ubereats", goal: { kind: "share", pct: 40 }, limit: 35, ending: "49", offers: false });
  for (const [action, subject] of [["restaurant.saved", "DoorDash, Uber Eats"], ["menu.added", `${MENU.length} new dishes`], ["prices.approved", "First fix, DoorDash"], ["prices.live", "First fix, DoorDash"]] as const) record(ws, action, subject);
}
const record = (ws: Where, action: string, subject: string) => write({ workspaceId: ws.id, userId: ws.userId, userName: ws.userName }, action, subject);

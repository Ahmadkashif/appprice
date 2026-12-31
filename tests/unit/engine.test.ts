import { describe, expect, test } from "vitest";
import { didItWork, findChanges, type Sale, verdict } from "@/engine/change";
import { addDays } from "@/engine/dates";
import { cents, split } from "@/engine/money";
import { atCounter, bundle, canLose, type Dish as PDish, type Ending, ENDINGS, left, roundUp, suggest, grade } from "@/engine/price";
import { type Books, results } from "@/engine/profit";
import { promoResult } from "@/engine/promo";
import { recipeCost, UNITS, useCost } from "@/engine/recipe";
import { type Dish, type Fees, noFees, type Order, taken } from "@/engine/types";

const dish = (id: string, food: number | null, pack = 0): Dish => ({ id, name: id, aliases: [], category: "", store: null, cost: { food, pack } });
const fees = (f: Partial<Fees>): Fees => ({ ...noFees(), ...f });
let n = 0;
const order = (sales: number, f: Partial<Fees>, lines: [string, number, number | null][], x: Partial<Order> = {}): Order => ({ id: `o${++n}`, ref: `R${n}`, app: "doordash", day: "2026-11-05", kind: "delivery", sales, fees: fees(f), paid: null, lines: lines.map(([d, qty, amount]) => ({ name: d, dish: d, qty, amount })), ...x });
const books = (b: Partial<Books>): Books => ({ orders: [], charges: [], totals: [], dishes: [], promos: [], bag: 0, ...b });

test("shares a whole amount so that the parts always add up", () => {
  expect(split(100, [1, 1, 1])).toEqual([34, 33, 33]);
  expect(split(-100, [1, 1, 1]).reduce((a, b) => a + b, 0)).toBe(-100);
  expect(split(5, [0, 0])).toEqual([3, 2]);
  expect(split(7, [])).toEqual([]);
  for (let i = 0; i < 500; i++) { const w = Array.from({ length: 1 + (i % 9) }, (_, k) => (i * 7919 + k * 104729) % 997), a = ((i * 15485863) % 20011) - 9000; expect(split(a, w).reduce((x, y) => x + y, 0)).toBe(a); }
});

describe("one order", () => {
  const wings = dish("wings", 480, 45), fries = dish("fries", 90, 20);
  test("counts every cent, worked by hand", () => {
    // $20.00 of food, 25% commission, 60c card, $3.00 offer, 40c bag: 2000 - 500 - 60 - 300 = 1140 kept, less 480 + 90 food, 65 packaging, 40 bag.
    const r = results(books({ dishes: [wings, fries], bag: 40, orders: [order(2000, { commission: 500, processing: 60, discount: 300 }, [["wings", 1, 1500], ["fries", 1, 500]])] }));
    expect(r.orders[0]).toMatchObject({ kept: 1140, food: 570, pack: 65, bag: 40, profit: 465 });
    // Wings hold three quarters of the price: 1500 - 375 - 45 - 225 = 855, less 480, 45 and half the bag.
    expect(r.dishes.find((d) => d.dish === "wings")!.profit).toBe(855 - 480 - 45 - 20);
    expect(r.dishes.find((d) => d.dish === "fries")!.profit).toBe(285 - 90 - 20 - 20);
  });
  test("puts an offer on the dishes it is for", () => {
    const o = order(2000, { discount: 750 }, [["wings", 1, 1500], ["fries", 1, 500]]), promo = { id: "p", name: "Half price wings", kind: "off" as const, app: "doordash", from: "2026-11-01", to: "2026-11-30", dishes: ["wings"] };
    const on = results(books({ dishes: [wings, fries], orders: [o], promos: [promo] })), off = results(books({ dishes: [wings, fries], orders: [o], promos: [{ ...promo, to: "2026-11-04" }] }));
    expect(on.dishes.map((d) => d.fees.discount)).toEqual([750, 0]);
    expect(off.dishes.map((d) => d.fees.discount)).toEqual([563, 187]);
  });
  test("never treats a missing food cost as free", () => {
    const r = results(books({ dishes: [wings, dish("soup", null)], orders: [order(2000, {}, [["wings", 1, 1500], ["soup", 1, 500]]), order(1500, {}, [["wings", 1, 1500]]), order(900, {}, [])] }));
    expect(r.orders.map((o) => [o.profit, o.why])).toEqual([[null, "no cost"], [975, ""], [null, "no items"]]);
    expect(r.all.known).toMatchObject({ orders: 1, sales: 1500, profit: 975 });
    expect(r.all.sales).toBe(4400);
    expect(r.dishes.find((d) => d.dish === "soup")!.profit).toBeNull();
  });
  test("a food cost of nothing is a cost that is known", () => expect(results(books({ dishes: [dish("water", 0)], orders: [order(200, {}, [["water", 1, 200]])] })).orders[0]!.profit).toBe(200));
  test("counts orders that lose money", () => {
    const r = results(books({ dishes: [wings], orders: [order(1000, { commission: 300, discount: 500 }, [["wings", 1, 1000]]), order(1500, {}, [["wings", 1, 1500]])] }));
    expect([r.all.losing, r.all.lost]).toEqual([1, 325]);
  });
  test("a cancelled order costs nothing", () => expect(results(books({ bag: 40, orders: [order(0, {}, [])] })).orders[0]).toMatchObject({ bag: 0, kept: 0 }));
});

test("dishes add up to the orders, and orders to the month, whatever the numbers", () => {
  let s = 12345; const r = (m: number) => (s = (s * 1103515245 + 12345) % 2147483648) % m;
  const menu = Array.from({ length: 12 }, (_, i) => dish(`d${i}`, 50 + r(900), r(60))), apps = ["doordash", "ubereats"];
  const orders = Array.from({ length: 400 }, () => { const l = Array.from({ length: 1 + r(5) }, () => [`d${r(12)}`, 1 + r(3), 200 + r(2500)] as [string, number, number]), sales = l.reduce((x, y) => x + y[2], 0) + (r(4) ? 0 : r(200)); return order(sales, { commission: r(sales), processing: r(150), marketing: r(300), discount: r(900), refund: r(8) ? 0 : r(sales), other: r(50) - 25 }, l, { app: apps[r(2)]! }); });
  const out = results(books({ dishes: menu, orders, bag: 37, charges: [{ id: "c", app: "ubereats", day: "2026-11-01", what: "Ads", amount: 5000 }] })), total = <T,>(l: T[], f: (x: T) => number) => l.reduce((a, b) => a + f(b), 0);
  for (const app of apps) {
    const mine = out.orders.filter((o) => o.order.app === app), d = out.dishes.filter((x) => x.app === app), a = out.apps.get(app)!;
    expect(total(d, (x) => x.sales)).toBe(a.sales); expect(total(d, (x) => taken(x.fees))).toBe(taken(a.fees)); expect(total(d, (x) => x.profit!)).toBe(total(mine, (x) => x.profit!)); expect(a.known.profit).toBe(total(mine, (x) => x.profit!)); expect(total(d, (x) => x.bag)).toBe(mine.length * 37);
  }
  expect(out.all.kept).toBe(out.all.sales - taken(out.all.fees)); expect(out.all.charges).toBe(5000);
});

describe("item totals", () => {
  const menu = [dish("wings", 480), dish("fries", 90)], bare = [order(3000, { commission: 750 }, []), order(1000, { commission: 250 }, [])], t = { id: "t", app: "doordash", from: "2026-11-01", to: "2026-11-30", lines: [{ name: "Wings", dish: "wings", qty: 2, amount: 3000 }, { name: "Fries", dish: "fries", qty: 2, amount: 1000 }] };
  test("stand in for orders without items, at the app's average fee", () => {
    const r = results(books({ dishes: menu, orders: bare, totals: [t], bag: 10 }));
    expect(r.dishes.map((d) => [d.name, d.profit, d.exact])).toEqual([["wings", 3000 - 750 - 960 - 10, false], ["fries", 1000 - 250 - 180 - 10, false]]);
    expect(r.all.known.profit).toBe(4000 - 1000 - 1140 - 20); expect(r.orders.every((o) => o.profit === null)).toBe(true);
  });
  test("are left out when they would count anything twice", () => {
    expect(results(books({ dishes: menu, orders: [...bare, order(1500, {}, [["wings", 1, 1500]])], totals: [t] })).unused[0]!.why).toMatch(/twice/);
    expect(results(books({ dishes: menu, orders: bare, totals: [t, { ...t, id: "u", from: "2026-11-02" }] })).unused[0]!.why).toMatch(/same days/);
    expect(results(books({ dishes: menu, totals: [t] })).unused[0]!.why).toMatch(/no orders/);
  });
});

describe("a price", () => {
  const d: PDish = { now: 1400, store: 1400, food: 480, pack: 45, bag: 30 }, r = { fees: 0.3, offers: 0.05 };
  test("leaves what the sum says", () => { expect(left(1400, d, r)).toBe(1400 * 0.65 - 555); expect(atCounter(d)).toBe(920); });
  test("keeps the same dollars as the counter", () => { const s = suggest(d, r, { kind: "same" }, 100, "0"); expect(s).toMatchObject({ state: "raise", price: Math.ceil((920 + 555) / 0.65), aim: 920 }); expect(s.leftThen).toBeGreaterThanOrEqual(920); });
  test("stops at the owner's limit and says so", () => { const s = suggest(d, r, { kind: "same" }, 20, "99"); expect(s).toMatchObject({ state: "limit", price: 1599, needed: 2299 }); });
  test("leaves a price alone that is high enough", () => expect(suggest({ ...d, now: 2400 }, r, { kind: "same" }, 20, "99")).toMatchObject({ state: "fine", price: 2400 }));
  test("says when no price can do it", () => expect(suggest(d, r, { kind: "share", pct: 64 }, 50, "0").state).toBe("never"));
  test("needs an in-store price", () => expect(suggest({ ...d, store: null }, r, { kind: "same" }, 50, "0").state).toBe("no store price"));
  test("says how many sales can go", () => { expect(canLose(100, 200)).toBe(0.5); expect(canLose(-50, 100)).toBe(1); expect(canLose(100, 0)).toBe(0); });
  test.each(Object.keys(ENDINGS) as Ending[])("goal, limit and ending hold for ending %s", (e) => {
    const at = ENDINGS[e].at;
    for (let i = 0; i < 1500; i++) {
      const store = 300 + (i * 37) % 3000, p: PDish = { now: Math.round(store * (1 + (i % 30) / 100)), store, food: Math.round(store * ((i * 13) % 70) / 100), pack: i % 80, bag: i % 35 }, q = { fees: ((i * 7) % 45) / 100, offers: (i % 20) / 100, flat: i % 40 }, limit = i % 60;
      for (const goal of [{ kind: "same" }, { kind: "share", pct: (i * 3) % 40 }, { kind: "least", cents: i % 500 }] as const) {
        const s = suggest(p, q, goal, limit, e);
        expect(s.price).toBeGreaterThanOrEqual(p.now); expect(s.leftThen).toBe(left(s.price, p, q));
        if (s.price > p.now) { expect(s.price).toBeLessThanOrEqual(store * (1 + limit / 100) + 1e-6); if (at.length) expect(at).toContain(s.price % 100); }
        if (s.state === "raise") { expect(s.leftThen).toBeGreaterThanOrEqual(goal.kind === "share" ? s.price * goal.pct / 100 : goal.kind === "least" ? goal.cents : store - p.food); expect(s.leftThen * (1 - s.canLose!)).toBeCloseTo(Math.max(0, s.leftNow), 6); }
        if (s.state === "limit") expect(s.needed!).toBeGreaterThan(Math.min(s.price, store * (1 + limit / 100)) - 1e-6);
      }
    }
  });
  test("rounds up and never down", () => { expect(roundUp(1250, "49")).toBe(1299); expect(roundUp(1249, "49")).toBe(1249); expect(roundUp(1200, "25")).toBe(1200); expect(roundUp(1296, "95")).toBe(1395); });
});

test("a bundle counts the bag once and never goes under what it must leave", () => {
  const b = bundle({ dishes: [{ now: 1200, food: 500, pack: 40 }, { now: 500, food: 60, pack: 20 }], bag: 40 }, { fees: 0.25, offers: 0 }, "99", 300)!;
  expect(b.leftApart).toBe(1700 * 0.75 - 660); expect(b.leftAt(b.lowest)).toBeGreaterThanOrEqual(300); expect(b.leftAt(b.lowest - 100)).toBeLessThan(300); expect(b).toMatchObject({ works: true, lowest: 1299 });
});

describe("an offer", () => {
  const w = dish("wings", 400), menu = new Map([["wings", w]]), promo = { id: "p", name: "x", app: "doordash", from: "2026-11-15", to: "2026-11-28", dishes: [] as string[], kind: "off" as const };
  const at = (day: string, d: number, qty = 1) => order(1000 * qty, { commission: 250 * qty, discount: d }, [["wings", qty, 1000 * qty]], { day });
  test("money off: the part that must be new", () => {
    // $10.00 less 2.50 fee, 1.00 off and 4.00 food leaves 2.50. An order that came anyway loses 1.00. x * 2.50 = (1 - x) * 1.00.
    const r = results(books({ dishes: [w], orders: [at("2026-11-16", 100), at("2026-11-17", 100), at("2026-11-17", 0)] })), p = promoResult(promo, r.orders, "2026-11-30", menu);
    expect(p).toMatchObject({ orders: 2, discount: 200, profit: 500, loses: 200, looksNew: null }); expect(p.mustBeNew).toBeCloseTo(1 / 3.5, 6);
  });
  test("a free item costs its food and its fee, not its price", () => {
    // Two wings for the price of one: 20.00 - 5.00 - 10.00 - 8.00 = -3.00 on each order.
    const r = results(books({ dishes: [w], orders: [at("2026-11-16", 1000, 2), at("2026-11-17", 0)] })), p = promoResult({ ...promo, kind: "free" }, r.orders, "2026-11-30", menu);
    expect(p).toMatchObject({ profit: -300, loses: 400 + 250, mustBeNew: null });
  });
  test("compares whole weeks before, only when they are there", () => {
    const before = Array.from({ length: 14 }, (_, i) => at(addDays("2026-11-01", i), 0)), during = Array.from({ length: 14 }, (_, i) => [at(addDays("2026-11-15", i), 100), at(addDays("2026-11-15", i), 100)]).flat();
    expect(promoResult(promo, results(books({ dishes: [w], orders: [...before, ...during] })).orders, "2026-11-30", menu)).toMatchObject({ before: 1, perDay: 2, pays: "too soon" });
    const p = promoResult(promo, results(books({ dishes: [w], orders: [...before, ...during] })).orders, "2026-11-30", menu).looksNew!; expect(p.low).toBeLessThan(0.5); expect(p.high).toBeGreaterThan(0.5); expect(p.low).toBeGreaterThanOrEqual(0); expect(p.high).toBeLessThanOrEqual(1);
    expect(promoResult(promo, results(books({ dishes: [w], orders: [...before.slice(10), ...during] })).orders, "2026-11-30", menu).looksNew).toBeNull();
  });
});

test("a dish is graded against the counter", () => { expect([grade(-1, 1000, 800), grade(399, 1000, 800), grade(400, 1000, 800), grade(150, 1000, null), grade(200, 1000, null)]).toEqual(["loses", "thin", "fine", "thin", "fine"]); });

describe("after a price change", () => {
  const sales = (rate: number, days: number, mult: number, menu = 1): Sale[] => Array.from({ length: days * 2 }, (_, i) => { const day = addDays("2026-08-03", i), late = i >= days; return [{ day, dish: "wings", qty: Math.round(rate * (late ? mult * menu : 1)), price: late ? 1500 : 1300 }, { day, dish: "rest", qty: Math.round(80 * (late ? menu : 1)), price: 900 }]; }).flat();
  test("finds the day, and leaves a one-day slip alone", () => {
    const s = sales(10, 28, 1); expect(findChanges(s, "wings")).toEqual([{ dish: "wings", day: addDays("2026-08-03", 28), from: 1300, to: 1500 }]); expect(findChanges(s, "rest")).toEqual([]);
    expect(findChanges(s.map((x) => (x.day === "2026-08-10" ? { ...x, price: 700 } : x)), "rest")).toEqual([]);
  });
  test("takes out what the whole menu did", () => { const s = sales(20, 28, 1, 0.5), a = didItWork(s, findChanges(s, "wings")[0]!, new Set(["rest"]), "2026-08-03", addDays("2026-08-03", 55))!; expect(a.after / a.before).toBeCloseTo(0.5, 2); expect(Math.abs(a.effect)).toBeLessThan(0.02); expect(a.low).toBeLessThan(0); expect(a.high).toBeGreaterThan(0); });
  test("says better, worse or too soon", () => {
    const a = (m: number) => { const s = sales(40, 28, m); return didItWork(s, findChanges(s, "wings")[0]!, new Set(["rest"]), "2026-08-03", addDays("2026-08-03", 55)); };
    expect(verdict(a(1), 0.6)).toBe("better"); expect(verdict(a(0.3), 0.1)).toBe("worse"); expect(verdict(a(0.95), 0.05)).toBe("too soon"); expect(verdict(null, 1)).toBe("too soon");
  });
  test("says nothing on few sales or few days", () => { const s = sales(1, 21, 1); expect(didItWork(s, { dish: "wings", day: addDays("2026-08-03", 21), from: 1, to: 2 }, new Set(["rest"]), "2026-08-03", addDays("2026-08-03", 41))).toBeNull(); const t = sales(40, 10, 1); expect(didItWork(t, { dish: "wings", day: addDays("2026-08-03", 10), from: 1, to: 2 }, new Set(["rest"]), "2026-08-03", addDays("2026-08-03", 19))).toBeNull(); });
});

describe("a recipe", () => {
  const stock = new Map([["c", { id: "c", name: "Chicken", pack: 4000, size: 40, unit: "lb" as const }], ["o", { id: "o", name: "Oil", pack: 3500, size: 35, unit: "lb" as const }], ["b", { id: "b", name: "Bun", pack: 480, size: 12, unit: "each" as const }]]);
  test("adds up in any unit", () => { expect(recipeCost([{ ingredient: "c", qty: 12, unit: "oz" }, { ingredient: "b", qty: 1, unit: "each" }], stock)).toBe(75 + 40); expect(recipeCost([{ ingredient: "c", qty: 1, unit: "lb" }], stock, 4, 20)).toBe(Math.ceil(100 / 0.8 / 4)); });
  test("won't compare weight with volume", () => { expect(useCost({ ingredient: "o", qty: 1, unit: "cup" }, stock.get("o")!)).toBeNull(); expect(recipeCost([{ ingredient: "o", qty: 1, unit: "cup" }], stock)).toBeNull(); expect(recipeCost([], stock)).toBeNull(); expect(recipeCost([{ ingredient: "gone", qty: 1, unit: "g" }], stock)).toBeNull(); });
  test.each(UNITS)("a pack bought in %s costs its price when all of it is used", (u) => expect(useCost({ ingredient: "x", qty: 3, unit: u }, { id: "x", name: "x", pack: 999, size: 3, unit: u })).toBeCloseTo(999, 6));
});
test("reads amounts", () => expect(["$1,234.50", "(12.00)", "-$3.10", "abc", "", "1.005"].map(cents)).toEqual([123450, -1200, -310, null, null, 101]));

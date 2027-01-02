import { describe, expect, test } from "vitest";
import { db } from "@/server/db";
import { join, signUp } from "./helpers";
import { about, filled, orders, report, restaurant } from "./made";

const month = (p: Awaited<ReturnType<typeof signUp>>) => p.ok("GET", "/api/month?m=2026-11");

test("from an empty workspace to a profit for each dish, checked by hand", async () => {
  const p = await signUp(), { wings, fries } = await filled(p);
  let m = await month(p);
  // "Wings (10 pc)" and "Napkins" are names we don't know, so two orders have no profit yet.
  expect(m.all).toMatchObject({ orders: 3, sales: 4800, kept: 3290, charges: 3000, known: { orders: 1, profit: 1800 - 400 - 180 - 30 - 20 - 50 } });
  expect((await p.ok("GET", "/api/names")).unknown.map((u: { name: string; near: string[] }) => [u.name, u.near])).toEqual([["Wings (10 pc)", [wings]], ["Napkins", []]]);
  await p.ok("POST", "/api/names", { set: [{ name: "Wings (10 pc)", dish: wings }, { name: "Napkins", dish: "none" }] });
  m = await month(p);
  // A1 leaves 1120. A2: 14.00 - 3.50 - 5.00 = 5.50, less 4.00 food, 0.30 packaging and a 0.50 bag = 0.70. A3: 9.40 - 4.00 - 0.30 - 0.50 = 4.60.
  expect(m.all.known).toMatchObject({ orders: 3, profit: 1120 + 70 + 460 }); expect(m.all.losing).toBe(0);
  expect(m.dishes.reduce((n: number, d: { profit: number }) => n + d.profit, 0) - 25).toBe(1650 - 0);
  expect(m.dishes.map((d: { dish: string }) => d.dish).sort()).toEqual([wings, fries].sort());
  expect((await (await p.get("/api/month/file?m=2026-11")).text()).split("\r\n")).toHaveLength(5);
});

test("the same report twice, and a report that overlaps", async () => {
  const p = await signUp(); await filled(p);
  const again = await p.post("/api/reports", report(orders, "orders", { name: "other name.csv" }));
  expect([again.status, (await again.json()).error]).toEqual([409, expect.stringContaining('added as "orders.csv"')]);
  expect((await p.ok("GET", "/api/files")).files).toHaveLength(2);
  const later = orders.replace("A3,2026-11-04,Pickup,10.00,-0.60,0,0,0,9.40", "A3,2026-11-04,Pickup,10.00,-0.60,0,0,0,9.40\nA1,2026-12-01,Delivery,0,0,0,-4.00,0,-4.00\nA4,2026-12-01,Delivery,20.00,-5.00,0,0,0,15.00");
  const r = (await p.ok("POST", "/api/reports", report(later, "orders", { name: "to december.csv" }))).report;
  expect(r.counts).toMatchObject({ orders: 4, charges: 1, told: 4, fits: 4 });
  const m = await month(p); expect(m.all).toMatchObject({ orders: 3, charges: 3000, kept: 3290 - 400 }); expect(m.months).toEqual(["2026-12", "2026-11"]);
  await p.ok("DELETE", `/api/reports/${r.id}`);
  expect((await month(p)).all.kept).toBe(3290); expect((await p.ok("GET", "/api/files")).files).toHaveLength(2);
});

test("a report is refused with a reason a person can act on", async () => {
  const p = await signUp(), send = async (f: FormData) => { const r = await p.post("/api/reports", f); return [r.status, (await r.json()).error]; };
  expect(await send(report(orders, "orders"))).toEqual([400, "Choose one of the apps you set up."]);
  await restaurant(p);
  const bare = report(orders, "orders"), a = about(orders, "orders"); a.guess.columns = a.guess.columns.map((c) => (c === "commission" ? null : c)); bare.set("about", JSON.stringify(a));
  expect(await send(bare)).toEqual([422, "Choose the column for: commission or service fee."]);
  expect(await send(report("Item,Sold,Sales\nWings,10,140.00", "totals"))).toEqual([422, "Say which days this report covers."]);
  const pdf = report(orders, "orders"); pdf.set("file", new File([new TextEncoder().encode("%PDF-1.7")], "a.pdf")); expect(await send(pdf)).toEqual([422, expect.stringContaining("This is a PDF")]);
  const old = report(orders, "orders"); old.set("file", new File([new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 1])], "a.xls")); expect((await send(old))[1]).toContain("older Excel file");
  expect((await p.ok("GET", "/api/files")).files).toHaveLength(0);
});

test("a file with the older Windows letters, and totals for each item", async () => {
  const p = await signUp(); await restaurant(p); await p.ok("POST", "/api/dishes", { name: "Crème brûlée", store: 700, food: 150 });
  await p.ok("POST", "/api/reports", report("Order ID,Date,Subtotal,Commission\nA,2026-11-02,14.00,3.50\nB,2026-11-03,7.00,1.75", "orders"));
  const text = "Item,Sold,Sales\nCrème brûlée,3,21.00", f = report(text, "totals", { from: "2026-11-01", to: "2026-11-30" }); f.set("file", new File([Uint8Array.from(text, (c) => c.charCodeAt(0))], "mix.csv"));
  await p.ok("POST", "/api/reports", f);
  expect((await month(p)).dishes).toMatchObject([{ name: "Crème brûlée", qty: 3, sales: 2100, taken: 525, food: 450, pack: 100, profit: 2100 - 525 - 450 - 100, exact: false }]);
});

describe("menu", () => {
  test("adds, fills in, and never wipes with an empty cell", async () => {
    const p = await signUp(); await restaurant(p); await p.ok("POST", "/api/dishes", { name: "Wings", store: 1200, food: 400 });
    const row = { category: "", store: null, app: null, food: null, pack: null };
    expect(await p.ok("POST", "/api/dishes/import", { app: "doordash", rows: [{ ...row, name: "WINGS", app: 1400 }, { ...row, name: "Soup", store: 600 }] })).toEqual({ added: 1, updated: 1 });
    expect((await p.ok("GET", "/api/dishes")).dishes).toMatchObject([{ name: "Soup", store: 600, food: null, now: [] }, { name: "Wings", store: 1200, food: 400, prices: { doordash: 1400 }, now: [{ app: "doordash", price: 1400, left: 1050 - 400 - 50 }] }]);
    expect((await p.post("/api/dishes", { name: "wings" })).status).toBe(409);
    // The in-store price goes to the apps that were ticked, and never over a price we know.
    await p.ok("POST", "/api/dishes/import", { same: ["doordash"], rows: [{ ...row, name: "Wings", store: 1250 }, { ...row, name: "Rice", store: 300 }] });
    expect((await p.ok("GET", "/api/dishes")).dishes).toMatchObject([{ name: "Rice", prices: { doordash: 300 } }, { name: "Soup", prices: {} }, { name: "Wings", store: 1250, prices: { doordash: 1400 } }]);
    expect((await p.post("/api/dishes/import", { same: ["elsewhere"], rows: [{ ...row, name: "Rice", store: 300 }] })).status).toBe(400);
  });
  test("a recipe gives the food cost, and its ingredients can't vanish under it", async () => {
    const p = await signUp(), beef = (await p.ok("POST", "/api/ingredients", { name: "Ground beef", pack: 5000, size: 10, unit: "lb" })).ingredient.id, bun = (await p.ok("POST", "/api/ingredients", { name: "Bun", pack: 480, size: 12, unit: "each" })).ingredient.id;
    const d = (await p.ok("POST", "/api/dishes", { name: "Burger", food: 1, recipe: { portions: 1, waste: 0, uses: [{ ingredient: beef, qty: 6, unit: "oz" }, { ingredient: bun, qty: 1, unit: "each" }] } })).dish.id;
    const food = async () => (await p.ok("GET", "/api/dishes")).dishes[0].food; expect(await food()).toBe(188 + 40);
    await p.ok("PATCH", `/api/ingredients/${beef}`, { name: "Ground beef", pack: 6000, size: 10, unit: "lb" }); expect(await food()).toBe(265);
    expect((await p.call("DELETE", `/api/ingredients/${beef}`)).status).toBe(409);
    expect((await p.call("PATCH", `/api/ingredients/${beef}`, { name: "Ground beef", pack: 6000, size: 10, unit: "each" })).status).toBe(409);
    expect((await p.call("PATCH", `/api/dishes/${d}`, { recipe: { portions: 1, waste: 0, uses: [{ ingredient: bun, qty: 1, unit: "oz" }] } })).status).toBe(400);
    await p.ok("PATCH", `/api/dishes/${d}`, { recipe: null }); expect(await food()).toBe(1);
  });
});

test("a price list: suggested, changed, approved by a named person, in the app, and taken back", async () => {
  const p = await signUp(), { wings, fries } = await filled(p), helper = await join(p);
  const id = (await p.ok("POST", "/api/prices", { name: "December", app: "doordash", limit: 40, ending: "99", goal: { kind: "same" } })).list.id, get = () => p.ok("GET", `/api/prices/${id}`);
  let l = await get();
  // Fewer than 20 orders, so the plan's 25% is used. Wings must leave 8.00 and the bag is 1.50 over 5 items: (8.00 + 4.00 + 0.30 + 0.30) / 0.75 = 16.80,
  // but the limit is 40% over 12.00.
  expect(JSON.parse(l.list.rates)).toMatchObject({ fees: 0.25, from: "plan" });
  expect(Object.fromEntries(l.lines.map((x: { name: string; now: number; chosen: number; ticked: number }) => [x.name, [x.now, x.chosen, x.ticked]]))).toEqual({ Wings: [1400, 1599, 1], Fries: [500, 599, 1] });
  const w = l.lines.find((x: { dish_id: string }) => x.dish_id === wings), f = l.lines.find((x: { dish_id: string }) => x.dish_id === fries), change = (v: object, who = p) => who.call("PATCH", `/api/prices/${id}`, v);
  expect((await change({ do: "live", day: "2026-11-20" })).status).toBe(409);
  expect((await change({ do: "lines", lines: [{ id: w.id, chosen: 1549, ticked: true }, { id: f.id, chosen: f.chosen, ticked: false }] })).status).toBe(200);
  expect(await (await p.get(`/api/prices/${id}/file`)).text()).toContain("Wings,14.00,15.49,\"Draft, not approved\"");
  expect((await change({ do: "approve" }, helper)).status).toBe(200);
  l = await get(); expect([l.list.state, l.list.approved_by]).toEqual(["approved", helper.email.split("@")[0]]);
  expect((await change({ do: "lines", lines: [{ id: w.id, chosen: 1, ticked: true }] })).status).toBe(409);
  expect((await change({ do: "live", day: "2099-01-01" })).status).toBe(409);
  const price = async (d: string) => (await p.ok("GET", `/api/dishes/${d}`)).dish.prices.doordash;
  expect((await change({ do: "live", day: "2026-11-20" })).status).toBe(200); expect([await price(wings), await price(fries)]).toEqual([1549, 500]);
  expect((await change({ do: "reopen" })).status).toBe(409);
  expect((await change({ do: "not live" })).status).toBe(200); expect(await price(wings)).toBe(1400);
  expect((await change({ do: "reopen" })).status).toBe(200);
  expect(db().prepare("select user_name, action from audit where workspace_id = ? and action like 'prices.%' order by id").all(p.ws).map((r) => Object.values(r as object).slice(1)[0])).toEqual(["prices.made", "prices.changed", "prices.approved", "prices.live", "prices.not_live", "prices.reopened"]);
});

test("offers and combos", async () => {
  const p = await signUp(), { wings, fries } = await filled(p);
  await p.ok("POST", "/api/names", { set: [{ name: "Wings (10 pc)", dish: wings }] });
  await p.ok("POST", "/api/offers", { name: "$5 off", kind: "off", app: "doordash", from_day: "2026-11-01", to_day: "2026-11-30", dishes: [] });
  const o = (await p.ok("GET", "/api/offers")).offers[0]; expect(o.result).toMatchObject({ orders: 1, discount: 500, profit: 70 }); expect(o.result.mustBeNew).toBeCloseTo(o.result.loses / (o.result.loses + 70), 9);
  expect((await p.post("/api/offers", { name: "x", kind: "free", app: "doordash", from_day: "2026-11-01", to_day: "2026-11-30", dishes: [] })).status).toBe(400);
  await p.ok("POST", "/api/combos", { name: "Wings and fries", app: "doordash", dishes: [wings, fries], price: 1799 });
  // 17.99 less 25% = 13.49, less food 4.90, packaging 0.40 and one bag 0.50.
  expect((await p.ok("GET", "/api/combos")).combos[0].sum).toMatchObject({ apart: 1900, left: 1349 - 490 - 40 - 50 });
});

test("another restaurant's dishes can't be named in a record", async () => {
  const a = await signUp(), b = await signUp(), { wings } = await filled(a); await restaurant(b); const own = (await b.ok("POST", "/api/dishes", { name: "Own" })).dish.id;
  expect((await b.post("/api/names", { set: [{ name: "x", dish: wings }] })).status).toBe(404);
  expect((await b.post("/api/offers", { name: "x", kind: "free", app: "doordash", from_day: "2026-11-01", to_day: "2026-11-30", dishes: [wings] })).status).toBe(404);
  expect((await b.post("/api/combos", { name: "x", app: "doordash", dishes: [own, wings], price: 5 })).status).toBe(404);
  const i = (await a.ok("POST", "/api/ingredients", { name: "Beef", pack: 1, size: 1, unit: "lb" })).ingredient.id;
  expect((await b.post("/api/dishes", { name: "y", recipe: { portions: 1, waste: 0, uses: [{ ingredient: i, qty: 1, unit: "lb" }] } })).status).toBe(400);
});

describe("what the payouts don't confirm", () => {
  const rows = (head: string, cells: string, n = 30) => [`Order ID,Date,${head}`, ...Array.from({ length: n }, (_, i) => `B${i},2026-11-${String((i % 28) + 1).padStart(2, "0")},${cells}`)].join("\n");
  const boost = rows("Subtotal,Commission,Visibility boost", "20.00,-6.00,-1.50"), lineFor = (n = 30) => ["Order ID,Item name,Quantity,Total price", ...Array.from({ length: n }, (_, i) => `B${i},Plate,1,20.00`)].join("\n");
  /** One dish at $20.00 in the app and $18.00 in store, with $13.00 of food and no bag. */
  const plate = async () => { const p = await signUp(); await p.ok("PUT", "/api/shop", { bag: 0, nyc: false, apps: [{ id: "doordash", name: "DoorDash", plan: "Premier", delivery: 30, pickup: 6 }] }); await p.ok("POST", "/api/dishes", { name: "Plate", store: 1800, food: 1300, prices: { doordash: 2000 } }); return p; };
  const settled = (text: string, more: object) => { const f = report(text, "orders"), a = about(text, "orders"); f.set("about", JSON.stringify({ ...a, guess: { ...a.guess, ...more } })); return f; };
  const list = async (p: Awaited<ReturnType<typeof signUp>>) => (await p.ok("POST", "/api/prices", { name: "x", app: "doordash", limit: 40, ending: "0", goal: { kind: "least", cents: 100 } })).list.id as string;

  test("a report with an open question is not saved, whoever sends it", async () => {
    const p = await plate(), r = await p.post("/api/reports", report(boost, "orders"));
    expect([r.status, (await r.json()).error]).toEqual([422, 'Answer this first: what is "Visibility boost"?']); expect((await p.ok("GET", "/api/files")).files).toHaveLength(0);
    for (const [text, say] of [[rows("Gross sales,Tax,Commission", "21.60,1.60,-6.00"), 'is the sales tax inside "Gross sales"?'], [rows("Subtotal,Commission", "20.00,0.30"), 'is "Commission" in dollars or a share of the sales?'], [rows("Sales (incl. tax),Commission", "21.60,-6.00"), "what is your sales tax rate?"]] as const) expect((await (await p.post("/api/reports", report(text, "orders"))).json()).error).toContain(say);
    expect((await p.post("/api/reports", settled(rows("Sales (incl. tax),Commission", "21.60,-6.00"), { taxRate: 20.01 }))).status).toBe(400);
  });
  test("the fee counts, the month says it is not confirmed, and the price needs a person's word", async () => {
    const p = await plate(), columns = about(boost, "orders").guess.columns.map((c, i) => (i === 4 ? "other" as const : c));
    await p.ok("POST", "/api/reports", settled(boost, { columns, settled: [4] })); await p.ok("POST", "/api/reports", report(lineFor(), "items"));
    const m = await month(p); expect(m.all.known.profit).toBe(-50 * 30);
    expect(m.not_confirmed).toEqual([{ app: "doordash", say: "DoorDash's report gives no payout for these 30 orders, so a fee it doesn't list would not show here." }]);
    expect(await (await p.get("/api/month/file?m=2026-11")).text()).toContain("Not confirmed");
    const id = await list(p), l = await p.ok("GET", `/api/prices/${id}`), line = l.lines[0], patch = (v: object) => p.call("PATCH", `/api/prices/${id}`, v);
    // ($1.00 + $13.00) / (1 - 37.5%) = $22.40.
    expect([line.chosen, line.ticked]).toEqual([2240, 0]);
    await patch({ do: "lines", lines: [{ id: line.id, chosen: 2240, ticked: true }] });
    const no = await patch({ do: "approve" }); expect([no.status, (await no.json()).error]).toEqual([409, expect.stringContaining("The payouts don't confirm the fees")]);
    expect(await (await p.get(`/api/prices/${id}/file`)).text()).toContain("fees not confirmed by payouts");
    expect((await patch({ do: "approve", anyway: true })).status).toBe(200);
  });
  test("an offer that only shows in the payout is told by its size", async () => {
    const p = await plate(); await p.ok("POST", "/api/reports", report(rows("Subtotal,Commission,Net payout", "20.00,-6.00,10.00"), "orders")); await p.ok("POST", "/api/reports", report(lineFor(), "items"));
    expect((await month(p)).not_confirmed[0].say).toContain("$120.00 less than our sum, on 30 of 30 orders"); expect((await p.ok("GET", `/api/prices/${await list(p)}`)).lines[0].ticked).toBe(0);
  });
  test("payouts that match say nothing and need no extra word", async () => {
    const p = await plate(); await p.ok("POST", "/api/reports", report(rows("Subtotal,Commission,Net payout", "20.00,-6.00,14.00"), "orders"));
    expect((await month(p)).not_confirmed).toEqual([]); const id = await list(p), l = (await p.ok("GET", `/api/prices/${id}`)).lines[0];
    expect((await p.call("PATCH", `/api/prices/${id}`, { do: "lines", lines: [{ id: l.id, chosen: 2100, ticked: true }] })).status).toBe(200); expect((await p.call("PATCH", `/api/prices/${id}`, { do: "approve" })).status).toBe(200);
  });
  test("the sample is confirmed everywhere, so nothing in it changes", async () => {
    const s = new (await import("./helpers")).Browser(); await s.ok("POST", "/api/sample"); const { months } = await s.ok("GET", "/api/month");
    for (const m of months) expect((await s.ok("GET", `/api/month?m=${m}`)).not_confirmed).toEqual([]);
  });
});

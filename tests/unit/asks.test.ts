import { describe, expect, test } from "vitest";
import { checkOf, sayCheck, sure } from "@/engine/check";
import { asks } from "@/engine/read/asks";
import { guess, type Guess, missing, takeOrders } from "@/engine/read/columns";
import { csvRows } from "@/engine/read/sheet";
import { taken } from "@/engine/types";

/** Thirty made-up orders. "row" gives the cells after the order number and the date. */
const file = (head: string, row: (i: number) => (string | number)[], n = 30) => csvRows([`Order ID,Date,${head}`, ...Array.from({ length: n }, (_, i) => [`A${i + 1}`, `2026-11-${String((i % 28) + 1).padStart(2, "0")}`, ...row(i)].join(","))].join("\n"));
const look = (rows: string[][], change: (g: Guess) => Partial<Guess> = () => ({})) => {
  const first = guess(rows, "orders"), g = { ...first, ...change(first) }, r = takeOrders(rows, g), one = r.orders[0]!;
  return { g, rows, missing: missing("orders", g.columns).map((f) => f.field), asked: asks(rows, g).map((a) => [a.kind, a.name, a.why]), hints: asks(rows, g).map((a) => a.hint?.field ?? null), kept: one.sales - taken(one.fees), sales: one.sales, told: r.told, fits: r.fits, check: checkOf(r.orders) };
};
/** Answers the question about one column. */
const put = (at: number, field: Guess["columns"][number]) => (g: Guess) => ({ columns: g.columns.map((c, i) => (i === at ? field : c)), settled: [at] });
const price = (i: number) => 12 + i * 1.5;

describe("a money column the reader does not know", () => {
  const paid = file("Subtotal,Commission,Visibility boost,Net payout", () => ["20.00", "-6.00", "-1.50", "12.50"]), bare = file("Subtotal,Commission,Visibility boost", () => ["20.00", "-6.00", "-1.50"]);
  test("is asked about, with a payout and without one", () => { for (const rows of [paid, bare]) expect(look(rows).asked).toEqual([["column", "Visibility boost", "unknown"]]); });
  test("the payout says what fits", () => { expect(look(paid).hints).toEqual(["other"]); expect(look(bare).hints).toEqual([null]); });
  test("counts once it is settled", () => { for (const rows of [paid, bare]) { const r = look(rows, put(4, "other")); expect([r.asked, r.kept]).toEqual([[], 1250]); } expect(look(paid, put(4, "other")).fits).toBe(30); });
  test("can be left out on purpose", () => expect(look(bare, put(4, null))).toMatchObject({ asked: [], kept: 1400 }));
  test("is found when only one order far down has it", () => expect(look(file("Subtotal,Commission,Visibility boost", (i) => ["20.00", "-6.00", i === 249 ? "-1.50" : "0.00"], 260)).asked).toHaveLength(1));
  test("is found without a heading, in whole dollars, and past the last heading", () => {
    expect(look(file("Subtotal,Commission,,Net payout", () => ["20.00", "-6.00", "-1.50", "12.50"])).asked).toEqual([["column", "", "unknown"]]);
    expect(look(file("Subtotal,Commission,Visibility boost", () => ["20", "6", "2"])).asked).toHaveLength(1);
    expect(look(file("Subtotal,Commission", () => ["20.00", "-6.00", "-1.50"])).asked).toEqual([["column", "", "unknown"]]);
  });
  test("is found when its heading looks like a note, or when most of a fee can't be read", () => {
    expect(look(file("Subtotal,Commission,Event boost", () => ["20.00", "-6.00", "-1.50"])).asked).toEqual([["column", "Event boost", "unknown"]]);
    expect(look(file("Subtotal,Commission,Processing fee", (i) => ["20.00", "-6.00", i % 3 ? "see note" : "-1.50"])).asked).toEqual([["column", "Processing fee", "unread"]]);
  });
  test("columns of zeros, counts, phone numbers and ones the app paid for are not asked about", () => {
    expect(look(file("Subtotal,Commission,Visibility boost,Number of items,Customer phone,Minutes to door,Customer discounts (funded by DoorDash),Currency", (i) => ["20.00", "-6.00", "0.00", i % 4 + 1, 5550100 + i, 31, "-2.00", "USD"])).asked).toEqual([]);
  });
  test("two sales columns that differ are asked about, and two that agree are not", () => {
    expect(look(file("Subtotal,Gross sales,Sales tax,Commission", () => ["20.00", "21.60", "1.60", "-6.00"])).asked).toEqual([]);
    expect(look(file("Subtotal,Gross sales,Commission", () => ["20.00", "20.00", "-6.00"])).asked).toEqual([]);
    expect(look(file("Subtotal,Alcohol sales,Commission", () => ["20.00", "9.00", "-6.00"])).asked).toEqual([["column", "Alcohol sales", "sales"]]);
  });
  test("a tax on the commission is a cost and not sales tax", () => expect(look(file("Subtotal,Commission,Commission tax amount", () => ["20.00", "-6.00", "-0.48"])).kept).toBe(1352));
});

describe("offers", () => {
  test("one that only shows in the payout is told, with its size", () => {
    const r = look(file("Subtotal,Commission,Net payout", () => ["20.00", "-6.00", "10.00"]));
    expect([r.told, r.fits, r.check.less]).toEqual([30, 0, 12000]); expect(sure(r.check)).toBe(false); expect(sayCheck(r.check, "DoorDash")).toContain("$120.00 less than our sum, on 30 of 30 orders");
  });
  test("one the app paid for is asked about, and the payout says to leave it out", () => {
    const r = look(file("Subtotal,Commission,Platform promo,Net payout", () => ["20.00", "-6.00", "-4.00", "14.00"])); expect([r.asked, r.hints]).toEqual([[["column", "Platform promo", "payer"]], [""]]);
    expect(look(r.rows, put(4, null))).toMatchObject({ kept: 1400, fits: 30, asked: [] });
  });
  test("who paid is asked only while no payout settles it", () => {
    expect(look(file("Subtotal,Commission,Promotion", () => ["20.00", "-6.00", "-4.00"])).asked).toEqual([["column", "Promotion", "payer"]]);
    expect(look(file("Subtotal,Commission,Promotion", () => ["20.00", "-6.00", "-4.00"]), put(4, "discount")).asked).toEqual([]);
    expect(look(file("Subtotal,Commission,Promotion,Net payout", () => ["20.00", "-6.00", "-4.00", "10.00"])).asked).toEqual([]);
    expect(look(file("Subtotal,Commission,Promotion paid by you", () => ["20.00", "-6.00", "-4.00"])).asked).toEqual([]);
  });
});

describe("sales with the tax inside", () => {
  test("a heading that says so is believed", () => { const r = look(file("Sales (incl. tax),Tax,Commission", () => ["21.60", "1.60", "-6.00"])); expect([r.g.tax, r.sales, r.kept, r.asked]).toEqual(["in", 2000, 1400, []]); });
  test("without a tax column the rate is asked for", () => {
    const rows = file("Sales (incl. tax),Commission", () => ["21.60", "-6.00"]); expect(look(rows).asked).toEqual([["tax", "Sales (incl. tax)", "rate"]]);
    expect(look(rows, () => ({ taxRate: 8 }))).toMatchObject({ asked: [], sales: 2000, kept: 1400 });
  });
  test("a heading that doesn't say is asked about", () => {
    const rows = file("Gross sales,Tax,Commission", () => ["21.60", "1.60", "-6.00"]); expect(look(rows).asked).toEqual([["tax", "Gross sales", "tax"]]);
    expect(look(rows, () => ({ tax: "in" })).kept).toBe(1400); expect(look(rows, () => ({ tax: "out" }))).toMatchObject({ asked: [], kept: 1560 });
  });
  test("not asked when the heading says before tax, or the payout adds the tax to the sales", () => {
    expect(look(file("Sales (excl. tax),Tax,Commission", () => ["20.00", "1.60", "-6.00"])).asked).toEqual([]);
    expect(look(file("Sales,Tax,Commission,Payout", () => ["20.00", "1.60", "-6.00", "15.60"])).asked).toEqual([]);
  });
});

describe("a commission written as a share", () => {
  const as = (v: string, head = "Commission", paid = false) => file(`Subtotal,${head}${paid ? ",Net payout" : ""}`, (i) => [price(i).toFixed(2), v, ...(paid ? [(price(i) * 0.7).toFixed(2)] : [])]);
  test.each(["0.30", "30", "-0.30"])("%s without a payout is asked about", (v) => { const rows = as(v); expect(look(rows).asked).toEqual([["unit", "Commission", "share"]]); expect(look(rows, () => ({ unit: { 3: "share" } }))).toMatchObject({ asked: [], kept: 840 }); expect(look(rows, () => ({ unit: { 3: "money" } })).asked).toEqual([]); });
  test.each(["0.30", "30"])("%s on orders of one price is asked about too", (v) => expect(look(file("Subtotal,Commission", () => ["20.00", v])).asked).toHaveLength(1));
  test.each(["0.30", "30"])("%s is read by itself when the payout proves it", (v) => { const r = look(as(v, "Commission", true)); expect([r.g.unit, r.asked, r.kept, r.fits]).toEqual([{ 3: "share" }, [], 840, 30]); });
  test("30% and a heading with % or rate are read by themselves", () => { for (const rows of [as("30%"), as("30", "Commission %"), as("30", "Commission rate"), as("0.30", "Commission (%)")]) expect(look(rows)).toMatchObject({ missing: [], asked: [], kept: 840 }); });
  test("27.5% is not rounded", () => expect(look(file("Subtotal,Commission", () => ["200.00", "0.275"]), () => ({ unit: { 3: "share" } })).kept).toBe(14500));
  test("ordinary dollars are not asked about", () => {
    expect(look(file("Subtotal,Commission,Processing fee", (i) => [price(i).toFixed(2), (-price(i) * (i % 5 ? 0.3 : 0.06)).toFixed(2), "-0.30"])).asked).toEqual([]);
    expect(look(file("Subtotal,Commission", () => ["20.00", "-6.00"])).asked).toEqual([]);
  });
});

test("the result is sure only when every order has a payout that fits", () => {
  const c = (...off: (number | null)[]) => checkOf(off.map((x) => ({ sales: 100, fees: { commission: 0, processing: 0, marketing: 0, discount: 0, refund: 0, other: 0 }, off: x })));
  expect([c(0, 1, -1), c(0, 2), c(0, null), c(null)].map(sure)).toEqual([true, false, false, false]); expect(sure(c())).toBe(true);
  expect(sayCheck(c(0, null), "Grubhub")).toBe("1 of 2 Grubhub orders has no payout in the report, so a fee it doesn't list would not show here.");
  expect(sayCheck(c(-300, 200), "Grubhub")).toContain("$3.00 less than our sum on some orders and $2.00 more on others");
});

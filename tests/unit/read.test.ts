import { strToU8, zipSync } from "fflate";
import { describe, expect, test } from "vitest";
import { alsoItems, dayOf, guess, mergeOrders, missing, nearest, plainName, takeItems, takeMenu, takeOrders } from "@/engine/read/columns";
import { CannotRead, csvRows, xlsxRows, zipFiles } from "@/engine/read/sheet";
import { taken } from "@/engine/types";

const orders = (text: string) => { const rows = csvRows(text), g = guess(rows, "orders"); return { g, missing: missing("orders", g.columns).map((f) => f.field), ...takeOrders(rows, g) }; };

// The headings follow what each app's help pages and guides describe. The amounts are made up.
const DOORDASH = `Timestamp UTC date,Timestamp local date,Store name,Transaction type,DoorDash transaction ID,DoorDash order ID,Description,Currency,Subtotal,Subtotal tax passed to merchant,Commission,Commission tax amount,Marketing fees | (including any applicable taxes),Customer discounts from marketing | (funded by you),Customer discounts from marketing | (funded by DoorDash),Error charges,Adjustments,Net total
2026-11-02,2026-11-01,Sample Grill,Order,T1,A100,,USD,24.00,1.92,-6.00,0.00,0.00,-3.00,0.00,0.00,0.00,15.00
2026-11-02,2026-11-01,Sample Grill,Order,T2,A101,,USD,"1,040.00",0.00,-260.00,0.00,0.00,0.00,-5.00,0.00,0.00,780.00
2026-11-03,2026-11-02,Sample Grill,Error charge,T3,A100,Missing item,USD,0.00,0.00,0.00,0.00,0.00,0.00,0.00,-8.50,0.00,-8.50
2026-11-04,2026-11-04,Sample Grill,Ad fee,T4,,Sponsored listing,USD,0.00,0.00,0.00,0.00,-42.00,0.00,0.00,0.00,0.00,-42.00
2026-11-05,2026-11-05,Sample Grill,Order,T5,A102,,USD,10.00,0.80,-2.50,0.00,0.00,0.00,0.00,0.00,1.25,8.75`;
const UBER = `Your payout report,,,,,,,,
Restaurant Name,Order ID,Order UUID,Dining Mode,Order Date,Sales (excl. tax),Tax on Sales,Promotions on items,Marketplace Fee,Refunds (excl. tax),Tips,Total payout
Sample Grill,#7F2A1,0a-1,Delivery,11/3/2026,31.50,2.50,-5.00,-9.45,0,2.00,21.55
Sample Grill,#7F2A2,0a-2,Pickup,11/3/2026,12.00,0.95,0,-0.84,-4.00,0,8.11
Total,,,,,43.50,3.45,-5.00,-10.29,-4.00,2.00,29.66`;
const GRUBHUB = `Date;Order #;Fulfillment type;Subtotal;Tax;Tip;Restaurant commission;Delivery fee charged to you;Processing fee;Promotion;Net earnings
Nov 4, 2026;5512-01;Delivery;20.00;1.60;3.00;3.00;2.00;1.05;0.00;18.55
Nov 5, 2026;5512-02;Pick-up;15.00;1.20;0.00;2.25;0.00;0.79;1.50;11.66`;

describe("order reports", () => {
  test("one app's rows: each order once, its refund added, its ads apart", () => {
    const r = orders(DOORDASH);
    expect(r.missing).toEqual([]); expect(r.wrong).toEqual([]);
    expect(r.orders.map((o) => [o.ref, o.day, o.sales, taken(o.fees), o.paid])).toEqual([["A100", "2026-11-01", 2400, 600 + 300 + 850, 650], ["A101", "2026-11-01", 104000, 26000, 78000], ["A102", "2026-11-05", 1000, 250 - 125, 875]]);
    expect(r.orders[0]!.fees).toMatchObject({ commission: 600, discount: 300, refund: 850 });
    expect(r.charges).toEqual([{ day: "2026-11-04", what: "Ad fee", amount: 4200 }]);
    expect([r.told, r.fits]).toEqual([3, 3]); expect([r.from, r.to]).toEqual(["2026-11-01", "2026-11-05"]);
  });
  test("headings on the second row, tax and tips inside the payout, a total row", () => {
    const r = orders(UBER);
    expect(r.orders.map((o) => [o.ref, o.kind, o.sales, o.fees.commission, o.fees.discount, o.fees.refund, o.off])).toEqual([["0a-1", "delivery", 3150, 945, 500, 0, 0], ["0a-2", "pickup", 1200, 84, 0, 400, 0]]);
    expect([r.told, r.fits]).toEqual([2, 2]);
  });
  test("semicolons, long dates, and costs written without a minus", () => {
    const r = orders(GRUBHUB);
    expect(r.orders.map((o) => [o.ref, o.day, o.kind, o.fees.commission, o.fees.processing, o.fees.discount, o.off])).toEqual([["5512-01", "2026-11-04", "delivery", 500, 105, 0, 0], ["5512-02", "2026-11-05", "pickup", 225, 79, 150, 0]]);
  });
  test("an order written again for each item is counted once", () => {
    const text = "Order ID,Order Date,Item Name,Sales (excl. tax),Marketplace Fee,Total payout\nA,11/3/2026,Wings,20.00,-6.00,14.00\nA,11/3/2026,Fries,20.00,-6.00,14.00\nB,11/3/2026,Wings,12.00,-3.60,8.40", r = orders(text);
    expect(r.g.repeat).toBe("same"); expect(r.orders.map((o) => o.sales)).toEqual([2000, 1200]);
    expect(takeOrders(csvRows(text), { ...r.g, repeat: "add" }).orders[0]!.sales).toBe(4000);
  });
  test("lists dishes too only when a heading says so and most rows have one", () => {
    const at = (t: string) => alsoItems(csvRows(t)) !== null;
    expect(at("Order ID,Order Date,Item Name,Quantity,Sales,Fee\nA,11/3/2026,Wings,1,20.00,-6.00\nB,11/3/2026,Fries,2,12.00,-3.60")).toBe(true);
    expect(at("Order ID,Date,Description,Subtotal,Commission\nA,2026-06-01,,14.00,-3.50\n,2026-06-08,Sponsored listing,0.00,0.00")).toBe(false);
    expect(at("Order ID,Date,Description,Subtotal,Commission\nA,2026-06-01,Order for Sam,14.00,-3.50\nB,2026-06-02,Order for Kim,14.00,-3.50")).toBe(false);
    expect(at("Order ID,Date,Item Name,Subtotal,Commission\nA,2026-06-01,,14.00,-3.50\nB,2026-06-02,,14.00,-3.50\nC,2026-06-02,Wings,14.00,-3.50")).toBe(false);
  });
  test("says which rows do not add up to the payout", () => { const r = orders("Order ID,Date,Subtotal,Commission,Net payout\nA,2026-11-01,20.00,5.00,15.00\nB,2026-11-01,20.00,5.00,14.00\nC,2026-11-02,10.00,2.50,7.50"); expect(r.orders.map((o) => o.off)).toEqual([0, -100, 0]); expect([r.told, r.fits]).toEqual([3, 2]); });
  test("leaves out a row it cannot read, and says why", () => { const r = orders("Order ID,Date,Subtotal,Commission\nA,soon,20.00,5.00\nB,2026-11-01,twenty,5.00\nC,2026-11-02,10.00,2.50\nD,2026-11-02,10.00,2.50\nE,2026-11-02,10.00,2.50"); expect(r.orders.map((o) => o.ref)).toEqual(["C", "D", "E"]); expect(r.wrong).toEqual([{ row: 2, why: '"soon" is not a full date.' }, { row: 3, why: '"twenty" is not an amount.' }]); });
  test("a fee the app gave back keeps its sign", () => { const r = orders("Order ID,Date,Subtotal,Commission,Net payout\nA,2026-11-01,20.00,-5.00,15.00\nB,2026-11-01,-10.00,2.50,-7.50"); expect(r.orders.map((o) => o.fees.commission)).toEqual([500, -250]); expect(r.fits).toBe(2); });
  test("asks for what it cannot find", () => expect(orders("a,b\n1,2").missing).toEqual(["ref", "day", "sales", "commission"]));
});

describe("reports that overlap", () => {
  const read = (rows: string) => orders(`Transaction type,Order ID,Date,Subtotal,Commission,Error charges,Net total\n${rows}`).events, sale = "Order,A,2026-10-30,20.00,-5.00,0,15.00", refund = "Error charge,A,2026-11-02,0,0,-6.00,-6.00", other = "Order,B,2026-11-01,10.00,-2.50,0,7.50";
  const m = (...b: string[]) => mergeOrders(b.map((x, i) => ({ at: `${i}`, events: read(x) }))).map((o) => [o.ref, o.day, o.sales, taken(o.fees), o.paid]);
  test("a row in two reports counts once", () => expect(m(`${sale}\n${other}`, `${other}\n${sale}\n${refund}`, `${refund}\n${other}`)).toEqual([["A", "2026-10-30", 2000, 1100, 900], ["B", "2026-11-01", 1000, 250, 750]]));
  test("a refund in the next month joins its order, in either order of adding", () => { const want = [["A", "2026-10-30", 2000, 1100, 900]]; expect(m(sale, `${refund}\n${other}`)[0]).toEqual(want[0]); expect(m(`${refund}\n${other}`, sale)[0]).toEqual(want[0]); });
  test("two equal refunds in one report are two refunds", () => expect(m(`${sale}\n${refund}\n${refund}`, refund)[0]).toEqual(["A", "2026-10-30", 2000, 1700, 300]));
  test("a short order number that comes round again is another order", () => expect(m(`${sale}\n${refund}`, "Order,A,2026-12-20,9.00,-2.25,0,6.75")).toEqual([["A", "2026-10-30", 2000, 1100, 900], ["A", "2026-12-20", 900, 225, 675]]));
  test("a corrected sale takes the place of the old one", () => expect(m(sale, "Order,A,2026-10-30,18.00,-4.50,0,13.50\n" + other)[0]).toEqual(["A", "2026-10-30", 1800, 450, 1350]));
});

test("items, by order and in total", () => {
  const rows = csvRows("Order ID,Item Name,Item Quantity,Unit price,Total price\n#A,Wings (10 pc),2,12.00,24.00\nA,Fries,1,4.00,4.00\nA,Napkins,0,0,0\n,Fries,1,4,4\nB,Fries,x,4,4"), g = guess(rows, "items"), r = takeItems(rows, "items", g);
  expect(r.rows.map((x) => [x.ref, x.name, x.qty, x.amount])).toEqual([["A", "Wings (10 pc)", 2, 2400], ["A", "Fries", 1, 400]]); expect(r.wrong).toHaveLength(2);
  const price = csvRows("Order,Item,Qty,Price\nA,Wings,3,12.50"); expect(takeItems(price, "items", guess(price, "items")).rows[0]!.amount).toBe(3750);
  const mix = csvRows("Category,Item name,Quantity sold,Item sales\nMains,Burger,120,\"1,560.00\"\nTotal,,120,\"1,560.00\""), t = takeItems(mix, "totals", guess(mix, "totals")); expect(t).toEqual({ rows: [{ row: 2, ref: "", day: null, name: "Burger", qty: 120, amount: 156000, category: "Mains" }], wrong: [] });
});
test("a menu", () => {
  const rows = csvRows("Dish,Category,In-store price,App price,Food cost,Packaging\nWings,Starters,$12.00,13.50,4.10,.45\nSoup,Starters,6,,,\nwings ,Starters,1,1,1,1\nTea,Drinks,free,,,"), r = takeMenu(rows, guess(rows, "menu"));
  expect(r.rows).toEqual([{ name: "Wings", category: "Starters", store: 1200, app: 1350, food: 410, pack: 45 }, { name: "Soup", category: "Starters", store: 600, app: null, food: null, pack: null }]); expect(r.wrong.map((w) => w.row)).toEqual([4, 5]);
});
test("names", () => {
  expect(plainName("  Crème Brûlée & Co.")).toBe("creme brulee and co");
  const d = [{ id: "1", name: "Wings Combo" }, { id: "2", name: "Veggie Burger" }, { id: "3", name: "Buffalo Wings" }]; expect(nearest("Wings combo (10 pc)", d)[0]).toBe("1"); expect(nearest("Lemonade", d)).toEqual([]);
});
test.each([["2026-11-03T18:22:00Z", "2026-11-03"], ["11/3/2026 6:22 PM", "2026-11-03"], ["11/03/26", "2026-11-03"], ["3 Nov 2026", "2026-11-03"], ["Nov 3, 2026", "2026-11-03"], ["2026-02-30", null], ["18:22", null], ["", null]])("day %s", (a, b) => expect(dayOf(a)).toBe(b));

describe("files", () => {
  test("quotes may hold commas and line breaks", () => expect(csvRows('\uFEFFa,"b, c","d\ne"\r\n"1 ""x""",2,3')).toEqual([["a", "b, c", "d\ne"], ['1 "x"', "2", "3"]]));
  test("too many rows", () => expect(() => csvRows("a\n".repeat(20_100))).toThrow(/20,000 rows/));
  test("a zip holds its comma files and nothing else", () => { const z = zipSync({ "x/orders.csv": strToU8("a,b"), "__MACOSX/orders.csv": strToU8("no"), "run.exe": strToU8("no") }); expect(zipFiles(z).map((f) => f.name)).toEqual(["orders.csv"]); expect(() => zipFiles(strToU8("not a zip"))).toThrow(CannotRead); });
  test("an Excel file shows days and money as the sheet does", () => {
    const x = zipSync({ "xl/worksheets/sheet1.xml": strToU8('<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>Sales</t></is></c></row><row r="2"><c r="A2" s="1"><v>46329.75</v></c><c r="C2" s="2"><v>12.3</v></c></row></sheetData>'), "xl/sharedStrings.xml": strToU8("<sst><si><t>Date</t></si></sst>"), "xl/styles.xml": strToU8('<styleSheet><cellXfs><xf numFmtId="0"/><xf numFmtId="22"/><xf numFmtId="2"/></cellXfs></styleSheet>') });
    expect(xlsxRows(x)).toEqual([["Date", "", "Sales"], ["11/03/2026", "", "12.30"]]); expect(() => xlsxRows(strToU8("no"))).toThrow(CannotRead);
  });
});

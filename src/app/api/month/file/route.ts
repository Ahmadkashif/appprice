import { taken } from "@/engine/types";
import { appName, book, inMonth, pickMonth } from "@/product/books";
import { api } from "@/server/api";
import { csv } from "@/server/export";

const money = (c: number | null) => (c === null ? "not known" : (c / 100).toFixed(2));
export const GET = api(({ ws, req }) => {
  const b = book(ws), m = pickMonth(b, new URL(req.url).searchParams.get("m") ?? ""), rows = m ? inMonth(b, m).dishes : [];
  const text = csv(["Month", "App", "Dish", "Sold", "Sales", "Taken by the app", "Food", "Packaging", "Left", "Fees are"], rows.map((d) => ({ Month: m, App: appName(b, d.app), Dish: d.name, Sold: d.qty, Sales: money(d.sales), "Taken by the app": money(taken(d.fees)), Food: money(d.food), Packaging: money(d.pack + d.bag), Left: money(d.profit), "Fees are": d.exact ? "from its orders" : "the app's average" })));
  return new Response(`\uFEFF${text}`, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="appprice-${m || "empty"}.csv"`, "cache-control": "no-store" } });
});

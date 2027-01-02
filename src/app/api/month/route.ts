import { taken } from "@/engine/types";
import { book, doubts, type FullOrder, inMonth, NONE, pickMonth } from "@/product/books";
import { api } from "@/server/api";

export const GET = api(({ ws, req }) => {
  const b = book(ws), m = pickMonth(b, new URL(req.url).searchParams.get("m") ?? ""), r = m ? inMonth(b, m) : null;
  return { month: m, months: b.months, all: r?.all ?? null, not_confirmed: r ? doubts(b, r.orders.map((o) => o.order as FullOrder)).map(({ app, say }) => ({ app, say })) : [], apps: r ? Object.fromEntries(r.apps) : {}, dishes: r?.dishes.filter((d) => d.dish !== NONE).map((d) => ({ app: d.app, dish: d.dish, name: d.name, qty: d.qty, sales: d.sales, taken: taken(d.fees), food: d.food, pack: d.pack + d.bag, profit: d.profit, exact: d.exact })) ?? [] };
});

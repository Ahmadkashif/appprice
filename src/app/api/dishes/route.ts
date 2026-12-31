import { book, nowAt } from "@/product/books";
import { addDish, DishShape } from "@/product/records";
import { api } from "@/server/api";

export const GET = api(({ ws }) => { const b = book(ws); return { dishes: b.dishes.map((d) => ({ id: d.id, name: d.name, category: d.category, store: d.store, food: d.food, pack: d.pack, prices: d.prices, now: nowAt(b, d).map((n) => ({ app: n.app, price: n.price, left: n.left })) })) }; });
export const POST = api(async ({ ws, body }) => {
  const d = addDish(ws, await body(DishShape));
  ws.record("dish.added", d.name);
  return { dish: { id: d.id, name: d.name } };
});

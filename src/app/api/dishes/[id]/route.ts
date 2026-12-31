import { changeDish, DishChange, type DishRow } from "@/product/records";
import { api } from "@/server/api";

const show = (d: DishRow) => ({ id: d.id, name: d.name, category: d.category, store: d.store, food: d.food, pack: d.pack, recipe: d.recipe && JSON.parse(d.recipe), prices: JSON.parse(d.prices) });
export const GET = api(({ ws, params }) => ({ dish: show(ws.data.get<DishRow>("dish", params.id!, "That dish")) }));
export const PATCH = api(async ({ ws, params, body }) => {
  const before = show(ws.data.get<DishRow>("dish", params.id!, "That dish")), d = show(changeDish(ws, params.id!, await body(DishChange)));
  ws.record("dish.changed", d.name, before, d);
  return { dish: d };
});
export const DELETE = api(({ ws, params }) => { const d = ws.data.remove<DishRow>("dish", params.id!, "That dish"); ws.record("dish.deleted", d.name, show(d)); });

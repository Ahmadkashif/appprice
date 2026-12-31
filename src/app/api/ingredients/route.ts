import { type IngredientRow, ingredients, IngredientShape } from "@/product/records";
import { api } from "@/server/api";
import { Oops } from "@/server/errors";

export const GET = api(({ ws }) => ({ ingredients: ingredients(ws).map(({ id, name, pack, size, unit }) => ({ id, name, pack, size, unit })) }));
export const POST = api(async ({ ws, body }) => {
  const v = await body(IngredientShape), all = ingredients(ws);
  if (all.some((i) => i.name.toLowerCase() === v.name.toLowerCase())) throw new Oops(409, `${v.name} is on your list already.`);
  if (all.length >= 1000) throw new Oops(409, "You can keep up to 1,000 ingredients.");
  const i = ws.data.insert<IngredientRow>("ingredient", v);
  ws.record("ingredient.added", i.name);
  return { ingredient: { id: i.id, name: i.name, pack: i.pack, size: i.size, unit: i.unit } };
});

import { changeIngredient, dropIngredient, type IngredientRow, IngredientShape } from "@/product/records";
import { api } from "@/server/api";

export const PATCH = api(async ({ ws, params, body }) => {
  const old = ws.data.get<IngredientRow>("ingredient", params.id!, "That ingredient"), i = changeIngredient(ws, params.id!, await body(IngredientShape));
  ws.record("ingredient.changed", i.name, { pack: old.pack, size: old.size, unit: old.unit }, { pack: i.pack, size: i.size, unit: i.unit });
  return { ingredient: { id: i.id, name: i.name, pack: i.pack, size: i.size, unit: i.unit } };
});
export const DELETE = api(({ ws, params }) => { const i = dropIngredient(ws, params.id!); ws.record("ingredient.deleted", i.name, { pack: i.pack, size: i.size, unit: i.unit }); });

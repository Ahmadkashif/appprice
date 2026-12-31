/** The food cost of one dish from what goes into it. */
export type Unit = "g" | "kg" | "oz" | "lb" | "ml" | "l" | "fl oz" | "cup" | "tbsp" | "tsp" | "qt" | "gal" | "each";
const TO: Record<Unit, [what: "weight" | "volume" | "count", size: number]> = {
  g: ["weight", 1], kg: ["weight", 1000], oz: ["weight", 28.349523125], lb: ["weight", 453.59237],
  ml: ["volume", 1], l: ["volume", 1000], "fl oz": ["volume", 29.5735295625], cup: ["volume", 236.5882365], tbsp: ["volume", 14.78676478125], tsp: ["volume", 4.92892159375], qt: ["volume", 946.352946], gal: ["volume", 3785.411784],
  each: ["count", 1],
};
export const UNITS = Object.keys(TO) as Unit[];
export const fits = (a: Unit, b: Unit) => TO[a][0] === TO[b][0];
export type Ingredient = { id: string; name: string; /** What one pack costs, in cents, and how much is in it. */ pack: number; size: number; unit: Unit };
export type Use = { ingredient: string; qty: number; unit: Unit };
/** In parts of a cent, or null when the units can't be compared. `waste` is the part of the food that is trimmed or lost, in percent. */
export function useCost(u: Use, i: Ingredient, waste = 0): number | null {
  if (!fits(u.unit, i.unit) || i.size <= 0 || waste >= 100) return null;
  return (i.pack * u.qty * TO[u.unit][1]) / (i.size * TO[i.unit][1]) / (1 - waste / 100);
}
/** Whole cents for one portion, rounded up once at the end, so that a cost is never too low. */
export function recipeCost(uses: Use[], stock: Map<string, Ingredient>, portions = 1, waste = 0): number | null {
  if (!uses.length || portions <= 0) return null;
  let sum = 0;
  for (const u of uses) { const i = stock.get(u.ingredient), c = i ? useCost(u, i, waste) : null; if (c === null) return null; sum += c; }
  return Math.ceil(Math.round((sum / portions) * 1e6) / 1e6);
}

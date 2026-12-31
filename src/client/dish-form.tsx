"use client";
import { useState } from "react";
import { dollars } from "@/engine/money";
import { fits, type Ingredient, recipeCost, type Unit, UNITS, useCost } from "@/engine/recipe";
import type { Recipe } from "@/product/records";
import { money, percent, Pick, plainMoney } from "./bits";
import { Field, Form } from "./form";
import { send } from "./send";

type Given = { id?: string; name: string; category: string; store: number | null; food: number | null; pack: number; prices: Record<string, number>; recipe: Recipe | null };
type Use = { ingredient: string; qty: string; unit: Unit };
const maybe = (t: string | undefined, what: string) => (t?.trim() ? money(t, what) : null);
export const EMPTY: Given = { name: "", category: "", store: null, food: null, pack: 0, prices: {}, recipe: null };

export function DishForm({ dish, apps, stock: given, seen = {}, categories }: { dish: Given; apps: { id: string; name: string }[]; stock: Ingredient[]; seen?: Record<string, number>; categories: string[] }) {
  const [how, setHow] = useState<"one" | "recipe">(dish.recipe ? "recipe" : "one"), [stock, setStock] = useState(given), [uses, setUses] = useState<Use[]>(dish.recipe?.uses.map((u) => ({ ...u, qty: String(u.qty) })) ?? []), [portions, setPortions] = useState(String(dish.recipe?.portions ?? 1)), [waste, setWaste] = useState(String(dish.recipe?.waste ?? 0));
  const byId = new Map(stock.map((i) => [i.id, i])), put = (n: number, x: Partial<Use>) => setUses(uses.map((u, i) => (i === n ? { ...u, ...x } : u))), cost = recipeCost(uses.map((u) => ({ ...u, qty: Number(u.qty) || 0 })), byId, Number(portions) || 0, Number(waste) || 0);
  return (
    <Form button={dish.id ? "Save dish" : "Add dish"} done={() => { if (!dish.id) return; window.location.assign(`/app/dishes/${dish.id}?saved=1`); }} action={async (v) => {
      const recipe = how === "recipe" && uses.length ? { portions: Number(portions), waste: percent(waste || "0", "Waste"), uses: uses.map((u) => { const q = Number(u.qty); if (!(q > 0)) throw new Error(`${byId.get(u.ingredient)?.name ?? "Ingredient"}: say how much is used.`); return { ingredient: u.ingredient, qty: q, unit: u.unit }; }) } : null;
      if (how === "recipe" && !recipe) throw new Error("Add at least one ingredient, or give the food cost as one figure.");
      const body = { name: v.name, category: v.category, store: maybe(v.store, "In-store price"), food: how === "one" ? maybe(v.food, "Food cost") : dish.food, pack: maybe(v.pack, "Packaging") ?? 0, recipe, prices: Object.fromEntries(apps.flatMap((a) => { const p = maybe(v[`price-${a.id}`], `${a.name} price`); return p ? [[a.id, p]] : []; })) };
      if (dish.id) await send(`/api/dishes/${dish.id}`, body, "PATCH");
      else { const r = await send<{ dish: { id: string } }>("/api/dishes", body); window.location.assign(`/app/dishes/${r.dish.id}`); }
    }}>
      <div className="fields"><Field label="Dish" name="name" defaultValue={dish.name} maxLength={200} /><Field label="Category" name="category" defaultValue={dish.category} maxLength={80} required={false} list="categories" /></div><datalist id="categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
      <div className="fields">
        <Field label="In-store price" name="store" defaultValue={plainMoney(dish.store)} inputMode="decimal" required={false} />
        {apps.map((a) => <Field key={a.id} label={`${a.name} price`} name={`price-${a.id}`} defaultValue={plainMoney(dish.prices[a.id])} inputMode="decimal" required={false} hint={!dish.prices[a.id] && seen[a.id] ? `Your orders show ${dollars(seen[a.id]!)}, so we use that.` : undefined} />)}
        <Field label="Packaging for one" name="pack" defaultValue={plainMoney(dish.pack || null)} inputMode="decimal" required={false} hint="Its box, wrap or cup." />
      </div>
      <fieldset><legend className="as-label">What does the food in one cost you?</legend>
        <label className="tick"><input type="radio" name="how" checked={how === "one"} onChange={() => setHow("one")} />One figure</label>
        <label className="tick"><input type="radio" name="how" checked={how === "recipe"} onChange={() => setHow("recipe")} />Work it out from a recipe</label>
      </fieldset>
      {how === "one" ? <Field label="Food cost" name="food" defaultValue={plainMoney(dish.food)} inputMode="decimal" required={false} hint="A fair guess is a good start. Leave it empty if you don't know, and we won't count the dish as free." />
        : <section aria-label="Recipe">
          {uses.map((u, n) => { const i = byId.get(u.ingredient), c = i && useCost({ ...u, qty: Number(u.qty) || 0 }, i, Number(waste) || 0); return (
            <div className="fields" key={n}>
              <Pick label={`Ingredient ${n + 1}`} value={u.ingredient} set={(v) => put(n, { ingredient: v, unit: fits(u.unit, byId.get(v)!.unit) ? u.unit : byId.get(v)!.unit })}>{stock.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Pick>
              <Field label="How much" name={`q-${n}`} value={u.qty} onChange={(e) => put(n, { qty: e.target.value })} inputMode="decimal" />
              <Pick label="Unit" value={u.unit} set={(v) => put(n, { unit: v as Unit })}>{UNITS.filter((x) => i && fits(x, i.unit)).map((x) => <option key={x}>{x}</option>)}</Pick>
              <p><span className="as-label">Cost</span>{c ? dollars(Math.round(c)) : "None yet"}<br /><button type="button" className="plain" aria-label={`Take out ${i?.name ?? "ingredient"}`} onClick={() => setUses(uses.filter((_, x) => x !== n))}>Take out</button></p>
            </div>); })}
          {stock.length > 0 && <p><button type="button" className="quiet" onClick={() => setUses([...uses, { ingredient: stock[0]!.id, qty: "", unit: stock[0]!.unit }])}>Add an ingredient to the recipe</button></p>}
          <NewIngredient open={!stock.length} added={(i) => { setStock([...stock, i]); setUses([...uses, { ingredient: i.id, qty: "", unit: i.unit }]); }} />
          <div className="fields"><Field label="Portions it makes" name="portions" value={portions} onChange={(e) => setPortions(e.target.value)} inputMode="decimal" /><Field label="Trimmed or thrown away, %" name="waste" value={waste} onChange={(e) => setWaste(e.target.value)} inputMode="decimal" required={false} /></div>
          <p role="status"><strong>{cost === null ? "The food cost shows here once the recipe is filled in." : `One portion costs ${dollars(cost)}.`}</strong></p>
        </section>}
    </Form>
  );
}

/** Buttons and boxes of their own, because it sits inside the dish's form. */
function NewIngredient({ added, open }: { added: (i: Ingredient) => void; open: boolean }) {
  const none = { name: "", pack: "", size: "", unit: "lb" as Unit }, [v, setV] = useState(none), [error, setError] = useState("");
  return (
    <details open={open}><summary>New ingredient</summary>
      <div className="fields"><Field label="Name" name="i-name" value={v.name} required={false} onChange={(e) => setV({ ...v, name: e.target.value })} /><Field label="Price of a pack" name="i-pack" value={v.pack} required={false} inputMode="decimal" onChange={(e) => setV({ ...v, pack: e.target.value })} /><Field label="How much is in it" name="i-size" value={v.size} required={false} inputMode="decimal" onChange={(e) => setV({ ...v, size: e.target.value })} /><Pick label="Bought by" value={v.unit} set={(u) => setV({ ...v, unit: u as Unit })}>{UNITS.map((u) => <option key={u}>{u}</option>)}</Pick></div>
      <p role="alert">{error}</p>
      <button type="button" className="quiet" onClick={async () => { setError(""); try { const size = Number(v.size); if (!(size > 0)) throw new Error("Say how much is in the pack."); added((await send<{ ingredient: Ingredient }>("/api/ingredients", { name: v.name, pack: money(v.pack, "Price of a pack"), size, unit: v.unit })).ingredient); setV(none); } catch (e) { setError((e as Error).message); } }}>Save ingredient</button>
    </details>
  );
}

export function IngredientForm({ i }: { i: Ingredient }) {
  const [unit, setUnit] = useState<string>(i.unit);
  return <Form button="Save" action={async (v) => { const size = Number(v.size); if (!(size > 0)) throw new Error("Say how much is in the pack."); await send(`/api/ingredients/${i.id}`, { name: v.name, pack: money(v.pack, "Price of a pack"), size, unit }, "PATCH"); window.location.reload(); }}><div className="fields"><Field label="Name" name="name" defaultValue={i.name} /><Field label="Price of a pack" name="pack" defaultValue={plainMoney(i.pack)} inputMode="decimal" /><Field label="How much is in it" name="size" defaultValue={String(i.size)} inputMode="decimal" /><Pick label="Bought by" value={unit} set={setUnit}>{UNITS.map((u) => <option key={u}>{u}</option>)}</Pick></div></Form>;
}

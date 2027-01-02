import { randomUUID } from "node:crypto";
import { z } from "zod";
import { isDay } from "../engine/dates.ts";
import { asks } from "../engine/read/asks.ts";
import { type Guess, FIELDS, missing, plainName, takeItems, takeOrders } from "../engine/read/columns.ts";
import { openFile, textOf } from "../engine/read/open.ts";
import { CannotRead } from "../engine/read/sheet.ts";
import { fits, type Ingredient, type Unit, UNITS } from "../engine/recipe.ts";
import { FEES } from "../engine/types.ts";
import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import { deleteFile, saveFile } from "../server/files.ts";
import { assertRoom } from "../server/plans.ts";
import type { Scoped } from "../server/scoped.ts";

/** What the functions here need to know about who is asking. */
export type Where = { id: string; data: Scoped; userId: string | null; userName: string };

const Cents = z.number().int("Give an amount such as 12.50.").min(0, "An amount can't be below zero.").max(1_000_000, "That amount is too big.");
const Name = (what: string) => z.string().trim().min(1, `Give the ${what} a name`).max(200);
const Day = z.string().refine(isDay, "Give a full date.");
export const AppId = z.string().regex(/^[a-z0-9-]{1,40}$/, "Choose an app.");
const Pct = z.number().min(0, "A rate can't be below zero.").max(60, "A rate can't be above 60%.");

export const AppShape = z.object({ id: AppId, name: Name("app").max(40), plan: z.string().max(60).default(""), delivery: Pct, pickup: Pct });
export type AppSet = z.infer<typeof AppShape>;
export const ShopShape = z.object({
  bag: Cents, nyc: z.boolean().default(false),
  apps: z.array(AppShape).min(1, "Choose at least one app.").max(8).refine((l) => new Set(l.map((a) => a.id)).size === l.length, "Each app can be there once."),
});
export type Shop = z.infer<typeof ShopShape> & { ready: boolean };
export function shopOf(ws: Pick<Where, "data">): Shop {
  const s = ws.data.list<{ bag: number; nyc: number; apps: string }>("shop")[0];
  return s ? { bag: s.bag, nyc: !!s.nyc, apps: JSON.parse(s.apps) as AppSet[], ready: true } : { bag: 0, nyc: false, apps: [], ready: false };
}
export function saveShop(ws: Where, v: z.infer<typeof ShopShape>) {
  const old = ws.data.list<{ id: string }>("shop")[0];
  return old ? ws.data.update("shop", old.id, v) : ws.data.insert("shop", v);
}
const appOf = (ws: Where, id: string) => { const a = shopOf(ws).apps.find((x) => x.id === id); if (!a) throw new Oops(400, "Choose one of the apps you set up."); return a; };

// Ingredients and dishes

export const IngredientShape = z.object({ name: Name("ingredient"), pack: Cents, size: z.number().positive("Say how much is in the pack.").max(1e6), unit: z.enum(UNITS as [Unit, ...Unit[]]) });
export type IngredientRow = Ingredient & { created_at: string };
export const ingredients = (ws: Pick<Where, "data">) => ws.data.list<IngredientRow>("ingredient", { order: "name", limit: 2000 });
const Free = { recipe: z.object({
  portions: z.number().positive("Say how many portions it makes.").max(10_000), waste: z.number().min(0).max(90, "Waste can be up to 90%."),
  uses: z.array(z.object({ ingredient: z.string(), qty: z.number().positive("Say how much is used.").max(1e6), unit: z.enum(UNITS as [Unit, ...Unit[]]) })).min(1, "Add at least one ingredient.").max(60),
}) };
export type Recipe = z.infer<typeof Free.recipe>;
export const DishShape = z.object({
  name: Name("dish"), category: z.string().trim().max(80).default(""), store: Cents.nullable().default(null), food: Cents.nullable().default(null), pack: Cents.default(0),
  recipe: Free.recipe.nullable().default(null), prices: z.record(AppId, Cents.min(1, "A price must be above zero.")).default({}),
});
// Not .partial(): a missing field there would come back as its default and wipe what is saved.
export const DishChange = z.object({ name: Name("dish"), category: z.string().trim().max(80), store: Cents.nullable(), food: Cents.nullable(), pack: Cents, recipe: Free.recipe.nullable(), prices: z.record(AppId, Cents.min(1, "A price must be above zero.")) }).partial();
export type DishRow = { id: string; name: string; category: string; store: number | null; food: number | null; recipe: string | null; pack: number; prices: string; created_at: string; updated_at: string };
export const dishRows = (ws: Pick<Where, "data">) => ws.data.list<DishRow>("dish", { order: "name", limit: 5000 });

function checkDish(ws: Where, v: z.infer<typeof DishChange>, own?: string) {
  if (v.name !== undefined) { const twin = dishRows(ws).find((d) => d.id !== own && plainName(d.name) === plainName(v.name!)); if (twin) throw new Oops(409, `${twin.name} is on your menu already.`); }
  if (v.recipe) { const stock = new Map(ingredients(ws).map((i) => [i.id, i])); for (const u of v.recipe.uses) { const i = stock.get(u.ingredient); if (!i) throw new Oops(400, "One of the ingredients is not on your list."); if (!fits(u.unit, i.unit)) throw new Oops(400, `${i.name} is bought by the ${i.unit}, so it can't be measured by the ${u.unit}.`); } }
}
export function addDish(ws: Where, v: z.infer<typeof DishShape>) { checkDish(ws, v); assertRoom(ws.id, "dishes"); return ws.data.insert<DishRow>("dish", v); }
export function changeDish(ws: Where, id: string, v: z.infer<typeof DishChange>) { ws.data.get("dish", id, "That dish"); checkDish(ws, v, id); return ws.data.update<DishRow>("dish", id, v, "That dish"); }
export function dropIngredient(ws: Where, id: string) {
  const used = dishRows(ws).filter((d) => d.recipe && (JSON.parse(d.recipe) as Recipe).uses.some((u) => u.ingredient === id));
  if (used.length) throw new Oops(409, `This is in the recipe for ${used[0]!.name}. Take it out there first.`);
  return ws.data.remove<IngredientRow>("ingredient", id, "That ingredient");
}
export function changeIngredient(ws: Where, id: string, v: z.infer<typeof IngredientShape>) {
  const old = ws.data.get<IngredientRow>("ingredient", id, "That ingredient");
  if (!fits(old.unit, v.unit)) { const used = dishRows(ws).find((d) => d.recipe && (JSON.parse(d.recipe) as Recipe).uses.some((u) => u.ingredient === id)); if (used) throw new Oops(409, `The recipe for ${used.name} measures this by ${old.unit}. Keep a unit of the same kind.`); }
  return ws.data.update<IngredientRow>("ingredient", id, v);
}

export const MenuShape = z.object({ app: AppId.nullable().default(null), same: z.array(AppId).max(20).default([]), rows: z.array(z.object({ name: Name("dish"), category: z.string().trim().max(80).default(""), store: Cents.nullable(), app: Cents.nullable(), food: Cents.nullable(), pack: Cents.nullable() })).min(1, "There are no dishes to add.").max(1000, "Add up to 1,000 dishes at a time.") });
/** Adds the dishes that are new and fills in what the list gives for the others. An empty cell never wipes a figure. On the apps in "same" the in-store price is the app price, unless one is known. */
export function addMenu(ws: Where, { app, same, rows }: z.infer<typeof MenuShape>) {
  if (app) appOf(ws, app); for (const a of same) appOf(ws, a);
  const have = new Map(dishRows(ws).map((d) => [plainName(d.name), d])), fresh = new Set(rows.map((r) => plainName(r.name)).filter((n) => !have.has(n)));
  if (fresh.size) assertRoom(ws.id, "dishes", { adding: fresh.size });
  let added = 0, updated = 0;
  db().transaction(() => {
    for (const r of rows) {
      const old = have.get(plainName(r.name)), was = old ? JSON.parse(old.prices) as Record<string, number> : {}, price = { ...(r.store ? Object.fromEntries(same.filter((a) => !was[a]).map((a) => [a, r.store!])) : {}), ...(app && r.app ? { [app]: r.app } : {}) };
      if (!old) { const d = ws.data.insert<DishRow>("dish", { name: r.name, category: r.category, store: r.store, food: r.food, pack: r.pack ?? 0, prices: price }); have.set(plainName(r.name), d); added++; continue; }
      have.set(plainName(r.name), ws.data.update<DishRow>("dish", old.id, { ...(r.category ? { category: r.category } : {}), ...(r.store !== null ? { store: r.store } : {}), ...(r.food !== null ? { food: r.food } : {}), ...(r.pack !== null ? { pack: r.pack } : {}), prices: { ...was, ...price } })); updated++;
    }
  })();
  return { added, updated };
}

// Reports

const F = FIELDS.orders.concat(FIELDS.items, FIELDS.totals).map((f) => f.field) as [string, ...string[]];
export const ReportShape = z.object({ app: AppId, kind: z.enum(["orders", "items", "totals"]), sheet: z.string().max(300).default(""), from: z.string().default(""), to: z.string().default(""), guess: z.object({ head: z.number().int().min(-1).max(20_050), columns: z.array(z.enum(F).nullable()).max(120), repeat: z.enum(["add", "same"]), settled: z.array(z.number().int().min(0).max(120)).max(121).optional(), unit: z.record(z.string().regex(/^\d{1,3}$/), z.enum(["money", "share"])).optional(), tax: z.enum(["in", "out"]).optional(), taxRate: z.number().positive("Give a sales tax rate above zero.").max(20, "Give a sales tax rate up to 20%.").optional() }) });
export type Counts = { orders: number; rows: number; charges: number; wrong: { row: number; why: string }[]; wrongs: number; told: number; fits: number; /** Columns with money that somebody chose to leave out. */ left?: string[] };
export type ReportRow = { id: string; app: string; kind: "orders" | "items" | "totals"; file_id: string | null; file_name: string; file_hash: string; from_day: string; to_day: string; counts: string; added_by: string; created_at: string };

/** Reads the report again on this side, with the columns the person agreed to, and saves its rows and the file together. */
export async function addReport(ws: Where, given: { name: string; bytes: Uint8Array }, v: z.infer<typeof ReportShape>): Promise<ReportRow> {
  appOf(ws, v.app);
  let sheets;
  try { sheets = openFile(given.bytes, given.name); } catch (e) { throw e instanceof CannotRead ? new Oops(422, e.message, "cannot_read") : e; }
  const sheet = sheets.find((s) => s.name === v.sheet) ?? sheets[0], guess = v.guess as Guess;
  if (!sheet) throw new Oops(422, "There is nothing in this file.", "cannot_read");
  const need = missing(v.kind, guess.columns);
  if (need.length) throw new Oops(422, `Choose the column for: ${need.map((f) => f.label.toLowerCase()).join(", ")}.`, "columns");
  const open = v.kind === "orders" ? asks(sheet.rows, guess) : [];
  if (open.length) throw new Oops(422, `Answer this first: ${[...new Set(open.map((a) => (a.kind === "column" ? `what is "${a.name || `column ${a.at + 1}`}"?` : a.kind === "unit" ? `is "${a.name}" in dollars or a share of the sales?` : a.why === "rate" ? "what is your sales tax rate?" : `is the sales tax inside "${a.name}"?`)))].join(" ")}`, "columns");
  const o = v.kind === "orders" ? takeOrders(sheet.rows, guess) : null, i = v.kind === "orders" ? null : takeItems(sheet.rows, v.kind, guess);
  if (o ? !o.events.length && !o.charges.length : !i!.rows.length) throw new Oops(422, "No rows could be read with these columns. Check the choice above each column.", "columns");
  const days = v.kind === "totals" ? [v.from, v.to] : o ? [o.from, o.to] : [i!.rows.map((r) => r.day).filter(Boolean).sort()[0] ?? "", i!.rows.map((r) => r.day).filter(Boolean).sort().at(-1) ?? ""];
  if (v.kind === "totals" && !(isDay(v.from) && isDay(v.to) && v.from <= v.to)) throw new Oops(422, "Say which days this report covers.", "days");
  const mark = sheets.length > 1 ? `:${sheet.name}` : "", plain = sheets.length === 1 && !(given.bytes[0] === 0x50 && given.bytes[1] === 0x4b), bytes = plain ? new TextEncoder().encode(textOf(given.bytes)) : given.bytes;
  const file = await saveFile(ws.id, ws.userId, { name: given.name, bytes });
  try {
    const twin = ws.data.list<ReportRow>("report", { where: { app: v.app, kind: v.kind, file_hash: file.sha256 + mark } })[0];
    if (twin) throw new Oops(409, `This report is here already, added as "${twin.file_name}". Nothing was counted twice.`, "same_file");
    const wrong = (o ?? i)!.wrong, counts: Counts = { orders: o ? o.orders.length : v.kind === "items" ? new Set(i!.rows.map((r) => r.ref.toLowerCase())).size : 0, rows: o ? o.events.length : i!.rows.length, charges: o?.charges.length ?? 0, wrong: wrong.slice(0, 20), wrongs: wrong.length, told: o?.told ?? 0, fits: o?.fits ?? 0, ...(o && guess.settled?.length ? { left: guess.settled.filter((c) => !guess.columns[c]).map((c) => sheet.rows[guess.head]?.[c]?.trim().slice(0, 80) || `Column ${c + 1}`) } : {}) };
    return db().transaction(() => {
      const r = ws.data.insert<ReportRow>("report", { app: v.app, kind: v.kind, file_id: file.id, file_name: sheets.length > 1 ? `${given.name}, ${sheet.name}`.slice(0, 300) : given.name, file_hash: file.sha256 + mark, from_day: days[0], to_day: days[1], counts, added_by: ws.userName });
      if (o) {
        const e = db().prepare(`insert into order_event (id, workspace_id, report_id, app, ref, day, kind, what, sales, ${FEES.join(", ")}, paid, tax, tip) values (${"?, ".repeat(17)}?)`), c = db().prepare("insert into charge (id, workspace_id, report_id, app, day, what, amount) values (?, ?, ?, ?, ?, ?, ?)");
        for (const x of o.events) e.run(randomUUID(), ws.id, r.id, v.app, x.ref, x.day, x.kind, x.what, x.sales, ...FEES.map((f) => x.fees[f]), x.paid, x.tax, x.tip);
        for (const x of o.charges) c.run(randomUUID(), ws.id, r.id, v.app, x.day, x.what, x.amount);
      } else if (v.kind === "items") {
        const l = db().prepare("insert into order_line (id, workspace_id, report_id, app, ref, day, name, qty, amount) values (?, ?, ?, ?, ?, ?, ?, ?, ?)");
        for (const x of i!.rows) l.run(randomUUID(), ws.id, r.id, v.app, x.ref, x.day, x.name, x.qty, x.amount);
      } else {
        const l = db().prepare("insert into item_total (id, workspace_id, report_id, name, qty, amount) values (?, ?, ?, ?, ?, ?)");
        for (const x of i!.rows) l.run(randomUUID(), ws.id, r.id, x.name, x.qty, x.amount ?? 0);
      }
      return r;
    })();
  } catch (e) { deleteFile(ws.id, file.id); throw e; }
}
export function dropReport(ws: Where, id: string) {
  const r = ws.data.remove<ReportRow>("report", id, "That report");
  if (r.file_id) try { deleteFile(ws.id, r.file_id); } catch { /* It is gone already. */ }
  return r;
}

// Names the apps use

export const NamesShape = z.object({ set: z.array(z.object({ name: Name("item"), dish: z.string().max(80).nullable() })).min(1).max(1000) });
/** Says which dish a name means: a dish, "new" for a dish of its own, "none" for something that costs nothing, null to take it back. */
export function setNames(ws: Where, set: z.infer<typeof NamesShape>["set"], price: (name: string) => { app: string; price: number }[] = () => []) {
  const have = new Set(dishRows(ws).map((d) => plainName(d.name))), fresh = new Set(set.filter((s) => s.dish === "new").map((s) => plainName(s.name)).filter((n) => !have.has(n)));
  if (fresh.size) assertRoom(ws.id, "dishes", { adding: fresh.size });
  db().transaction(() => {
    for (const s of set) {
      const plain = plainName(s.name);
      db().prepare("delete from item_name where workspace_id = ? and plain = ?").run(ws.id, plain);
      if (s.dish === "new") { if (!have.has(plain)) { ws.data.insert("dish", { name: s.name, prices: Object.fromEntries(price(s.name).map((p) => [p.app, p.price])) }); have.add(plain); } }
      else if (s.dish) { if (s.dish !== "none") ws.data.get("dish", s.dish, "That dish"); ws.data.insert("item_name", { name: s.name, plain, dish_id: s.dish === "none" ? null : s.dish }); }
    }
  })();
}

// Offers and combos

const Offer = z.object({ name: Name("offer"), kind: z.enum(["off", "free"]), app: AppId, from_day: Day, to_day: Day, dishes: z.array(z.string()).max(200) });
export const OfferShape = Offer.refine((o) => o.from_day <= o.to_day, "The last day is before the first.").refine((o) => o.kind === "off" || o.dishes.length > 0, "Choose the item you give free.");
export type OfferRow = Omit<z.infer<typeof Offer>, "dishes"> & { id: string; dishes: string };
export function saveOffer(ws: Where, v: z.infer<typeof OfferShape>, id?: string) { appOf(ws, v.app); for (const d of v.dishes) ws.data.get("dish", d, "One of the dishes"); return id ? ws.data.update<OfferRow>("offer", id, v, "That offer") : ws.data.insert<OfferRow>("offer", v); }

export const BundleShape = z.object({ name: Name("combo"), app: AppId, dishes: z.array(z.string()).min(2, "Choose at least two dishes.").max(8), price: Cents.min(1, "Give the combo a price.") });
export type BundleRow = { id: string; name: string; app: string; dishes: string; price: number; added_by: string };
export function saveBundle(ws: Where, v: z.infer<typeof BundleShape>, id?: string) { appOf(ws, v.app); for (const d of v.dishes) ws.data.get("dish", d, "One of the dishes"); return id ? ws.data.update<BundleRow>("bundle", id, v, "That combo") : ws.data.insert<BundleRow>("bundle", { ...v, added_by: ws.userName }); }

/** What the history keeps of an offer or a combo that is changed or deleted. */
export const offerLog = (o: OfferRow) => ({ name: o.name, kind: o.kind, app: o.app, from_day: o.from_day, to_day: o.to_day, dishes: JSON.parse(o.dishes) as string[] });
export const comboLog = (c: BundleRow) => ({ name: c.name, app: c.app, price: c.price, dishes: JSON.parse(c.dishes) as string[], added_by: c.added_by });

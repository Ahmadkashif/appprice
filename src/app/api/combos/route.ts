import { book, comboSum, pairs } from "@/product/books";
import { type BundleRow, BundleShape, saveBundle } from "@/product/records";
import { api } from "@/server/api";

export const GET = api(({ ws }) => { const b = book(ws); return { combos: ws.data.list<BundleRow>("bundle").map((c) => { const dishes = JSON.parse(c.dishes) as string[]; return { id: c.id, name: c.name, app: c.app, dishes, price: c.price, sum: comboSum(b, { app: c.app, price: c.price, dishes }) }; }), pairs: pairs(b) }; });
export const POST = api(async ({ ws, body }) => { const c = saveBundle(ws, await body(BundleShape)); ws.record("combo.added", c.name); return { combo: { id: c.id, name: c.name } }; });

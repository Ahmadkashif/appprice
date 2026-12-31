import { plainName } from "@/engine/read/columns";
import { book } from "@/product/books";
import { NamesShape, setNames } from "@/product/records";
import { api } from "@/server/api";

export const GET = api(({ ws }) => { const b = book(ws); return { unknown: b.unknown, names: b.names }; });
export const POST = api(async ({ ws, body }) => {
  const { set } = await body(NamesShape), b = book(ws);
  // A dish made from a name starts with the price the app's own orders show for it.
  const price = (name: string) => { const p = plainName(name), out = new Map<string, number>(); for (const o of b.orders) if (o.kind === "delivery" && !out.has(o.app)) { const l = o.lines.find((x) => x.amount && plainName(x.name) === p); if (l) out.set(o.app, Math.round(l.amount! / l.qty)); } return [...out].map(([app, price]) => ({ app, price })); };
  setNames(ws, set, price);
  ws.record("names.matched", set.length === 1 ? set[0]!.name : `${set.length} names`);
  return { left: book(ws).unknown.length };
});

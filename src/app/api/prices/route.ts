import { book, type ListRow } from "@/product/books";
import { makeList, PlanShape } from "@/product/lists";
import { api } from "@/server/api";

export const GET = api(({ ws }) => ({ lists: ws.data.list<ListRow>("price_list", { desc: true }).map(({ id, name, app, state, approved_by, live_on, created_at }) => ({ id, name, app, state, approved_by, live_on, created_at })) }));
export const POST = api(async ({ ws, body }) => { const l = makeList(ws, book(ws), await body(PlanShape)); ws.record("prices.made", l.name); return { list: { id: l.id, name: l.name } }; });

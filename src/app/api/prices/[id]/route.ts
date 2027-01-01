import { type ListRow } from "@/product/books";
import { assertCanDelete } from "@/product/finished";
import { APPROVED, changeList, getList, ListChange } from "@/product/lists";
import { today } from "@/server/zone";
import { api } from "@/server/api";

const SAY = { lines: "prices.changed", name: "prices.renamed", approve: "prices.approved", reopen: "prices.reopened", live: "prices.live", "not live": "prices.not_live" } as const;
export const GET = api(({ ws, params }) => { const { list, lines } = getList(ws, params.id!), bare = <T extends object>(x: T) => ({ ...x, workspace_id: undefined }); return { list: bare(list), lines: lines.map(bare) }; });
export const PATCH = api(async ({ ws, params, body }) => {
  const { list: old } = getList(ws, params.id!);
  const v = await body(ListChange), l = changeList(ws, params.id!, v, today(ws));
  ws.record(SAY[v.do], l.name, v.do === "name" ? { name: old.name } : v.do === "not live" ? { live_on: old.live_on } : v.do === "reopen" ? { approved_by: old.approved_by, approved_at: old.approved_at } : undefined, v.do === "lines" ? undefined : v);
  return { state: l.state, live_on: l.live_on };
});
export const DELETE = api(({ ws, params }) => { const l = ws.data.get<ListRow>("price_list", params.id!, "That price list"); assertCanDelete(ws, l, APPROVED); ws.data.remove("price_list", l.id); ws.record("prices.deleted", l.name); });

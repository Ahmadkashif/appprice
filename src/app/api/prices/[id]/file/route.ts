import { sure } from "@/engine/check";
import { book, listCheck } from "@/product/books";
import { getList } from "@/product/lists";
import { api } from "@/server/api";
import { csv } from "@/server/export";

const money = (c: number) => (c / 100).toFixed(2);
/** The ticked dishes with their new prices, to type or load into the app. */
export const GET = api(({ ws, params }) => {
  const { list, lines } = getList(ws, params.id!), name = list.name.replace(/[^\w -]/g, "").trim().replace(/\s+/g, "-").toLowerCase() || "prices";
  const unsure = sure(listCheck(book(ws), list)) ? "" : ", fees not confirmed by payouts";
  const text = csv(["Item", "Old price", "New price", "State"], lines.filter((l) => l.ticked && l.chosen !== l.now).map((l) => ({ Item: l.name, "Old price": money(l.now), "New price": money(l.chosen), State: (list.state === "approved" ? `Approved by ${list.approved_by}` : "Draft, not approved") + unsure })));
  return new Response(`\uFEFF${text}`, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${name}.csv"`, "cache-control": "no-store" } });
});

import { z } from "zod";
import { sure } from "../engine/check.ts";
import { isDay } from "../engine/dates.ts";
import type { Ending } from "../engine/price.ts";
import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import { type Book, book, ENDINGS, listCheck, type LineRow, type ListRow, planPrices } from "./books.ts";
import { AppId, type DishRow, type Where } from "./records.ts";

const Cents = z.number().int().min(1, "A price must be above zero.").max(1_000_000, "That price is too high.");
export const PlanShape = z.object({
  name: z.string().trim().max(120).default(""), app: AppId, limit: z.number().int().min(0).max(100, "The limit can be up to 100% above the in-store price."), ending: z.enum(Object.keys(ENDINGS) as [Ending, ...Ending[]]), offers: z.boolean().default(false),
  goal: z.discriminatedUnion("kind", [z.object({ kind: z.literal("same") }), z.object({ kind: z.literal("share"), pct: z.number().min(1, "Give a share from 1 to 70%.").max(70, "Give a share from 1 to 70%.") }), z.object({ kind: z.literal("least"), cents: Cents })]),
});
export function makeList(ws: Where, b: Book, p: z.infer<typeof PlanShape>): ListRow {
  if (!b.shop.apps.some((a) => a.id === p.app)) throw new Oops(400, "Choose one of the apps you set up.");
  const r = planPrices(b, p);
  if (!r.lines.length) throw new Oops(422, "No dish has all three yet: an app price, an in-store price and a food cost. Fill those in first.");
  return db().transaction(() => {
    const l = ws.data.insert<ListRow>("price_list", { name: p.name || "New prices", app: p.app, goal: p.goal, limit_pct: p.limit, ending: p.ending, rates: r.rates });
    r.lines.forEach((x, i) => ws.data.insert("price_line", { ...x, list_id: l.id, position: i }));
    return l;
  })();
}
export const getList = (ws: Pick<Where, "data">, id: string) => ({ list: ws.data.get<ListRow>("price_list", id, "That price list"), lines: ws.data.list<LineRow>("price_line", { where: { list_id: id }, order: "position", limit: 5000 }) });

/** Why only an owner can delete a list. */
export const APPROVED = "This price list was approved.";
export const ListChange = z.discriminatedUnion("do", [
  z.object({ do: z.literal("lines"), lines: z.array(z.object({ id: z.string(), chosen: Cents, ticked: z.boolean() })).min(1).max(5000) }),
  z.object({ do: z.literal("name"), name: z.string().trim().min(1, "Give the list a name").max(120) }),
  z.object({ do: z.literal("approve"), /** Said by the person when the payouts don't confirm the fees. */ anyway: z.boolean().optional() }), z.object({ do: z.literal("reopen") }),
  z.object({ do: z.literal("live"), day: z.string().refine(isDay, "Give a full date.") }), z.object({ do: z.literal("not live") }),
]);
const only = (ok: boolean, why: string) => { if (!ok) throw new Oops(409, why); };
/** Every step is taken by a named person, and nothing here reaches an app. */
export function changeList(ws: Where, id: string, v: z.infer<typeof ListChange>, today: string) {
  const { list, lines } = getList(ws, id), set = (x: object) => ws.data.update<ListRow>("price_list", id, { ...x }), dishes = (price: (l: LineRow) => number, when: (l: LineRow, d: DishRow) => boolean) => {
    for (const l of lines) if (l.ticked && l.dish_id && l.chosen !== l.now) { const d = ws.data.find<DishRow>("dish", l.dish_id); if (d && when(l, d)) ws.data.update("dish", d.id, { prices: { ...JSON.parse(d.prices), [list.app]: price(l) } }); }
  };
  return db().transaction(() => {
    switch (v.do) {
      case "name": return set({ name: v.name });
      case "lines": only(list.state === "draft", "This list is approved. Open it again to change a price."); for (const l of v.lines) { if (!lines.some((x) => x.id === l.id)) throw new Oops(404, "That line was not found."); ws.data.update("price_line", l.id, { chosen: l.chosen, ticked: l.ticked }); } return list;
      case "approve": only(list.state === "draft", "This list is approved already."); only(lines.some((l) => l.ticked && l.chosen !== l.now), "No ticked dish has a new price. Tick at least one."); only(v.anyway || sure(listCheck(book(ws), list)), "The payouts don't confirm the fees behind these prices. Check them first, or say that you want the prices anyway."); return set({ state: "approved", approved_by: ws.userName, approved_at: new Date().toISOString() });
      case "reopen": only(list.state === "approved" && !list.live_on, list.live_on ? "These prices are in the app. Take that back first." : "This list is open."); ws.data.insert("approved_prices", { list_id: id, approved_by: list.approved_by, approved_at: list.approved_at ?? "", opened_by: ws.userName, lines: lines.filter((l) => l.ticked && l.chosen !== l.now).map(({ name, now, chosen }) => ({ name, now, chosen })) }); return set({ state: "draft", approved_by: "", approved_at: null });
      case "live": only(list.state === "approved", "Approve the list first."); only(!list.live_on, "These prices are marked as in the app already."); only(v.day <= today, "Give the day they went in, not a day to come."); dishes((l) => l.chosen, () => true); return set({ live_on: v.day });
      case "not live": only(!!list.live_on, "These prices are not marked as in the app."); dishes((l) => l.now, (l, d) => JSON.parse(d.prices)[list.app] === l.chosen); return set({ live_on: null });
    }
  })();
}

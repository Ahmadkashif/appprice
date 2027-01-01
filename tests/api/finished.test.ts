import { readFileSync } from "node:fs";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { db } from "@/server/db";
import { scoped } from "@/server/scoped";
import { join, type Person, signUp } from "./helpers";
import { filled } from "./made";

let reader: Person;
vi.mock("@/server/page", () => ({ pageWorkspace: async () => ({ id: reader.ws, name: "Workshop", role: "owner", userId: reader.userId, userName: "Lee", sample: false, data: scoped(reader.ws) }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {} }), notFound() { throw new Error("not found"); } }));
afterEach(() => { vi.useRealTimers(); });
const team = async () => { const o = await signUp(); return { o, m: await join(o) }; };
const day = () => new Date(Date.now() - 864e5).toISOString().slice(0, 10);
/** A list with a new price for each dish, as a draft. */
async function list(p: Person, up = 200) {
  const { id } = (await p.ok("POST", "/api/prices", { name: "Fall prices", app: "doordash", limit: 40, ending: "99", goal: { kind: "same" } })).list as { id: string }, url = `/api/prices/${id}`, { lines } = await p.ok("GET", url) as { lines: { id: string; name: string; now: number }[] };
  await p.ok("PATCH", url, { do: "lines", lines: lines.map(l => ({ id: l.id, chosen: l.now + up, ticked: true })) }); return { id, url, lines };
}
const step = (p: Person, url: string, what: string, more: object = {}) => p.ok("PATCH", url, { do: what, ...more });
async function refused(m: Person, url: string) { const r = await m.call("DELETE", url); expect([r.status, (await r.json()).error]).toEqual([403, expect.stringMatching(/^This price list was approved\. Only an owner can delete it\. Ask person\d+\.$/)]); }
const log = (p: Person, action: string) => JSON.parse((db().prepare("select before from audit where workspace_id = ? and action = ? order by id desc").get(p.ws, action) as { before: string }).before ?? "null");

test("a member can delete a list nobody approved", async () => {
  const { o, m } = await team(); await filled(o); await m.ok("DELETE", (await list(m)).url);
});
test("an approved list can only be deleted by an owner, also after it was live and opened again", async () => {
  const { o, m } = await team(); await filled(o); const l = await list(m); await step(m, l.url, "approve"); await refused(m, l.url); await step(m, l.url, "live", { day: day() }); await refused(m, l.url);
  await step(m, l.url, "not live"); expect(log(m, "prices.not_live")).toEqual({ live_on: day() }); await step(m, l.url, "reopen"); await refused(m, l.url); await o.ok("DELETE", l.url);
});
test("the approved prices stay, with who and when, when the list is opened and changed", async () => {
  const { o, m } = await team(); await filled(o); const l = await list(m); await step(o, l.url, "approve"); const { approved_at } = (await m.ok("GET", l.url)).list; await step(m, l.url, "reopen");
  await step(m, l.url, "lines", { lines: l.lines.map(x => ({ id: x.id, chosen: 9999, ticked: false })) }); const kept = db().prepare("select approved_by, approved_at, opened_by, lines from approved_prices where list_id = ?").all(l.id) as { lines: string }[];
  expect(kept.map(k => ({ ...k, lines: JSON.parse(k.lines) }))).toEqual([{ approved_by: o.email.split("@")[0], approved_at, opened_by: m.email.split("@")[0], lines: l.lines.map(x => ({ name: x.name, now: x.now, chosen: x.now + 200 })) }]);
});
test("the history keeps an offer, a combo, an ingredient, a report and a list's name as they were", async () => {
  const { o, m } = await team(), { wings, fries } = await filled(o);
  const offer = (await m.ok("POST", "/api/offers", { name: "Wings week", kind: "off", app: "doordash", from_day: "2026-11-01", to_day: "2026-11-07", dishes: [wings] })).offer.id, url = `/api/offers/${offer}`; await m.ok("PUT", url, { name: "Other", kind: "off", app: "doordash", from_day: "2026-11-02", to_day: "2026-11-03", dishes: [] }); expect(log(m, "offer.changed")).toMatchObject({ name: "Wings week", from_day: "2026-11-01", dishes: [wings] }); await m.ok("DELETE", url); expect(log(m, "offer.deleted")).toMatchObject({ name: "Other", to_day: "2026-11-03" });
  const combo = `/api/combos/${(await m.ok("POST", "/api/combos", { name: "Pair", app: "doordash", dishes: [wings, fries], price: 1700 })).combo.id}`; await m.ok("PUT", combo, { name: "Pair", app: "doordash", dishes: [wings, wings], price: 2500 }); expect(log(m, "combo.changed")).toMatchObject({ price: 1700, dishes: [wings, fries] }); await m.ok("DELETE", combo); expect(log(m, "combo.deleted")).toMatchObject({ price: 2500 });
  const oil = (await m.ok("POST", "/api/ingredients", { name: "Oil", pack: 2000, size: 5, unit: "lb" })).ingredient.id; await m.ok("DELETE", `/api/ingredients/${oil}`); expect(log(m, "ingredient.deleted")).toMatchObject({ pack: 2000, size: 5 });
  const report = (db().prepare("select id from report where workspace_id = ? and kind = 'orders'").get(o.ws) as { id: string }).id; await m.ok("DELETE", `/api/reports/${report}`); expect(log(m, "report.deleted")).toMatchObject({ app: "doordash", kind: "orders", from_day: "2026-11-02", added_by: o.email.split("@")[0] });
  const l = await list(m); await step(m, l.url, "name", { name: "Winter" }); expect(log(m, "prices.renamed")).toEqual({ name: "Fall prices" });
});
test("lists from before this change get the mark too", async () => {
  const { o, m } = await team(); await filled(o); const done = await list(m), free = await list(m); await step(m, done.url, "approve");
  const d = db(); for (const t of ["price_list_approved", "price_list_added"]) d.exec(`drop trigger ${t}`); d.exec("drop table approved_prices; alter table price_list drop column finished_at"); d.exec(readFileSync("migrations/0101_finished.sql", "utf8")); await refused(m, done.url); await m.ok("DELETE", free.url);
});
test("the page gives the day of an earlier approval in the workspace's own time zone", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-15T01:00:00Z") }); const { o } = await team(); reader = o; await filled(o); await o.ok("PUT", "/api/workspace/zone", { zone: "America/New_York" }); const l = await list(o); await step(o, l.url, "approve"); await step(o, l.url, "reopen");
  // The database stamps this row with the real clock, so give it the same evening.
  db().prepare("update approved_prices set created_at = '2027-01-15T01:05:00.000Z' where list_id = ?").run(l.id);
  const html = renderToStaticMarkup(await ((await import("@/app/app/prices/[id]/page")).default as unknown as (x: object) => Promise<ReactElement>)({ params: Promise.resolve({ id: l.id }) }));
  expect(html).toMatch(/Approved before, by person\d+ on Jan 14, 2027/); expect(html).toContain("opened the list again on Jan 14, 2027."); expect(html).not.toContain("Jan 15");
});

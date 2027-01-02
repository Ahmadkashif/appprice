import type { Metadata } from "next";
import Link from "next/link";
import { PlanForm } from "@/client/prices";
import { sure } from "@/engine/check";
import { appName, book, goalWords, listCheck, type LineRow, type ListRow, rateDoubts, rateOf } from "@/product/books";
import { nice, plural, usd } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { Doubt, Start } from "../parts";

export const metadata: Metadata = { title: "New prices" };
export default async function Page() {
  const ws = await pageWorkspace(), b = book(ws);
  if (!b.shop.ready || !b.dishes.length) return <><h1>New prices</h1><Start b={b} /></>;
  const lists = ws.data.list<ListRow>("price_list", { desc: true });
  return (
    <>
      <h1>New prices</h1><p>Say what a dish should leave you, and get a price for each one. You change and approve them, then put them in the app yourself.</p>
      {lists.length > 0 && <section className="sheet" aria-labelledby="have"><h2 id="have">Your price lists</h2><ul className="next">{lists.map((l) => { const n = ws.data.list<LineRow>("price_line", { where: { list_id: l.id }, order: "position", limit: 5000 }).filter((x) => x.ticked && x.chosen !== x.now).length; return <li key={l.id}><span><Link href={`/app/prices/${l.id}`}>{l.name}</Link><br /><small>{appName(b, l.app)}, {plural(n, "new price")}. {goalWords(JSON.parse(l.goal), usd)}.{!sure(listCheck(b, l)) && " Fees not confirmed by payouts."}</small></span><span className={`tag ${l.live_on ? "better" : l.state === "approved" ? "" : "soon"}`} style={{ flex: "none" }}>{l.live_on ? `In the app since ${nice(l.live_on)}` : l.state === "approved" ? "Approved" : "Draft"}</span></li>; })}</ul></section>}
      <section className="sheet" aria-labelledby="new"><h2 id="new">Work out a new list</h2><Doubt list={rateDoubts(b)}>Prices worked out from these orders may be too low. <Link href="/app/reports">Check the reports</Link></Doubt><PlanForm apps={b.shop.apps.map((a) => ({ id: a.id, name: a.name, offers: rateOf(b, a.id).offers }))} /></section>
    </>
  );
}

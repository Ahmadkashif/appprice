import type { Metadata } from "next";
import Link from "next/link";
import { Do } from "@/client/account-forms";
import { ReportImport } from "@/client/report-import";
import { appName, book, doubts, over } from "@/product/books";
import type { Counts } from "@/product/records";
import { nice, plural } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { Doubt, one, Start, Steps } from "../parts";
import { dayOf } from "@/server/zone";

export const metadata: Metadata = { title: "Reports" };
const KIND = { orders: "Orders and fees", items: "Items in orders", totals: "Item totals" };
export default async function Page({ searchParams }: PageProps<"/app/reports">) {
  const v = await searchParams, ws = await pageWorkspace(), b = book(ws);
  if (!b.shop.ready) return <><h1>Reports</h1><Start b={b} /></>;
  const unused = new Map(b.totals.length ? over(b, "0000", "9999").unused.map((u) => [u.totals.id, u.why]) : []);
  const unsure = doubts(b, b.orders);
  return (
    <>
      <h1>Reports</h1>
      {v.added && <div className={unsure.length ? "note" : "note good"} role="status"><p>Added. <Link href="/app">See the month</Link></p></div>}
      {v.added && <Doubt list={unsure} />}
      {v.added && <Steps b={b} />}
      <h2>Add a report</h2><ReportImport shop={b.shop.apps.map(({ id, name }) => ({ id, name }))} first={one(v.app)} />
      {b.reports.length > 0 && <section className="sheet" aria-labelledby="have"><h2 id="have">Added so far</h2><table className="stack"><thead><tr><th scope="col">Report</th><th scope="col">Days</th><th scope="col">What was in it</th><th scope="col"><span className="hide">Change</span></th></tr></thead><tbody>{b.reports.map((r) => { const c = JSON.parse(r.counts) as Counts; return (
        <tr key={r.id}><th scope="row">{appName(b, r.app)}, {KIND[r.kind].toLowerCase()}<br /><small>{r.file_id ? <a href={`/api/files/${r.file_id}`} download>{r.file_name}</a> : r.file_name}. Added by {r.added_by}, {nice(dayOf(ws, r.created_at))}</small></th><td data-l="Days" className="days">{r.from_day ? <span>{nice(r.from_day)}{" "}<br />to {nice(r.to_day)}</span> : ""}</td>
          <td>{r.kind === "orders" ? `${plural(c.orders, "order")}${c.charges ? ` and ${plural(c.charges, "other charge")}` : ""}` : r.kind === "items" ? `${plural(c.rows, "item row")} in ${plural(c.orders, "order")}` : plural(c.rows, "item")}{c.told > 0 && <small>Payout matches on {c.fits.toLocaleString("en-US")} of {c.told.toLocaleString("en-US")}</small>}{r.kind === "orders" && !c.told && c.orders > 0 && <small>No payout in it to check against</small>}{c.left && c.left.length > 0 && <small>Left out by choice: {c.left.join(", ")}</small>}{c.wrongs > 0 && <details><summary>{plural(c.wrongs, "row")} left out</summary><ul>{c.wrong.map((w) => <li key={w.row}>Row {w.row}: {w.why}</li>)}</ul></details>}{unused.has(r.id) && <small className="loses">Not used: {unused.get(r.id)}</small>}</td>
          <td><Do path={`/api/reports/${r.id}`} method="DELETE" confirm={`Remove ${r.file_name} and its rows?`}>Remove</Do></td></tr>); })}</tbody></table></section>}
    </>
  );
}

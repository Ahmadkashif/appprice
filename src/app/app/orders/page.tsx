import type { Metadata } from "next";
import Link from "next/link";
import { appIds, appName, book, over } from "@/product/books";
import { monthName, nice, plural, usd } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { Amount, Filters, one, Pages, query, Start } from "../parts";

export const metadata: Metadata = { title: "Orders" };
const EACH = 50;
export default async function Page({ searchParams }: PageProps<"/app/orders">) {
  const v = await searchParams, b = book(await pageWorkspace());
  if (!b.orders.length) return <><h1>Orders</h1><Start b={b} /></>;
  const show = one(v.show), app = one(v.app), m = one(v.m), q = one(v.q).trim(), ids = appIds(b), r = over(b, m ? `${m}-01` : "0000", m ? `${m}-31` : "9999", (o) => (!app || o.app === app) && (!q || o.ref.toLowerCase().includes(q.toLowerCase())));
  const all = r.orders.filter((o) => (show === "losing" ? o.profit !== null && o.profit < 0 : show === "open" ? o.profit === null : true)); if (show === "losing") all.sort((x, y) => x.profit! - y.profit!);
  const pages = Math.max(1, Math.ceil(all.length / EACH)), page = Math.min(pages, Math.max(1, Number(one(v.page)) || 1)), at = (x: object) => `/app/orders${query({ show, app, m, q, ...x })}`;
  return (
    <>
      <h1>Orders</h1>
      <Filters label="Which orders" at={at({})} items={[[at({ show: "" }), "All"], [at({ show: "losing" }), "Lost money"], [at({ show: "open" }), "Not costed yet"]]} />
      <form className="row" style={{ marginBottom: "1.25rem" }}><input type="hidden" name="show" value={show} />
        <select name="app" aria-label="App" defaultValue={app} style={{ width: "auto" }}><option value="">Every app</option>{ids.map((i) => <option key={i} value={i}>{appName(b, i)}</option>)}</select>
        <select name="m" aria-label="Month" defaultValue={m} style={{ width: "auto" }}><option value="">Every month</option>{b.months.map((x) => <option key={x} value={x}>{monthName(x)}</option>)}</select>
        <input type="search" name="q" aria-label="Order number" placeholder="Order number" defaultValue={q} style={{ width: "12rem" }} /><button className="quiet">Show</button></form>
      <div className="sheet">{all.length ? <><p>{plural(all.length, "order")}{show === "losing" && `, ${usd(-all.reduce((n, o) => n + o.profit!, 0))} lost in all. The worst come first`}.</p><table className="stack"><thead><tr><th scope="col">Order</th><th scope="col">What was in it</th><th scope="col" className="n">Sales</th><th scope="col" className="n">App paid you</th><th scope="col" className="n">Left after food</th></tr></thead><tbody>{all.slice((page - 1) * EACH, page * EACH).map((o) => (
        <tr key={o.order.id}><th scope="row"><Link href={`/app/orders/${encodeURIComponent(o.order.id)}`}>{o.order.ref.length > 14 ? `${o.order.ref.slice(0, 8)}…` : o.order.ref}</Link><br /><small>{appName(b, o.order.app)}, {nice(o.order.day)}{o.order.kind === "pickup" && ", pickup"}</small></th><td>{o.parts.length ? o.parts.map((p) => `${p.qty > 1 ? `${p.qty} ` : ""}${p.name}`).join(", ") : <small>The report doesn&apos;t say</small>}</td><td className="n" data-l="Sales">{usd(o.order.sales)}</td><td className="n" data-l="App paid you">{usd(o.kept)}</td><td className="n" data-l="Left after food"><Amount v={o.profit} /></td></tr>
      ))}</tbody></table><Pages page={page} pages={pages} href={(n) => at({ page: n })} /></> : <p>{show === "losing" ? "No order lost money here." : show === "open" ? "Every order here is costed." : "No order matches that."}</p>}</div>
    </>
  );
}

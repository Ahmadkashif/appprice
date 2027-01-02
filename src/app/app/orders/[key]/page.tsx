import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SubChart } from "@/client/sub";
import { taken } from "@/engine/types";
import { appName, book, NONE, over } from "@/product/books";
import { nice, usd } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { checkOf, sayCheck, sure } from "@/engine/check";
import { Amount, cutsOfOrder, Doubt, FeeRows } from "../../parts";

export const metadata: Metadata = { title: "Order" };
export default async function Page({ params }: PageProps<"/app/orders/[key]">) {
  let key = (await params).key; try { key = decodeURIComponent(key); } catch { notFound(); }
  const b = book(await pageWorkspace()), full = b.orders.find((o) => o.key === key);
  if (!full) notFound();
  const r = over(b, full.day, full.day, (o) => o.key === key).orders[0]!, o = r.order, name = appName(b, o.app), c = checkOf([full]), unsure = !sure(c), matches = full.off !== null && !unsure;
  return (
    <>
      <p className="back"><Link href="/app/orders">Orders</Link></p><h1>{name} order</h1><p>Number {o.ref}, {nice(o.day)}, {o.kind}.</p>
      <Doubt list={unsure ? [{ app: o.app, say: full.off === null ? sayCheck(c, name) : `The payout in ${name}'s report is ${usd(Math.abs(full.off))} ${full.off > 0 ? "more" : "less"} than our sum.${full.off < 0 ? " Something may be taken that the columns don't show." : ""}` }] : []}>{full.off !== null && <>{r.profit !== null && <>Going by the payout, {usd(r.profit + full.off)} was left. </>}Ask {name} why, or check the columns of the report.</>}</Doubt>
      {r.profit !== null && o.sales > 0 && <section className="sheet" aria-label="Who got what"><SubChart price={o.sales} cuts={cutsOfOrder(r)} of="order" refunds={o.fees.refund > 0} /></section>}
      {r.why && <p className="note">{r.why === "no items" ? <>The report doesn&apos;t say what was in this order. <Link href="/app/reports">Add the report that lists items</Link>.</> : <>One of the dishes has no food cost yet, so we can&apos;t say what was left. <Link href={b.unknown.length ? "/app/names" : "/app/dishes?show=missing"}>Fill that in</Link>.</>}</p>}
      <div className="split even">
        <section className="sheet" aria-labelledby="sum"><h2 id="sum">The sum</h2><table className="sum"><tbody><tr><th scope="row">Sales</th><td className="n">{usd(o.sales)}</td></tr><FeeRows fees={o.fees} /><tr className="own"><th scope="row">{name} paid you{unsure && ", by our sum"}</th><td className="n">{usd(r.kept)}</td></tr><tr><th scope="row">Food</th><td className="n">{r.food === null ? "Not known" : usd(-r.food)}</td></tr><tr><th scope="row">Boxes and wraps</th><td className="n">{usd(-r.pack)}</td></tr><tr><th scope="row">Bag</th><td className="n">{usd(-r.bag)}</td></tr><tr className="own"><th scope="row">Left, before staff and rent</th><td className="n"><Amount v={r.profit} /></td></tr></tbody></table>
          {(full.tax !== 0 || full.tip !== 0) && <p><small>Not counted: {[full.tax && `${usd(full.tax)} sales tax`, full.tip && `${usd(full.tip)} tip`].filter(Boolean).join(" and ")}.</small></p>}
          {matches && <p>This matches {name}&apos;s own payout.</p>}
        </section>
        {r.parts.length > 0 && <section className="sheet" aria-labelledby="in"><h2 id="in">Dish by dish</h2><div className="scroll" tabIndex={0} role="region" aria-label="Dish by dish"><table><thead><tr><th scope="col">Dish</th><th scope="col" className="n">Sales</th><th scope="col" className="n">App and offers</th><th scope="col" className="n">Food and packing</th><th scope="col" className="n">Left</th></tr></thead><tbody>{r.parts.map((p, i) => <tr key={i}><th scope="row">{p.dish && p.dish !== NONE ? <Link href={`/app/dishes/${p.dish}`}>{p.name}</Link> : p.name}{p.qty > 1 && <small> {p.qty} of them</small>}</th><td className="n">{usd(p.sales)}</td><td className="n">{usd(taken(p.fees))}</td><td className="n">{p.food === null ? "Not known" : usd(p.food + p.pack + p.bag)}</td><td className="n"><Amount v={p.profit} /></td></tr>)}</tbody></table></div><p><small>Fees are shared by price. The bag is shared by the number of items.</small></p></section>}
      </div>
    </>
  );
}

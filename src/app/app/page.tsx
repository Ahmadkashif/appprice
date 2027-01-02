import type { Metadata } from "next";
import Link from "next/link";
import { Bite, SubChart } from "@/client/sub";
import { taken } from "@/engine/types";
import { appName, book, doubts, type FullOrder, inMonth, NONE, pickMonth } from "@/product/books";
import { monthName, nice, pct, plural, usd } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { Amount, cutsOf, Doubt, one, Start, Steps } from "./parts";

export const metadata: Metadata = { title: "Month" };
export default async function Page({ searchParams }: PageProps<"/app">) {
  const b = book(await pageWorkspace()), m = pickMonth(b, one((await searchParams).m));
  if (!b.shop.ready || !b.dishes.length || !m) return <><h1>See what each app order leaves you</h1><p className="lead">Three steps, and you can stop after any of them. The menu alone already shows what each dish should leave.</p><Start b={b} />{b.dishes.length > 0 && <p><Link href="/app/dishes">See what your dishes leave at today&apos;s prices</Link></p>}</>;
  const r = inMonth(b, m), i = b.months.indexOf(m), prev = b.months[i + 1], was = prev ? inMonth(b, prev).all : null, s = r.all, own = s.known.profit - s.charges, all = s.known.sales >= s.sales, part = s.sales ? s.known.sales / s.sales : 0, wasOwn = was && was.known.sales ? (was.known.profit - was.charges) / was.known.sales : null;
  const dishes = r.dishes.filter((d) => d.dish !== NONE && d.profit !== null && d.sales > 0).sort((x, y) => x.profit! / x.sales - y.profit! / y.sales), low = dishes.filter((d) => d.profit! < d.sales * 0.2).slice(0, 6), top = [...dishes].sort((x, y) => y.profit! - x.profit!).slice(0, 5), charges = [...b.charges.filter((c) => c.day.startsWith(m)).reduce((g, c) => { const k = `${c.app}|${c.what}`, x = g.get(k) ?? { ...c, days: [] as string[], amount: 0 }; x.days.push(c.day); x.amount += c.amount; return g.set(k, x); }, new Map<string, { id: string; app: string; what: string; amount: number; days: string[] }>()).values()], whole = b.last >= `${m}-28` || i > 0;
  // The payouts are the apps' own word. When they don't confirm the sum, the headline says so.
  const unsure = doubts(b, r.orders.map((o) => o.order as FullOrder)), unsureOf = (id: string) => unsure.some((d) => d.app === id), by = unsure.reduce((n, d) => n + d.check.more - d.check.less, 0), paid = own + by;
  return (
    <>
      <div className="row apart"><h1>{monthName(m)}</h1><nav className="row" aria-label="Months">{prev && <Link className="button quiet" href={`/app?m=${prev}`}>{monthName(prev)}</Link>}{i > 0 && <Link className="button quiet" href={i === 1 ? "/app" : `/app?m=${b.months[i - 1]}`}>{monthName(b.months[i - 1]!)}</Link>}<a className="button quiet" href={`/api/month/file?m=${m}`} download>Download as CSV</a></nav></div>
      <section className="sheet" aria-labelledby="whole">
        {s.known.sales > 0 ? <>
          <h2 id="whole">{unsure.length ? `The apps sold ${usd(s.known.sales)} of your food. By our sum ${usd(own)} was left, and that is not confirmed.` : own >= 0 ? `The apps sold ${usd(s.known.sales)} of your food. ${usd(own)} was left.` : `The apps sold ${usd(s.known.sales)} of your food. It cost you ${usd(-own)} more than it brought.`}</h2>
          <Doubt list={unsure}>{by !== 0 && s.known.orders === s.orders && <>Going by the payouts, {usd(paid)} was left. </>}<Link href="/app/orders?show=doubt">See the orders</Link></Doubt>
          <SubChart price={s.known.sales} cuts={cutsOf(s)} of="sales" refunds={s.fees.refund > 0} />
          <p>What is left still has to pay your staff and your rent.{wasOwn !== null && ` It is ${pct(own / s.known.sales)} of sales, and was ${pct(wasOwn)} in ${monthName(prev!)}.`}{!whole && ` Your reports go up to ${nice(b.last)}.`}{!all && ` This covers ${pct(part)} of the month's sales. The rest holds dishes we can't cost yet.`}</p>
        </> : <><h2 id="whole">The apps sold {usd(s.sales)} and {unsure.length > 0 && "by our sum "}paid you {usd(s.kept - s.charges)}</h2><Doubt list={unsure} /><p>To see what was left after food, we need the dishes in these orders and their food costs.</p></>}
        <Steps b={b} />
      </section>
      <section className="sheet" aria-labelledby="apps"><h2 id="apps">App by app</h2>
        <table className="stack"><thead><tr><th scope="col">App</th><th scope="col" className="n">Orders</th><th scope="col" className="n">Sales</th><th scope="col" className="n">The app took</th><th scope="col" className="n">Your offers</th><th scope="col" className="n">Refunds</th><th scope="col" className="n">Left after food</th><th scope="col">Orders that lost money</th></tr></thead><tbody>{[...r.apps].map(([id, a]) => { const f = a.fees, app = taken(f) - f.discount - f.refund + a.charges; return (
          <tr key={id}><th scope="row">{appName(b, id)}</th><td className="n" data-l="Orders">{a.orders}</td><td className="n" data-l="Sales">{usd(a.sales)}</td><td className="n" data-l="The app took"><span>{usd(app)}{a.sales > 0 && <small>{pct(app / a.sales, 1)}</small>}</span></td><td className="n" data-l="Your offers">{usd(f.discount)}</td><td className="n" data-l="Refunds">{usd(f.refund)}</td><td className="n" data-l="Left after food">{a.known.sales > 0 ? <span><Amount v={a.known.profit - a.charges} /><small>{pct((a.known.profit - a.charges) / a.known.sales)}{unsureOf(id) && ", not confirmed"}</small></span> : <Amount v={null} />}</td><td data-l="Lost money">{a.losing ? <span><Link href={`/app/orders?show=losing&app=${id}&m=${m}`}>{plural(a.losing, "order")}</Link><small>{usd(a.lost)} in all</small></span> : a.known.sales > 0 ? unsureOf(id) ? "None by our sum" : "None" : <Amount v={null} />}</td></tr>); })}</tbody></table>
      </section>
      <div className="split even">
        <section className="sheet" aria-labelledby="low"><h2 id="low">Dishes that leave the least</h2>
          {low.length ? <table><thead><tr><th scope="col">Dish</th><th scope="col">Your share</th><th scope="col" className="n">Left in all</th></tr></thead><tbody>{low.map((d) => <tr key={d.key}><th scope="row">{d.dish ? <Link href={`/app/dishes/${d.dish}`}>{d.name}</Link> : d.name}<br /><small>{appName(b, d.app)}, {d.qty} sold</small></th><td><Bite part={d.profit! / d.sales} />{pct(d.profit! / d.sales)}</td><td className="n"><Amount v={d.profit} /></td></tr>)}</tbody></table> : <p>{s.known.sales > 0 ? "No dish left less than a fifth of its price this month." : "We can say once we know what was in the orders, and what the food costs."}</p>}
          <p><Link className="button" href="/app/prices">Work out new prices</Link></p>
        </section>
        <section className="sheet" aria-labelledby="top"><h2 id="top">Dishes that bring the most</h2>
          {top.length ? <table><thead><tr><th scope="col">Dish</th><th scope="col">Your share</th><th scope="col" className="n">Left in all</th></tr></thead><tbody>{top.map((d) => <tr key={d.key}><th scope="row">{d.dish ? <Link href={`/app/dishes/${d.dish}`}>{d.name}</Link> : d.name}<br /><small>{appName(b, d.app)}, {d.qty} sold</small></th><td><Bite part={d.profit! / d.sales} />{pct(d.profit! / d.sales)}</td><td className="n"><Amount v={d.profit} /></td></tr>)}</tbody></table> : <p>We can say once we know what was in the orders, and what the food costs.</p>}
          {r.dishes.some((d) => !d.exact) && <p><small>Some of these come from item totals. Their fees are an average over the orders of those days.</small></p>}
        </section>
      </div>
      {charges.length > 0 && <section className="sheet" aria-labelledby="ch"><h2 id="ch">Taken without an order</h2><p>These are in the app&apos;s slice above.</p><table><tbody>{charges.map((c) => <tr key={c.id}><th scope="row">{c.what}<br /><small>{appName(b, c.app)}, {c.days.length > 1 ? `${c.days.length} times, last on ${nice(c.days[0])}` : nice(c.days[0])}</small></th><td className="n">{usd(c.amount)}</td></tr>)}</tbody></table></section>}
      <p><small>Food costs are the ones on your menu now, also for past orders.</small></p>
    </>
  );
}

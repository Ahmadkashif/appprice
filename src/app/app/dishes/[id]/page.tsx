import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { Act } from "@/client/bits";
import { DishForm } from "@/client/dish-form";
import { TryPrice } from "@/client/try-price";
import { useCost } from "@/engine/recipe";
import { taken } from "@/engine/types";
import { appName, book, inMonth, nowAt, rateDoubts } from "@/product/books";
import { monthName, pct, usd } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { Amount, Doubt } from "../../parts";

export const metadata: Metadata = { title: "Dish" };
export default async function Page({ params, searchParams }: PageProps<"/app/dishes/[id]">) {
  const { id } = await params, b = book(await pageWorkspace()), d = b.dishes.find((x) => x.id === id);
  if (!d) notFound();
  const at = nowAt(b, d), known = d.food !== null, stock = b.stock.map(({ id, name, pack, size, unit }) => ({ id, name, pack, size, unit })), byId = new Map(stock.map((i) => [i.id, i])), names = b.names.filter((n) => n.dish === id);
  const past = b.months.slice(0, 6).flatMap((m) => inMonth(b, m).dishes.filter((x) => x.dish === id).map((x) => ({ m, x }))), recipe = d.recipe;
  return (
    <>
      <p className="back"><Link href="/app/dishes">Dishes</Link></p><h1>{d.name}</h1>
      {(await searchParams).saved && <p className="note good" role="status">Saved.</p>}
      {at.length > 0 && <Doubt list={rateDoubts(b, at.map((a) => a.app))} />}
      {known && at.length > 0 ? <section className="sheet" aria-labelledby="try-h"><h2 id="try-h">Try a price</h2><TryPrice dish={{ store: d.store, food: d.food!, pack: d.pack }} at={at.map((a) => ({ app: a.app, name: appName(b, a.app), price: a.price, fees: a.rate.fees, offers: a.rate.offers, bag: a.rate.bag, from: a.rate.from, orders: a.rate.orders }))} /></section>
        : <p className="note">{!known ? "Add what the food costs you, and you will see what each sale leaves." : "Add a price on one of your apps to see what a sale there leaves."}</p>}
      <div className="split even">
        {known && at.length > 0 && <section className="sheet" aria-labelledby="sum"><h2 id="sum">The sum</h2>
          {at.map((a) => { const fee = Math.round(a.price * (1 - a.rate.fees)); return <div className="scroll" key={a.app}><table className="sum"><caption className="hide">{appName(b, a.app)}</caption><tbody><tr><th scope="row">{appName(b, a.app)} price</th><td className="n">{usd(a.price)}</td></tr><tr><th scope="row">{appName(b, a.app)} takes {pct(a.rate.fees, 1)}</th><td className="n">{usd(fee - a.price)}</td></tr><tr><th scope="row">Food</th><td className="n">{usd(-d.food!)}</td></tr><tr><th scope="row">Its box or wrap</th><td className="n">{usd(-d.pack)}</td></tr><tr><th scope="row">Its part of a bag</th><td className="n">{usd(-a.rate.bag)}</td></tr><tr className="own"><th scope="row">Left, before staff and rent</th><td className="n"><Amount v={a.left} /></td></tr></tbody></table></div>; })}
          {d.store !== null && <p>At the counter it leaves {usd(d.store - d.food!)}: {usd(d.store)} less {usd(d.food!)} of food.</p>}
        </section>}
        <section className="sheet" aria-labelledby="past"><h2 id="past">What it really left</h2>
          {past.length ? <table className="stack"><thead><tr><th scope="col">Month</th><th scope="col" className="n">Sold</th><th scope="col" className="n">Sales</th><th scope="col" className="n">App and offers</th><th scope="col" className="n">Left</th></tr></thead><tbody>{past.map(({ m, x }) => <tr key={m + x.app}><th scope="row">{monthName(m)}<br /><small>{appName(b, x.app)}</small></th><td className="n" data-l="Sold">{x.qty}</td><td className="n" data-l="Sales">{usd(x.sales)}</td><td className="n" data-l="App and offers">{usd(taken(x.fees))}</td><td className="n" data-l="Left"><Amount v={x.profit} /></td></tr>)}</tbody></table> : <p>No orders with this dish yet. <Link href="/app/reports">Add a report</Link> to see it.</p>}
          {past.length > 0 && <p><small>These come from your orders, with their refunds and offers.</small></p>}
        </section>
      </div>
      {recipe && <section className="sheet" aria-labelledby="rec"><h2 id="rec">What goes in it</h2><table className="sum"><tbody>{recipe.uses.map((u, n) => { const i = byId.get(u.ingredient), c = i && useCost(u, i, recipe.waste); return <tr key={n}><th scope="row">{i?.name ?? "Unknown"}<small>{u.qty} {u.unit}{i && `, bought at ${usd(i.pack)} for ${i.size} ${i.unit}`}</small></th><td className="n">{c ? usd(Math.round(c)) : ""}</td></tr>; })}<tr className="own"><th scope="row">One portion{recipe.portions !== 1 && `, of the ${recipe.portions} it makes`}{recipe.waste > 0 && `, with ${recipe.waste}% waste`}</th><td className="n"><Amount v={d.food} /></td></tr></tbody></table><p><Link href="/app/restaurant#stock">Change what an ingredient costs</Link></p></section>}
      <details className="sheet" id="edit" open={!known}><summary>Change this dish</summary><DishForm dish={{ id: d.id, name: d.name, category: d.category, store: d.store, food: recipe ? d.row.food : d.food, pack: d.pack, prices: d.prices, recipe }} apps={b.shop.apps} stock={stock} categories={[...new Set(b.dishes.map((x) => x.category).filter(Boolean))]} seen={Object.fromEntries(b.shop.apps.flatMap((a) => { const p = b.seen.get(`${a.id}|${id}`); return p ? [[a.id, p]] : []; }))} /></details>
      {names.length > 0 && <section className="sheet" aria-labelledby="nm"><h2 id="nm">Also called</h2><ul className="next">{names.map((n) => <li key={n.id}><span>{n.name}</span><Act quiet method="POST" path="/api/names" body={{ set: [{ name: n.name, dish: null }] }} of={n.name}>Not this dish</Act></li>)}</ul></section>}
      <div className="danger"><Do path={`/api/dishes/${id}`} method="DELETE" confirm={`Delete ${d.name}? Its orders stay, but we can't cost them any more.`} then="/app/dishes">Delete this dish</Do></div>
    </>
  );
}

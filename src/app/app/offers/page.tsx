import type { Metadata } from "next";
import Link from "next/link";
import { OfferForm } from "@/client/offer-form";
import { appName, book, doubts, offerResults } from "@/product/books";
import { nice, pct, plural, usd } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { Amount, Doubt, Start } from "../parts";

export const metadata: Metadata = { title: "Offers" };
const SAY = { yes: ["better", "Pays for itself"], no: ["worse", "Does not pay"], "too soon": ["soon", "Too soon to say"] } as const;
export default async function Page() {
  const b = book(await pageWorkspace());
  if (!b.shop.ready) return <><h1>Offers</h1><Start b={b} /></>;
  const all = offerResults(b), named = b.dishes.map(({ id, name }) => ({ id, name }));
  return (
    <>
      <h1>Offers you pay for</h1><p>An offer pays only when it brings orders you would not have had. We count what each one cost, and how much of it had to be new.</p>
      {all.map(({ offer: o, dishes, result: r }) => { const unsure = doubts(b, b.orders.filter((x) => x.app === o.app && o.from_day <= x.day && x.day <= o.to_day)), [tone, word] = unsure.length && r.pays === "yes" ? ["soon", "Not confirmed"] : SAY[r.pays]; return (
        <section className="sheet" key={o.id} aria-labelledby={o.id}>
          <div className="row apart"><h2 id={o.id}>{o.name}</h2><span className={`tag ${tone}`}>{word}</span></div>
          <p>{appName(b, o.app)}, {nice(o.from_day)} to {nice(o.to_day)}. {o.kind === "free" ? "A free item" : "Money off"}{dishes.length > 0 && `, on ${dishes.map((d) => b.dishes.find((x) => x.id === d)?.name ?? "a deleted dish").join(", ")}`}.</p>
          <Doubt list={unsure} />
          {r.orders === 0 ? <p>No order in your reports used it.</p> : <>
            <table className="sum"><tbody><tr><th scope="row">Orders that used it</th><td className="n">{r.orders}</td></tr><tr><th scope="row">What you gave away</th><td className="n">{usd(r.discount)}</td></tr><tr><th scope="row">Left on these orders{r.known < r.orders && <small>on the {r.known} we can cost</small>}</th><td className="n"><Amount v={r.profit} /></td></tr><tr><th scope="row">What it cost you, if they had all come anyway</th><td className="n">{usd(Math.max(0, r.loses))}</td></tr></tbody></table>
            <p>{r.mustBeNew === null ? r.known ? "These orders lose money even when every one of them is new." : "Add food costs to see whether it pays." : r.mustBeNew === 0 ? "It costs you nothing, even when nobody new came." : <><strong>To pay for itself, at least {Math.ceil(r.mustBeNew * 100)} in 100 of these orders must be new.</strong> {r.looksNew ? r.looksNew.low <= 0 && r.looksNew.high >= 1 ? "Your order counts jump about too much to say how many were." : `Your order counts before and during it fit with ${pct(r.looksNew.low)} to ${pct(r.looksNew.high)} being new.` : "We need at least a week of orders before the offer and a week during it to say how many were."}</>}</p>
            {r.looksNew && <p><small>{r.before !== null && `You had ${r.before.toFixed(1)} orders a day before, and ${r.perDay.toFixed(1)} a day used the offer. `}The range is wide because orders jump about from week to week. Anything else you changed in those weeks counts too.</small></p>}</>}
          <p><Link href={`/app/offers/${o.id}`}>Change or delete</Link></p>
        </section>); })}
      {!all.length && <section className="empty"><p>No offers yet. Add one you run or have run, such as $5 off $25, and see what it cost.</p></section>}
      <details className="sheet" open={!all.length}><summary>Add an offer</summary><OfferForm apps={b.shop.apps} dishes={named} /></details>
    </>
  );
}

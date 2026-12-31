import type { Metadata } from "next";
import Link from "next/link";
import { Do } from "@/client/account-forms";
import { Hero } from "@/client/hero";
import { orderResult } from "@/engine/profit";
import { dollars } from "@/engine/money";
import { type Dish, noFees, taken } from "@/engine/types";
import { Site } from "./site";

export const metadata: Metadata = { title: { absolute: "AppPrice: what each delivery app order really leaves your restaurant" }, description: "See what each dish leaves you on DoorDash and Uber Eats after fees, offers, food and packaging, get a price for it, and check whether the new price worked." };
// A made-up order, costed by the same code as real ones.
const dish = (id: string, name: string, food: number, pack: number): [string, Dish] => [id, { id, name, aliases: [], category: "", store: null, cost: { food, pack } }];
const MENU = new Map([dish("w", "Ten wings", 815, 60), dish("f", "Fries", 95, 25), dish("s", "Soda", 45, 0)]);
const LINES = [{ name: "Ten wings", dish: "w", qty: 1, amount: 1495 }, { name: "Fries", dish: "f", qty: 1, amount: 450 }, { name: "Soda", dish: "s", qty: 1, amount: 250 }];
const T = orderResult({ id: "1", ref: "1", app: "doordash", day: "2026-03-06", kind: "delivery", sales: 2195, fees: { ...noFees(), commission: 659, discount: 500, marketing: 150 }, paid: null, lines: LINES }, { bag: 45, promos: [] }, MENU);

export default function Home() {
  return (
    <Site wide>
      <Hero start={<div className="row"><Do path="/api/sample" then="/app">Open a sample sub shop</Do><Link className="button quiet" href="/sign-up">Create account</Link></div>} />

      <section className="room slip-room">
        <div className="slip"><p className="when">Friday, 7:42 pm</p><table><tbody>
          {LINES.map((l) => <tr key={l.name}><th scope="row">{l.name}</th><td>{dollars(l.amount)}</td></tr>)}
          <tr className="line"><th scope="row">Sales</th><td>{dollars(T.order.sales)}</td></tr>
          <tr><th scope="row">Commission, 30%</th><td>{dollars(-T.order.fees.commission)}</td></tr><tr><th scope="row">Your &ldquo;$5 off&rdquo;</th><td>{dollars(-T.order.fees.discount)}</td></tr><tr><th scope="row">Ad that brought it</th><td>{dollars(-T.order.fees.marketing)}</td></tr>
          <tr className="line"><th scope="row">The app paid you</th><td>{dollars(T.kept)}</td></tr>
          <tr><th scope="row">Food</th><td>{dollars(-T.food!)}</td></tr><tr><th scope="row">Boxes and bag</th><td>{dollars(-(T.pack + T.bag))}</td></tr>
          <tr className="line end"><th scope="row">{T.profit! < 0 ? "You paid to cook this" : "Left for you"}</th><td>{dollars(T.profit!)}</td></tr></tbody></table></div>
        <div><h2>A busy night can still lose money</h2><p>The rate is only the start. On this order a 30% plan, an offer and an ad took {Math.round((taken(T.order.fees) / T.order.sales) * 100)}% of the sale before anyone paid for the wings.</p><p>AppPrice reads the reports you download from each app and does this sum for every order. Then it adds them up by dish, app and month, to the cent.</p><p><small>An example with made-up numbers.</small></p></div>
      </section>

      <section className="shot-room"><div><div><h2>A price for every dish, up to your limit</h2><p>Say what a dish should leave you. You get a price for each one, never more than your own limit above the in-store price. When the limit is too low, it says so.</p><p>You change what you like and approve it. Nothing touches your app menu until you type it in there.</p></div><img src="/shots/prices.webp" alt="A price list in AppPrice: each dish with its in-store price, the app price now, a new price to edit, and what each leaves" width={1200} height={860} loading="lazy" /></div></section>

      <section className="room worked"><h2>Then find out if it worked</h2>
        <svg viewBox="0 0 1000 200" role="img" aria-label="A drawing: sales of a dish could fall by up to 30 in 100 before the higher price earns less. The sales counted fit with a fall of 18 to a rise of 6 in 100, so the new price earns more.">
          <rect y="62" width="330" height="76" fill="#fbd3ca" /><rect x="330" y="62" width="670" height="76" fill="#dcefb0" /><path d="M330 40V160" stroke="#b3261a" strokeWidth="6" /><path d="M640 62V138" stroke="#56604b" strokeWidth="2" strokeDasharray="7 7" />
          <path d="M455 100H705" stroke="#20301a" strokeWidth="20" /><circle cx="575" cy="100" r="19" fill="#20301a" />
        </svg>
        <ul><li><b>The red line</b> is how much you can sell less before the higher price earns less.</li><li><b>The dark bar</b> is every change in sales that fits your orders, set against the rest of your menu.</li><li><b>Only when the bar is clear of the line</b> do we call it. Until then it is &ldquo;too soon to say&rdquo;.</li></ul>
        <p>On public shop records we held back for the test, a plain before-and-after count was right on 13 of 28 price rises, no better than a coin. Our check gave an answer on just 3, and was right on all 3. <Link prefetch={false} href="/method">How we tested it</Link></p>
      </section>

      <section className="last"><div><h2>Start with your menu tonight. Add a report when you have one.</h2><div><p>From $29 a month for the whole restaurant. The first 14 days are free, without a card, and we never take a share of a sale.</p><p className="row"><Link className="button" href="/sign-up">Create account</Link><Link prefetch={false} href="/pricing">See the plans</Link></p></div></div></section>
    </Site>
  );
}

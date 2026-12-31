import type { Metadata } from "next";
import Link from "next/link";
import { Do } from "@/client/account-forms";
import { apps } from "@/engine/apps";
import { Site } from "../site";
export const metadata: Metadata = { title: "How it works", description: "From your menu and the reports your delivery apps already give you to a price for each dish, and a check on whether it worked." };
export default function Page() {
  return (
    <Site>
      <h1>From an app report to a better price</h1><p className="lead">You need two things you already have: your menu, and the reports each app lets you download.</p>
      <div className="walk">
        <section><div><h2>Put in the menu and what food costs</h2><p>Paste it from a spreadsheet or type it in. For each dish give the in-store price, the app price, and what the food in it costs. A guess is a fine start. Later you can build a recipe, and one new ingredient price updates every dish that uses it.</p><p>At this point you can already see what each dish should leave on each app.</p></div><img src="/shots/dish.webp" alt="One dish in AppPrice, with a price to slide and the sandwich cut into who gets what" width={1200} height={860} loading="lazy" /></section>
        <section><div><h2>Add a report</h2><dl>{apps.map((a) => <div key={a.id}><dt>{a.name}</dt><dd>{a.reports}</dd></div>)}</dl><p>Another app works too, if it gives you a table. We read the headings, show you what we made of them, and check our sum against the payout the app says it sent. You put a column right if we got it wrong.</p><p>Months may overlap, and the same order counts once.</p></div></section>
        <section><div><h2>See where the money went</h2><p>The month, each app, each dish, each order. Every figure opens to the sum behind it. Ads and charges that belong to no order are listed too, so the total is the true one.</p></div><img src="/shots/month.webp" alt="A month in AppPrice: the sandwich chart, a table for each app, and the dishes that leave the least" width={1200} height={860} loading="lazy" /></section>
        <section><div><h2>Set new prices, up to your own limit</h2><p>Choose a goal: a share of the price, a set amount, or as many dollars as at the counter. We never suggest a lower price, and never one above your limit. You edit, tick and approve. Then you change them in the app yourself, from a printed list or a CSV file.</p></div></section>
        <section><div><h2>Come back after two weeks</h2><p>Add the next report. Each dish says &ldquo;earns more&rdquo;, &ldquo;earns less&rdquo; or &ldquo;too soon to say&rdquo;. Small restaurants will see &ldquo;too soon&rdquo; often, because a few orders more or less prove nothing.</p></div></section>
      </div>
      <section className="note"><h2>Before you raise a price</h2><p>{apps[0]!.pickupNote} {apps[1]!.pickupNote}</p><p>Guests can compare an app price with your own menu. Pick a limit you would be happy to explain.</p></section>
      <div className="row"><Do path="/api/sample" then="/app">Open a sample sub shop</Do><Link href="/method">How well does it work?</Link></div>
    </Site>
  );
}

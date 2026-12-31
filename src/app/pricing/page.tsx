import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { Site } from "../site";
export const metadata: Metadata = { title: "Pricing", description: "$29 or $49 a month for the whole restaurant, after 14 free days. Never a share of your sales." };
const n = (x: number) => x.toLocaleString("en-US"), size = (mb: number) => (mb >= 1000 ? `${mb / 1000} GB` : `${mb} MB`);
export default function Page() {
  const [a, b] = product.plans, t = product.trial.limits as Record<string, number>, L = (p: (typeof product.plans)[number]) => p.limits as Record<string, number>;
  return (
    <Site>
      <h1>Less than the fees on a few orders</h1><p className="lead">Every plan does everything, on every app you sell through. They differ in how big a menu they hold.</p>
      <div className="boards">
        {[a!, b!].map((p, i) => <section key={p.id} className={i ? "board big" : "board"}><h2>{p.name}</h2><p className="cost"><b>${p.monthly}</b> a month</p><p>{i ? "For a long menu, or a manager and a bookkeeper who look in too." : "For most single restaurants."}</p><ul><li>{n(L(p).dishes!)} dishes</li><li>{L(p).members} people</li><li>{size(L(p).storageMb!)} of reports</li></ul></section>)}
        <section className="board free"><h2>First {product.trialDays} days</h2><p className="cost"><b>$0</b> without a card</p><p>Everything, with {n(t.dishes!)} dishes, {t.members} people and {size(t.storageMb!)} of reports.</p><p><Link className="button" href="/sign-up">Create account</Link></p></section>
      </div>
      <div className="split even"><section><h2>Is it worth it for you?</h2><p>Take a dish you sell 60 times a month on the apps. A price $0.50 higher on a 30% plan leaves you $21 more a month, if you sell as many. Two such dishes pay for the smaller plan. If your prices are right already, you will know that after the free days, and need not pay.</p></section><section><h2>When the free days end</h2><p>You can still read, download and delete everything. You need a plan to add or change anything. Cancel in any month.</p><h2>More than one restaurant?</h2><p>Each restaurant is its own workspace with its own plan. One account can open them all.</p></section></div>
    </Site>
  );
}

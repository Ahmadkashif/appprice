"use client";
import { useState } from "react";
import { dollars } from "@/engine/money";
import { apps } from "@/engine/apps";
import { left, suggest } from "@/engine/price";
import { SubChart } from "./sub";

const RATES = apps.flatMap((a) => a.plans.map((p) => ({ key: `${a.id}-${p.name}`, label: `${a.name} ${p.name}, ${p.delivery}%`, rate: p.delivery / 100 })));
const PACK = 85;
const round = (c: number) => dollars(c).replace(/\.00$/, "");
/** One sub, one app, and the real sums of the product. */
export function Hero({ start }: { start: React.ReactNode }) {
  const [price, setPrice] = useState(1400), [food, setFood] = useState(455), [plan, setPlan] = useState("doordash-Premier"), [offer, setOffer] = useState(true), rate = RATES.find((r) => r.key === plan)!.rate;
  // The same sub costs $14 at the counter. The offer is a fifth off, as the apps like to propose.
  const d = { now: price, store: 1400, food, pack: PACK, bag: 0 }, r = { fees: rate, offers: offer ? 0.2 : 0 }, own = left(price, d, r), given = Math.round(price * r.offers), counter = 1400 - food, s = suggest(d, r, { kind: "same" }, 100, "49");
  return (
    <section className="hero"><div>
      <div className="hero-say"><h1>You sold a {round(price)} sub. What did you keep?</h1><div><p>The app takes its part. So do your offers, the food and the box. AppPrice shows what each dish and order leaves you, and what to charge instead.</p>{start}</div></div>
      <SubChart price={price} cuts={{ app: price - given - own - food - PACK, offers: given, food, pack: PACK, own }} />
      <form className="knobs" aria-label="Try your own numbers" onSubmit={(e) => e.preventDefault()}>
        <p><label htmlFor="h-price">App price <b>{dollars(price)}</b></label><input id="h-price" type="range" min={900} max={2600} step={5} value={price} onChange={(e) => setPrice(+e.target.value)} aria-valuetext={dollars(price)} /></p>
        <p><label htmlFor="h-food">Food cost <b>{dollars(food)}</b></label><input id="h-food" type="range" min={200} max={900} step={5} value={food} onChange={(e) => setFood(+e.target.value)} aria-valuetext={dollars(food)} /></p>
        <p><label htmlFor="h-plan">Your app and plan</label><select id="h-plan" value={plan} onChange={(e) => setPlan(e.target.value)}>{RATES.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</select></p>
        <label className="tick"><input type="checkbox" checked={offer} onChange={(e) => setOffer(e.target.checked)} />With a 20% off offer</label>
      </form>
      <p className="verdict" role="status">At the counter this sub is $14 and leaves you {dollars(counter)}. {own >= counter ? "Here it leaves as much, or more." : s.needed ? `To keep as much here, it would have to be ${dollars(s.needed)}.` : "No price here can keep as much."}</p>
    </div></section>
  );
}

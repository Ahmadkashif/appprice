"use client";
import { useState } from "react";
import { dollars } from "@/engine/money";
import { atCounter, canLose, left } from "@/engine/price";
import { Pick } from "./bits";
import { SubChart } from "./sub";

export type Try = { app: string; name: string; price: number; fees: number; offers: number; bag: number; from: "orders" | "plan"; orders: number };
/** Move the price and see who gets what. The same sums as everywhere else, worked out here. */
export function TryPrice({ dish, at }: { dish: { store: number | null; food: number; pack: number }; at: Try[] }) {
  const [n, setN] = useState(0), a = at[n]!, [price, setPrice] = useState(a.price), [offers, setOffers] = useState(false);
  const d = { now: a.price, store: dish.store, food: dish.food, pack: dish.pack, bag: a.bag }, r = { fees: a.fees, offers: offers ? a.offers : 0 }, now = left(a.price, d, r), then = left(price, d, r), counter = atCounter(d), given = Math.round(price * r.offers), lose = canLose(now, then), min = Math.max(25, Math.floor((a.price * 0.6) / 25) * 25), max = Math.ceil((a.price * 1.8) / 25) * 25;
  return (
    <>
      <div className="fields">
        {at.length > 1 && <Pick label="App" value={String(n)} set={(v) => { setN(+v); setPrice(at[+v]!.price); }}>{at.map((x, i) => <option key={x.app} value={i}>{x.name}</option>)}</Pick>}
        <p data-part="field" style={{ gridColumn: "span 2" }}><label htmlFor="try">Price: <strong>{dollars(price)}</strong>{price !== a.price && <> (now {dollars(a.price)})</>}</label><input id="try" type="range" min={min} max={max} step={5} value={price} onChange={(e) => setPrice(+e.target.value)} aria-valuetext={dollars(price)} /></p>
      </div>
      {a.offers > 0.001 && <label className="tick"><input type="checkbox" checked={offers} onChange={(e) => setOffers(e.target.checked)} />Count the offers you run, about {(a.offers * 100).toFixed(1)}% of sales</label>}
      <SubChart price={price} cuts={{ app: price - given - (then + d.food + d.pack + d.bag), offers: given, food: d.food, pack: d.pack + d.bag, own: then }} />
      <p role="status">{counter !== null && <>A sale at the counter leaves {dollars(counter)}. This leaves {then < 0 ? `you ${dollars(-then)} short` : dollars(then)}. </>}{price > a.price && then > 0 && (now <= 0 ? "At today's price each sale brings nothing, so any sale at this price is better." : `You could lose ${Math.floor(lose * 100)} in 100 sales of it before the higher price earns less in all.`)}{price < a.price && then > 0 && ` You would need ${Math.ceil((now / then - 1) * 100)}% more sales to earn the same.`}</p>
      <p><small>The app&apos;s part is {(a.fees * 100).toFixed(1)}%, {a.from === "orders" ? `what it took on your last ${a.orders.toLocaleString("en-US")} delivery orders` : "the rate you gave for your plan"}. What is left still has to pay your staff and rent.</small></p>
    </>
  );
}

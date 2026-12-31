"use client";
import { useState } from "react";
import { apps, nyc } from "@/engine/apps";
import type { AppSet, Shop } from "@/product/records";
import { money, percent, Pick, plainMoney } from "./bits";
import { Field, Form } from "./form";
import { send } from "./send";

type One = { id: string; name: string; plan: string; delivery: string; pickup: string };
const text = (a: AppSet): One => ({ ...a, delivery: String(a.delivery), pickup: String(a.pickup) });
/** The apps a restaurant is on, what each takes, and what one order costs to bag. */
export function ShopForm({ shop, first }: { shop: Shop; first?: boolean }) {
  const [list, setList] = useState<One[]>(shop.apps.map(text)), [other, setOther] = useState(""), put = (id: string, x: Partial<One>) => setList((l) => l.map((a) => (a.id === id ? { ...a, ...x } : a)));
  const known = [...apps.map((a) => ({ id: a.id, name: a.name })), ...list.filter((a) => !apps.some((k) => k.id === a.id)).map((a) => ({ id: a.id, name: a.name }))];
  const add = () => { const name = other.trim(), id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40); if (!id || list.some((a) => a.id === id)) return; setList([...list, { id, name, plan: "", delivery: "", pickup: "" }]); setOther(""); };
  return (
    <Form button={first ? "Save and add the menu" : "Save"} done={() => { window.location.assign(first ? "/app/dishes/import" : "/app/restaurant?saved=1"); }} action={async (v) => {
      await send("/api/shop", { bag: money(v.bag || "0", "Bag"), nyc: false, apps: list.map((a) => ({ id: a.id, name: a.name, plan: a.plan, delivery: percent(a.delivery, `${a.name} delivery`), pickup: percent(a.pickup || "0", `${a.name} pickup`) })) }, "PUT");
    }}>
      <fieldset><legend className="as-label">Which apps are you on?</legend>
        {known.map((k) => <label key={k.id} className="tick"><input type="checkbox" checked={list.some((a) => a.id === k.id)} onChange={(e) => { const p = apps.find((a) => a.id === k.id)?.plans[1]; setList(e.target.checked ? [...list, { id: k.id, name: k.name, plan: p?.name ?? "", delivery: p ? String(p.delivery) : "", pickup: p ? String(p.pickup) : "" }] : list.filter((a) => a.id !== k.id)); }} />{k.name}</label>)}
        <div className="row"><input aria-label="Another app" value={other} onChange={(e) => setOther(e.target.value)} maxLength={40} placeholder="Another app" style={{ width: "14rem" }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} /><button type="button" className="quiet" onClick={add}>Add this app</button></div>
      </fieldset>
      {list.map((a) => { const info = apps.find((k) => k.id === a.id); return (
        <fieldset key={a.id}><legend><h3>{a.name}</h3></legend>
          <div className="fields">
            {info && info.plans.length > 0 && <Pick label="Your plan" value={info.plans.some((p) => p.name === a.plan) ? a.plan : ""} set={(v) => { const p = info.plans.find((x) => x.name === v); put(a.id, p ? { plan: p.name, delivery: String(p.delivery), pickup: String(p.pickup) } : { plan: "" }); }}>{info.plans.map((p) => <option key={p.name} value={p.name}>{p.name}, {p.delivery}%</option>)}<option value="">My own rate</option></Pick>}
            <Field label="Delivery rate, %" name={`d-${a.id}`} value={a.delivery} onChange={(e) => put(a.id, { delivery: e.target.value })} inputMode="decimal" />
            <Field label="Pickup rate, %" name={`p-${a.id}`} value={a.pickup} onChange={(e) => put(a.id, { pickup: e.target.value })} inputMode="decimal" required={false} />
          </div>
          <p><small>{info?.source ? <>These are common {a.name} rates to start from, and they may be out of date. Check them against <a href={info.source} rel="noopener noreferrer" target="_blank">its pricing page</a> and your own agreement. </> : <>Take the rate from your agreement. </>}Once you add a report, we use what the app really took.</small></p>
        </fieldset>); })}
      <Field label="Bag, cutlery and napkins for one order" name="bag" defaultValue={shop.ready ? plainMoney(shop.bag) : ""} inputMode="decimal" placeholder="0.50" hint="A box or cup for one dish goes with that dish." />
      <details><summary>Are you in New York City?</summary><p>The city limits what an app may charge you: {nyc.delivery}% for delivery and {nyc.basic}% for basic service, with up to {nyc.enhanced}% for enhanced service when the app offers you a basic plan at {nyc.basic}% or less, and {nyc.card}% for card costs. Put in the rates from your agreement. <a href={nyc.source} rel="noopener noreferrer" target="_blank">Read the city&apos;s notice (PDF)</a></p></details>
    </Form>
  );
}

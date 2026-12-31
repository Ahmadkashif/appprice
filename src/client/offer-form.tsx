"use client";
import { useState } from "react";
import { Pick } from "./bits";
import { Field, Form } from "./form";
import { send } from "./send";

type Named = { id: string; name: string };
export function DishTicks({ dishes, on, set, label }: { dishes: Named[]; on: string[]; set: (l: string[]) => void; label: string }) {
  return <fieldset><legend className="as-label">{label}</legend><div className="ticks">{dishes.map((d) => <label key={d.id} className="tick"><input type="checkbox" checked={on.includes(d.id)} onChange={(e) => set(e.target.checked ? [...on, d.id] : on.filter((x) => x !== d.id))} />{d.name}</label>)}</div></fieldset>;
}
export function OfferForm({ apps, dishes, offer }: { apps: Named[]; dishes: Named[]; offer?: { id: string; name: string; kind: "off" | "free"; app: string; from_day: string; to_day: string; dishes: string[] } }) {
  const [kind, setKind] = useState<string>(offer?.kind ?? "off"), [app, setApp] = useState(offer?.app ?? apps[0]?.id ?? ""), [on, setOn] = useState<string[]>(offer?.dishes ?? []);
  return (
    <Form button={offer ? "Save offer" : "Add offer"} action={async (v) => { await send(offer ? `/api/offers/${offer.id}` : "/api/offers", { name: v.name, kind, app, from_day: v.from, to_day: v.to, dishes: on }, offer ? "PUT" : "POST"); window.location.assign("/app/offers"); }}>
      <div className="fields"><Field label="What do you call it?" name="name" defaultValue={offer?.name} placeholder="$5 off $25" maxLength={200} /><Pick label="App" value={app} set={setApp}>{apps.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Pick><Pick label="What does the guest get?" value={kind} set={setKind}><option value="off">Money off</option><option value="free">A free item, such as buy one get one</option></Pick><Field label="First day" name="from" type="date" defaultValue={offer?.from_day} /><Field label="Last day" name="to" type="date" defaultValue={offer?.to_day} /></div>
      <DishTicks dishes={dishes} on={on} set={setOn} label={kind === "free" ? "Which item is free?" : "Which dishes is it on? Leave all empty for the whole order."} />
    </Form>
  );
}

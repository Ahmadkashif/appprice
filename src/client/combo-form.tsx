"use client";
import { useState } from "react";
import { cents, dollars } from "@/engine/money";
import { bundle } from "@/engine/price";
import { money, Pick, plainMoney } from "./bits";
import { Field, Form } from "./form";
import { send } from "./send";

type D = { id: string; name: string; food: number | null; pack: number; prices: Record<string, number> };
export function ComboForm({ apps, dishes, bag, combo }: { apps: { id: string; name: string; fees: number }[]; dishes: D[]; bag: number; combo?: { id?: string; name: string; app: string; dishes: string[]; price: number | null } }) {
  const [app, setApp] = useState(combo?.app ?? apps[0]!.id), [list, setList] = useState<string[]>(combo?.dishes ?? ["", ""]), [price, setPrice] = useState(plainMoney(combo?.price)), a = apps.find((x) => x.id === app)!, able = dishes.filter((d) => d.prices[app]);
  const got = list.flatMap((id) => { const d = able.find((x) => x.id === id); return d ? [d] : []; }), known = got.length === list.length && got.length > 1 && got.every((d) => d.food !== null), s = known ? bundle({ dishes: got.map((d) => ({ now: d.prices[app]!, food: d.food!, pack: d.pack })), bag }, { fees: a.fees, offers: 0 }, "0", 0) : null, p = cents(price);
  return (
    <Form button={combo?.id ? "Save combo" : "Add combo"} action={async (v) => { await send(combo?.id ? `/api/combos/${combo.id}` : "/api/combos", { name: v.name, app, dishes: list.filter(Boolean), price: money(price, "Combo price") }, combo?.id ? "PUT" : "POST"); window.location.assign("/app/combos"); }}>
      <div className="fields"><Field label="Name of the combo" name="name" defaultValue={combo?.name} maxLength={200} /><Pick label="App" value={app} set={setApp}>{apps.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Pick></div>
      <div className="fields">{list.map((id, n) => <Pick key={n} label={`Dish ${n + 1}`} value={able.some((d) => d.id === id) ? id : ""} set={(v) => setList(list.map((x, i) => (i === n ? v : x)))}><option value="">Choose a dish</option>{able.map((d) => <option key={d.id} value={d.id}>{d.name}, {dollars(d.prices[app]!)}</option>)}</Pick>)}</div>
      <p className="row">{list.length < 8 && <button type="button" className="quiet" onClick={() => setList([...list, ""])}>One more dish</button>}{list.length > 2 && <button type="button" className="quiet" onClick={() => setList(list.slice(0, -1))}>One fewer</button>}</p>
      <Field label="Combo price" name="price" value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" />
      <p role="status" className={s ? "note good" : undefined}>{s ? <>One by one these come to {dollars(s.apart)} and leave {dollars(s.leftApart)} in one bag. {p ? <>At {dollars(p)} the combo leaves <strong>{dollars(s.leftAt(p))}</strong>. </> : null}Under {dollars(s.lowest)} it loses money.</> : got.length > 1 && !known ? "One of these has no food cost yet, so we can't say what the combo leaves." : ""}</p>
    </Form>
  );
}

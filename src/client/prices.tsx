"use client";
import { useState } from "react";
import { cents, dollars } from "@/engine/money";
import { canLose, ENDINGS, left } from "@/engine/price";
import type { Kept, LineRow } from "@/product/books";
import { money, percent, Pick, plainMoney } from "./bits";
import { Field, Form } from "./form";
import { send } from "./send";

export function PlanForm({ apps }: { apps: { id: string; name: string; offers: number }[] }) {
  const [app, setApp] = useState(apps[0]!.id), [goal, setGoal] = useState("share"), [ending, setEnding] = useState<string>("49"), [offers, setOffers] = useState(false), a = apps.find((x) => x.id === app)!;
  return (
    <Form button="Suggest prices" action={async (v) => {
      const r = await send<{ list: { id: string } }>("/api/prices", { name: v.name, app, ending, offers: offers && a.offers > 0, limit: Math.round(percent(v.limit, "Your limit")), goal: goal === "same" ? { kind: "same" } : goal === "share" ? { kind: "share", pct: percent(v.pct, "Share to keep") } : { kind: "least", cents: money(v.least, "Amount to keep") } });
      window.location.assign(`/app/prices/${r.list.id}`);
    }}>
      <div className="fields"><Field label="Name this price list" name="name" defaultValue={`${a.name}, new prices`} key={a.id} maxLength={120} /><Pick label="For which app?" value={app} set={setApp}>{apps.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Pick></div>
      <fieldset><legend className="as-label">What should each dish leave you, after the app, food and packaging?</legend>
        <label className="tick"><input type="radio" name="goal" checked={goal === "share"} onChange={() => setGoal("share")} />A share of its app price</label>
        <label className="tick"><input type="radio" name="goal" checked={goal === "same"} onChange={() => setGoal("same")} />As many dollars as a sale at the counter</label>
        <label className="tick"><input type="radio" name="goal" checked={goal === "least"} onChange={() => setGoal("least")} />At least a set amount</label>
      </fieldset>
      <div className="fields">
        {goal === "share" && <Field label="Share to keep, %" name="pct" defaultValue="35" inputMode="decimal" hint="It still has to pay staff and rent." />}
        {goal === "least" && <Field label="Amount to keep" name="least" defaultValue="4.00" inputMode="decimal" />}
        <Field label="Your limit above the in-store price, %" name="limit" defaultValue="25" inputMode="numeric" hint="We never suggest a price over this. Guests do compare." />
        <Pick label="How should prices end?" value={ending} set={setEnding}>{Object.entries(ENDINGS).map(([k, e]) => <option key={k} value={k}>{e.label}</option>)}</Pick>
      </div>
      {a.offers > 0.001 && <label className="tick"><input type="checkbox" checked={offers} onChange={(e) => setOffers(e.target.checked)} />Make up for your offers too, about {(a.offers * 100).toFixed(1)}% of {a.name} sales</label>}
    </Form>
  );
}

const STATE: Record<string, string> = { fine: "Reaches your goal already", raise: "Reaches your goal", limit: "Stopped at your limit", never: "No price can reach this goal" };
/** The list as it stands. Every price can be changed, and what it leaves is worked out as you type. */
export function PriceEditor({ id, lines, rates, limit, editable, unsure = false }: { id: string; lines: LineRow[]; rates: Kept; limit: number; editable: boolean; /** The payouts don't confirm the fees. */ unsure?: boolean }) {
  const [rows, setRows] = useState(lines.map((l) => ({ ...l, text: plainMoney(l.chosen) }))), [error, setError] = useState(""), [busy, setBusy] = useState(false), [anyway, setAnyway] = useState(false), dirty = rows.some((r, i) => (cents(r.text) ?? -1) !== lines[i]!.chosen || !!r.ticked !== !!lines[i]!.ticked);
  const save = async (then?: "approve") => {
    setBusy(true); setError("");
    try {
      if (dirty) await send(`/api/prices/${id}`, { do: "lines", lines: rows.map((r) => ({ id: r.id, chosen: money(r.text, r.name), ticked: !!r.ticked })) }, "PATCH");
      if (then) await send(`/api/prices/${id}`, { do: "approve", ...(unsure ? { anyway } : {}) }, "PATCH");
      window.location.reload();
    } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  const shown = editable ? rows : rows.filter((r) => r.ticked && r.chosen !== r.now), count = rows.filter((r) => r.ticked && cents(r.text) !== r.now).length;
  return (
    <>
      <table className="stack prices"><thead><tr>{editable && <th scope="col"><span className="hide">Change it</span></th>}<th scope="col">Dish</th><th scope="col" className="n">In store</th><th scope="col" className="n">Now</th><th scope="col" className="n">New price</th><th scope="col" className="n">Leaves you</th><th scope="col">What that means</th></tr></thead><tbody>
        {shown.map((l) => { const i = rows.indexOf(l), p = cents(l.text), d = { now: l.now, store: l.store, food: l.food, pack: l.pack, bag: l.bag }, was = left(l.now, d, rates), will = p === null ? null : left(p, d, rates), up = p !== null && p > l.now, over = p !== null && l.store !== null && p > Math.floor((l.store * (100 + limit)) / 100), put = (x: Partial<(typeof rows)[number]>) => setRows(rows.map((r, n) => (n === i ? { ...r, ...x } : r))); return (
          <tr key={l.id}>{editable && <td className="tickcell"><input type="checkbox" aria-label={`Change ${l.name}`} checked={!!l.ticked} onChange={(e) => put({ ticked: e.target.checked ? 1 : 0 })} /></td>}<th scope="row">{l.name}{l.sold > 0 && <small>{l.sold} sold in four weeks</small>}</th>
            <td className="n" data-l="In store">{l.store === null ? "" : dollars(l.store)}</td><td className="n" data-l="Now">{dollars(l.now)}</td>
            <td className="n money" data-l="New price">{editable ? <input aria-label={`New price for ${l.name}`} inputMode="decimal" value={l.text} onChange={(e) => put({ text: e.target.value, ticked: 1 })} /> : <strong>{dollars(l.chosen)}</strong>}</td>
            <td className="n" data-l="Leaves you"><span><span className={was < 0 ? "loses" : undefined}>{dollars(was)}</span>{will !== null && will !== was && <> to <strong className={will < 0 ? "loses" : undefined}>{dollars(will)}</strong></>}</span></td>
            <td>{p === null ? <span className="loses">Give a price such as 12.99.</span> : p === l.suggested ? <>{STATE[l.state]}{unsure && l.state !== "never" && ", if the fees are right"}{l.state === "limit" && l.needed && <>. It would take {dollars(l.needed)}.</>}</> : over ? <span>Your own price, above your {limit}% limit.</span> : p < l.now ? "Lower than now." : p === l.now ? "No change." : "Your own price."}{up && will !== null && will > 0 && <small>{was <= 0 ? "Each sale brings nothing today, so any sale at the new price is better." : `Still ahead unless you lose more than ${Math.floor(canLose(was, will) * 100)} in 100 sales.`}</small>}</td></tr>); })}
      </tbody></table>
      {editable && <>{unsure && <label className="tick"><input type="checkbox" checked={anyway} onChange={(e) => setAnyway(e.target.checked)} />The payouts don&apos;t confirm these fees. I want the prices I ticked anyway.</label>}<p role="alert">{error}</p><p className="row"><button type="button" disabled={busy || !count || (unsure && !anyway)} onClick={() => void save("approve")}>Approve {count === 1 ? "1 new price" : `${count} new prices`}</button><button type="button" className="quiet" disabled={busy || !dirty} onClick={() => void save()}>Save for later</button></p><p><small>Approving puts your name on the list. Nothing changes in the app until you change it there.</small></p></>}
    </>
  );
}
export function LiveForm({ id, day }: { id: string; day: string }) {
  return <Form button="These prices are in the app" action={async (v) => { await send(`/api/prices/${id}`, { do: "live", day: v.day }, "PATCH"); window.location.reload(); }}><Field label="Since which day?" name="day" type="date" defaultValue={day} max={day} /></Form>;
}

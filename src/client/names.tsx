"use client";
import { useState } from "react";
import type { Unknown } from "@/product/books";
import { plural, usd } from "@/product/words";
import { send } from "./send";

/** Says which dish each name means. Our guess is offered, never saved by itself. */
export function NameMatcher({ unknown, dishes, apps }: { unknown: Unknown[]; dishes: { id: string; name: string }[]; apps: Record<string, string> }) {
  const [pick, setPick] = useState<Record<string, string>>(Object.fromEntries(unknown.map((u) => [u.name, u.near[0] ?? ""]))), [error, setError] = useState(""), [busy, setBusy] = useState(false), chosen = unknown.filter((u) => pick[u.name]);
  const save = async (set: { name: string; dish: string }[]) => { setBusy(true); setError(""); try { await send("/api/names", { set }); window.location.reload(); } catch (e) { setError((e as Error).message); setBusy(false); } };
  return (
    <>
      <table className="stack"><thead><tr><th scope="col">Name in the report</th><th scope="col" className="n">Sold</th><th scope="col">Which dish is it?</th></tr></thead><tbody>{unknown.slice(0, 200).map((u) => (
        <tr key={u.name}><th scope="row">{u.name}<br /><small>{u.apps.map((a) => apps[a] ?? a).join(", ")}</small></th><td className="n" data-l="Sold">{u.qty.toLocaleString("en-US")}{u.amount > 0 && <small>{usd(u.amount)}</small>}</td>
          <td className="wide"><select aria-label={`Dish for ${u.name}`} value={pick[u.name]} onChange={(e) => setPick({ ...pick, [u.name]: e.target.value })}><option value="">Decide later</option><option value="new">A dish of its own, add it</option><option value="none">Costs nothing, such as cutlery</option>{u.near.length > 0 && <optgroup label="Most like it">{u.near.map((id) => <option key={id} value={id}>{dishes.find((d) => d.id === id)?.name}</option>)}</optgroup>}<optgroup label="All dishes">{dishes.filter((d) => !u.near.includes(d.id)).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</optgroup></select></td></tr>
      ))}</tbody></table>
      <p role="alert">{error}</p>
      <p className="row"><button type="button" disabled={busy || !chosen.length} onClick={() => void save(chosen.map((u) => ({ name: u.name, dish: pick[u.name]! })))}>Save {plural(chosen.length, "name")}</button>
        {unknown.some((u) => !u.near.length) && <button type="button" className="quiet" disabled={busy} onClick={() => setPick(Object.fromEntries(unknown.map((u) => [u.name, pick[u.name] || "new"])))}>Set the rest to &ldquo;add as a dish&rdquo;</button>}</p>
    </>
  );
}

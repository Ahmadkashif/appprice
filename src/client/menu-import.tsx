"use client";
import { useMemo, useState } from "react";
import { type Guess, guess, missing, takeMenu } from "@/engine/read/columns";
import { openFile } from "@/engine/read/open";
import { plural, usd } from "@/product/words";
import { Area, Pick } from "./bits";
import { ColumnChooser } from "./columns";
import { Field } from "./form";
import { send } from "./send";

const show = (c: number | null) => (c === null ? "" : usd(c));
export function MenuImport({ shop }: { shop: { id: string; name: string }[] }) {
  const [rows, setRows] = useState<string[][]>([]), [g, setG] = useState<Guess | null>(null), [text, setText] = useState(""), [app, setApp] = useState(shop[0]?.id ?? ""), [error, setError] = useState(""), [same, setSame] = useState<string[]>([]), [busy, setBusy] = useState(false);
  const read = (bytes: Uint8Array, name: string) => { setError(""); try { const r = openFile(bytes, name)[0]?.rows ?? []; if (r.length < 2) throw new Error("Give the headings and at least one dish."); setRows(r); setG(guess(r, "menu")); } catch (e) { setG(null); setError((e as Error).message); } };
  const got = useMemo(() => (g ? takeMenu(rows, g) : null), [rows, g]), ok = g && !missing("menu", g.columns).length, hasApp = g?.columns.includes("app"), others = got?.rows.some((r) => r.store) ? shop.filter((a) => !hasApp || a.id !== app) : [];
  return (
    <>
      <div className="split even">
        <div><Area label="Paste from a spreadsheet" name="text" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Dish\tCategory\tIn-store price\tApp price\tFood cost\tPackaging"} hint="Copy the rows with their headings. Only the dish name is needed." /><button type="button" className="quiet" onClick={() => read(new TextEncoder().encode(text), "Pasted rows.csv")}>Read these rows</button></div>
        <Field label="Or choose a file" name="file" type="file" accept=".csv,.txt,.xlsx" required={false} hint="Your menu as CSV or Excel (.xlsx). Most tills can export one." onChange={async (e) => { const f = e.target.files?.[0]; if (f) read(new Uint8Array(await f.arrayBuffer()), f.name); }} />
      </div>
      <p role="alert">{error}</p>
      {g && got && <section className="sheet" aria-labelledby="check" style={{ marginTop: "1rem" }}>
        <h2 id="check">Check the columns</h2>
        <ColumnChooser rows={rows} head={g.head} columns={g.columns} kind="menu" set={(head, columns) => setG({ ...g, head, columns })} />
        {hasApp && <Pick label="Which app are the app prices for?" value={app} set={setApp}>{shop.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Pick>}
        {others.length > 0 && <fieldset><legend className="as-label">Where do you charge the in-store price today?</legend>{others.map((a) => <label key={a.id} className="tick"><input type="checkbox" checked={same.includes(a.id)} onChange={(e) => setSame(e.target.checked ? [...same, a.id] : same.filter((x) => x !== a.id))} />{a.name}</label>)}<p><small>Leave an app out if its prices differ. You can put them in later, dish by dish or with another list.</small></p></fieldset>}
        {ok && got.rows.length > 0 && <div className="scroll" tabIndex={0} role="region" aria-label="Dishes to add"><table><thead><tr><th scope="col">Dish</th><th scope="col">Category</th><th scope="col" className="n">In store</th><th scope="col" className="n">App</th><th scope="col" className="n">Food</th><th scope="col" className="n">Packaging</th></tr></thead><tbody>{got.rows.slice(0, 8).map((r) => <tr key={r.name}><th scope="row">{r.name}</th><td>{r.category}</td><td className="n">{show(r.store)}</td><td className="n">{show(r.app)}</td><td className="n">{show(r.food)}</td><td className="n">{show(r.pack)}</td></tr>)}</tbody></table>{got.rows.length > 8 && <p>And {got.rows.length - 8} more.</p>}</div>}
        {got.wrong.length > 0 && <details open><summary>{plural(got.wrong.length, "row")} left out</summary><ul>{got.wrong.slice(0, 10).map((w) => <li key={w.row}>Row {w.row}: {w.why}</li>)}</ul></details>}
        <p style={{ marginTop: "1rem" }}><button type="button" disabled={!ok || !got.rows.length || busy} onClick={async () => { setBusy(true); setError(""); try { const r = await send<{ added: number; updated: number }>("/api/dishes/import", { app: hasApp ? app : null, same: same.filter((a) => others.some((o) => o.id === a)), rows: got.rows }); window.location.assign(`/app/dishes?added=${r.added}&updated=${r.updated}`); } catch (e) { setError((e as Error).message); setBusy(false); } }}>Add {plural(got.rows.length, "dish", "dishes")}</button></p>
      </section>}
    </>
  );
}

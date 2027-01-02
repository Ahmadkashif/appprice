"use client";
import { useMemo, useState } from "react";
import { apps } from "@/engine/apps";
import { checkOf, sayCheck, sure } from "@/engine/check";
import { type Ask, asks } from "@/engine/read/asks";
import { alsoItems, type Field as Kept, FIELDS, type Guess, guess, type Kind, missing, takeItems, takeOrders } from "@/engine/read/columns";
import { openFile, type Sheet } from "@/engine/read/open";
import { plural, usd } from "@/product/words";
import { Pick } from "./bits";
import { ColumnChooser } from "./columns";
import { Field } from "./form";
import { send } from "./send";

type K = Exclude<Kind, "menu">;
const KINDS: Record<K, string> = { orders: "Orders, with sales and fees", items: "Items in each order", totals: "Item totals for some days" };
const lacks = (rows: string[][], k: K) => missing(k, guess(rows, k).columns).length;
/** The kind of report whose needed columns are all there. Item totals come last, as they say the least. */
const kindOf = (rows: string[][]): K => (["orders", "items", "totals"] as K[]).map((k) => ({ k, n: lacks(rows, k) })).reduce((a, b) => (b.n < a.n ? b : a)).k;

/** One thing about the columns that a person has to settle. */
function Question({ ask: a, g, set }: { ask: Ask; g: Guess; set: (g: Guess) => void }) {
  const title = a.name || `Column ${a.at + 1}, without a heading`, fits = (h: NonNullable<Ask["hint"]>) => (h.fits === h.told ? `the payout matches on every one of the ${h.told.toLocaleString("en-US")} orders` : `the payout matches on ${h.fits.toLocaleString("en-US")} of ${h.told.toLocaleString("en-US")} orders`);
  const choose = (v: string) => { if (v === "?") return; const columns = Array.from({ length: Math.max(g.columns.length, a.at + 1) }, (_, i) => (i === a.at ? ((v || null) as Kept | null) : g.columns[i] ?? null)); set({ ...g, columns, settled: [...(g.settled ?? []), a.at] }); };
  if (a.kind === "unit") return <li><Pick label={`${title}: dollars, or a share of the sales?`} value="?" set={(v) => v !== "?" && set({ ...g, unit: { ...g.unit, [a.at]: v as "money" | "share" } })} hint={`The first amount is ${a.first}. It doesn't move with the sales the way dollars would.`}><option value="?">Choose</option><option value="share">A share, so {a.first.replace(/^-/, "")} means {Number(a.first.replace(/[^\d.]/g, "")) > 1 ? Number(a.first.replace(/[^\d.]/g, "")) : Math.round(Number(a.first.replace(/[^\d.]/g, "")) * 1e4) / 100}% of the sales</option><option value="money">Dollars</option></Pick></li>;
  if (a.why === "rate") return <li><RateForm set={(taxRate) => set({ ...g, taxRate })} back={() => set({ ...g, tax: "out" })} /></li>;
  if (a.kind === "tax") return <li><Pick label={`Is the sales tax inside ${title}?`} value="?" set={(v) => v !== "?" && set({ ...g, tax: v as "in" | "out" })} hint="Look at one order in the app. If this figure is the food plus the tax, the tax is inside, and it is not yours to keep."><option value="?">Choose</option><option value="out">No, it is the food before tax</option><option value="in">Yes, the tax is inside</option></Pick></li>;
  const why = { unknown: "We don't know this column, and it holds money.", unread: "We can't read most of the amounts in it.", payer: "Who paid for it? Count it only if you did.", sales: "There are two sales figures that differ. One is in use already.", share: "", tax: "", rate: "" }[a.why];
  const list = FIELDS.orders.filter((f) => f.many && (a.why !== "payer" || f.field === "discount" || f.field === "gives"));
  return <li><Pick label={`What is "${title}"?`} value="?" set={choose} hint={`${why} It comes to ${usd(a.sum)} in this report.${a.hint ? ` As "${a.hint.field ? FIELDS.orders.find((f) => f.field === a.hint!.field)!.label : "Leave out"}", ${fits(a.hint)}.` : ""}`}><option value="?">Choose</option>{list.map((f) => <option key={f.field} value={f.field}>{f.label}</option>)}<option value="">{a.why === "payer" ? "Leave out, the app paid for it" : "Leave out, it is not taken from me"}</option></Pick></li>;
}
/** What was settled, by the reader or by a person, and a way back. */
function Settled({ g, names, set }: { g: Guess; names: string[]; set: (g: Guess) => void }) {
  const share = Object.entries(g.unit ?? {}).filter(([i, u]) => u === "share" && g.columns[+i]);
  if (!share.length && g.tax !== "in") return null;
  return <ul>{share.map(([i]) => <li key={i}>{names[+i] || `Column ${+i + 1}`} is read as a share of the sales. <button type="button" className="plain" onClick={() => set({ ...g, unit: { ...g.unit, [i]: "money" } })}>It is in dollars</button></li>)}{g.tax === "in" && <li>The sales tax is taken off the sales{g.taxRate ? `, at ${g.taxRate}%` : ""}. <button type="button" className="plain" onClick={() => set({ ...g, tax: "out", taxRate: undefined })}>The tax is not inside</button></li>}</ul>;
}
function RateForm({ set, back }: { set: (rate: number) => void; back: () => void }) {
  const [t, setT] = useState(""), n = Number(t.replace(/[%\s]/g, "")), ok = n > 0 && n <= 20;
  return <><Field label="The sales hold the sales tax, and the report doesn't say how much. What is your sales tax rate, %?" name="taxrate" inputMode="decimal" required={false} value={t} onChange={(e) => setT(e.target.value)} hint="State and local together, such as 8.25. We take it off the sales." /><p className="row"><button type="button" className="quiet" disabled={!ok} onClick={() => set(n)}>Use this rate</button><button type="button" className="quiet" onClick={back}>The tax is not inside</button></p></>;
}

/** Reads the file here in the browser, so that the columns can be put right before anything is sent. */
export function ReportImport({ shop, first }: { shop: { id: string; name: string }[]; first: string }) {
  const [app, setApp] = useState(first || shop[0]?.id || ""), [file, setFile] = useState<File | null>(null), [sheets, setSheets] = useState<Sheet[]>([]), [at, setAt] = useState(0), [kind, setKind] = useState<K>("orders"), [g, setG] = useState<Guess | null>(null), [also, setAlso] = useState(true), [from, setFrom] = useState(""), [to, setTo] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false), [paste, setPaste] = useState("");
  const rows = sheets[at]?.rows ?? [], start = (all: Sheet[], i: number) => { const k = kindOf(all[i]!.rows); setSheets(all); setAt(i); setKind(k); setG(guess(all[i]!.rows, k)); };
  const open = async (f: File) => { setError(""); try { const all = openFile(new Uint8Array(await f.arrayBuffer()), f.name); if (!all.length) throw new Error("There is nothing in this file."); setFile(f); start(all, 0); } catch (e) { setFile(null); setSheets([]); setError((e as Error).message); } };
  const got = useMemo(() => { if (!g || !rows.length) return null; return kind === "orders" ? { o: takeOrders(rows, g), i: null } : { o: null, i: takeItems(rows, kind, g) }; }, [g, rows, kind]);
  const need = g ? missing(kind, g.columns) : [], left = useMemo(() => (g && kind === "orders" && !missing("orders", g.columns).length ? asks(rows, g) : []), [g, rows, kind]), check = got?.o ? checkOf(got.o.orders) : null, items = useMemo(() => (kind === "orders" && rows.length ? alsoItems(rows) : null), [rows, kind]), n = got?.o ? got.o.orders.length : got?.i?.rows.length ?? 0, wrong = (got?.o ?? got?.i)?.wrong ?? [], name = shop.find((a) => a.id === app)?.name ?? "";
  const ready = !need.length && !left.length && (n > 0 || (got?.o?.charges.length ?? 0) > 0) && (kind !== "totals" || (from && to));
  async function save() {
    setBusy(true); setError("");
    const one = (k: K, x: Guess) => { const f = new FormData(); f.set("file", file!); f.set("about", JSON.stringify({ app, kind: k, sheet: sheets.length > 1 ? sheets[at]!.name : "", from, to, guess: x })); return send("/api/reports", f); };
    try { await one(kind, g!); if (items && also) await one("items", items); window.location.assign("/app/reports?added=1"); } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  const info = apps.find((a) => a.id === app);
  return (
    <>
      <div className="split even">
        <div>
          <Pick label="Which app is it from?" value={app} set={setApp}>{shop.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Pick>
          <Field label="The report" name="file" type="file" accept=".csv,.txt,.xlsx,.zip" required={false} onChange={(e) => { const f = e.target.files?.[0]; if (f) void open(f); }} hint="CSV, Excel (.xlsx) or a zip of them, up to 10 MB." />
          <details><summary>Paste rows instead</summary><p data-part="field"><label htmlFor="paste">Rows with their headings</label><textarea id="paste" rows={5} value={paste} onChange={(e) => setPaste(e.target.value)} /></p><button type="button" className="quiet" onClick={() => void open(new File([paste], "Pasted rows.csv"))}>Read these rows</button></details>
        </div>
        <div><h2>Where to find it</h2><p>{info ? info.reports : "Look for a report that lists each order with its fees, and one that lists the items in each order."}</p><p>Two reports are best: one with the orders and their fees, and one with the items in each order. Months may overlap. An order that is in two reports is counted once.</p></div>
      </div>
      <p role="alert">{error}</p>
      {g && rows.length > 0 && got && <section className="sheet" aria-labelledby="check">
        <h2 id="check">Check how we read it</h2>
        <div className="fields">
          {sheets.length > 1 && <Pick label="Which file in the zip?" value={String(at)} set={(v) => start(sheets, +v)}>{sheets.map((s, i) => <option key={i} value={i}>{s.name}</option>)}</Pick>}
          <Pick label="What does each row say?" value={kind} set={(v) => { setKind(v as K); setG(guess(rows, v as K)); }}>{Object.entries(KINDS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</Pick>
          {kind === "totals" && <><Field label="First day it covers" name="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /><Field label="Last day" name="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></>}
        </div>
        <p>Look at the choice above each column. Leave out the ones you don&apos;t need.</p>
        <ColumnChooser rows={rows} head={g.head} columns={g.columns} kind={kind} open={left.filter((a) => a.kind === "column")} set={(head, columns, at) => setG({ ...g, head, columns, ...(head === g.head && at !== undefined ? { settled: [...(g.settled ?? []), at] } : { settled: undefined, unit: undefined }) })} />
        {left.length > 0 && <section className="note" aria-labelledby="settle"><h3 id="settle">{left.length === 1 ? "One thing to settle first" : `${left.length} things to settle first`}</h3><ul className="settle">{left.map((a) => <Question key={`${a.kind}${a.at}${a.why}`} ask={a} g={g} set={setG} />)}</ul></section>}
        {kind === "orders" && !need.length && <Settled g={g} names={rows[g.head] ?? []} set={setG} />}
        {!need.length && got.o && <>
          <p className={left.length || !check || !sure(check) ? "note" : "note good"} role="status">{plural(got.o.orders.length, "order")}{got.o.charges.length > 0 && ` and ${plural(got.o.charges.length, "charge")} without an order`}. {got.o.told ? got.o.fits === got.o.told && check!.told === check!.orders ? `Sales less fees come to ${name}'s own payout on every one of them.` : `Sales less fees come to ${name}'s own payout on ${got.o.fits.toLocaleString("en-US")} of ${got.o.told.toLocaleString("en-US")}. ${sayCheck(check!, name)} You can add the report, and the results will say so.` : "The report gives no payout for each order, so we can't check the sum against it. You can add it, and the results will say that they are not confirmed."}</p>
          {got.o.orders.some((o) => o.off !== null && Math.abs(o.off) > 1) && <details><summary>Orders that don&apos;t add up</summary><ul>{got.o.orders.filter((o) => o.off !== null && Math.abs(o.off) > 1).slice(0, 8).map((o) => <li key={`${o.ref}${o.day}`}>{o.ref}, {o.day}: the payout is {usd(Math.abs(o.off!))} {o.off! > 0 ? "more" : "less"} than our sum.</li>)}</ul></details>}
          {rows.length > 1 && got.o.events.length !== got.o.orders.length || g.repeat === "same" ? <Pick label="When an order number is there more than once" value={g.repeat} set={(v) => setG({ ...g, repeat: v as Guess["repeat"] })}><option value="add">Each row adds something, such as a refund</option><option value="same">The same order is written again for each item</option></Pick> : null}
          {items && <label className="tick"><input type="checkbox" checked={also} onChange={(e) => setAlso(e.target.checked)} />This file also lists the items in each order. Add those too.</label>}
        </>}
        {!need.length && got.i && <p className="note good" role="status">{plural(got.i.rows.length, "row")} of items{kind === "items" && ` in ${plural(new Set(got.i.rows.map((r) => r.ref.toLowerCase())).size, "order")}`}.{kind === "totals" && " The fees of these days will be shared over the items, as the report doesn't say which order each was in."}</p>}
        {wrong.length > 0 && <details open={wrong.length > n / 10}><summary>{plural(wrong.length, "row")} left out</summary><ul>{wrong.slice(0, 10).map((w) => <li key={w.row}>Row {w.row}: {w.why}</li>)}{wrong.length > 10 && <li>And {wrong.length - 10} more.</li>}</ul></details>}
        <button type="button" disabled={!ready || busy} onClick={save}>{busy ? "Adding" : `Add this ${name} report`}</button>
      </section>}
    </>
  );
}

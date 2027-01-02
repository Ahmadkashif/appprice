import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { Act } from "@/client/bits";
import { LiveForm, PriceEditor } from "@/client/prices";
import { Print } from "@/client/print";
import { sayCheck, sure } from "@/engine/check";
import { Doubt } from "../../parts";
import { appName, type ApprovedRow, book, type Check, checkList, ENDINGS, goalWords, type Kept, listCheck, type ListRow } from "@/product/books";
import { askOwner, canDelete } from "@/product/finished";
import { APPROVED, getList } from "@/product/lists";
import { nice, pct, plural, usd } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { dayOf, today } from "@/server/zone";

export const metadata: Metadata = { title: "Price list" };
const SAY = { better: "Earns more", worse: "Earns less", "too soon": "Too soon to say" };
/** The range of sales change that fits, with the point where the higher price stops paying. */
function Span({ c }: { c: Check }) {
  const a = c.answer!, x = (v: number) => ((Math.max(-1, Math.min(1, v)) + 1) / 2) * 300;
  return <div className="range"><svg viewBox="0 0 300 34" preserveAspectRatio="none" role="img" aria-label={`Sales moved by ${pct(a.effect)}, and anything from ${pct(a.low)} to ${pct(a.high)} fits. You can lose ${pct(c.canLose)}.`}><rect width={x(-c.canLose)} height="34" fill="#fdeae6" /><rect x={x(-c.canLose)} width={300 - x(-c.canLose)} height="34" fill="#eef6d8" /><path d={`M${x(0)} 0V34`} stroke="#7d8670" strokeDasharray="3 3" /><path d={`M${x(-c.canLose)} 0V34`} stroke="#b3261a" strokeWidth="2.5" /><path d={`M${x(a.low)} 17H${x(a.high)}`} stroke="#20301a" strokeWidth="5" /><path d={`M${x(a.effect)} 7V27`} stroke="#20301a" strokeWidth="6" /></svg></div>;
}
export default async function Page({ params }: PageProps<"/app/prices/[id]">) {
  const ws = await pageWorkspace(), { id } = await params;
  if (!ws.data.find<ListRow>("price_list", id)) notFound();
  const { list: l, lines } = getList(ws, id), b = book(ws), kept = JSON.parse(l.rates) as Kept, name = appName(b, l.app), draft = l.state === "draft", check = l.live_on ? checkList(b, l, lines) : null;
  const c = listCheck(b, l), unsure = !sure(c);
  const out = draft ? b.dishes.filter((d) => !lines.some((x) => x.dish_id === d.id)) : [];
  const before = ws.data.list<ApprovedRow>("approved_prices", { where: { list_id: id }, desc: true });
  return (
    <>
      <p className="back no-print"><Link href="/app/prices">New prices</Link></p>
      <div className="row apart"><h1>{l.name}</h1>{!draft && <p className="row no-print" style={{ margin: 0 }}><a className="button quiet" href={`/api/prices/${id}/file`} download>Download as CSV</a><Print /></p>}</div>
      <p>For {name}. {goalWords(JSON.parse(l.goal), usd)}, at most {l.limit_pct}% above the in-store price. Prices end like {ENDINGS[l.ending].label}. {name} takes {pct(kept.fees, 1)}{kept.from === "orders" ? `, from your last ${kept.orders.toLocaleString("en-US")} delivery orders` : ", from the rate you gave"}{kept.offers > 0 && `, and your offers ${pct(kept.offers, 1)}`}.</p>
      {unsure && <Doubt list={[{ app: l.app, say: sayCheck(c, name) }]}>These prices rest on fees that may be too low, so a price that reaches your goal here may not reach it in truth. <Link href="/app/reports">Check the reports</Link></Doubt>}
      {!draft && <p className={unsure ? "note" : "note good"}>Approved by {l.approved_by} on {nice(l.approved_at && dayOf(ws, l.approved_at))}.{l.live_on && ` In ${name} since ${nice(l.live_on)}.`}</p>}
      {check && <section className="sheet" aria-labelledby="work"><h2 id="work">Did it work?</h2>
        {!check.hasItems ? <p>We need reports that list the items in each order. <Link href="/app/reports">Add one</Link>.</p> : check.rows.every((r) => !r.answer) ? <p>There is too little to compare yet. Add reports with at least two full weeks of orders since {nice(l.live_on)}, so from {nice(check.ready)} on.</p> : <>
          <p>Each dish is compared with the same number of weeks before, and with what the rest of your menu did over those days.</p>
          <table className="stack"><thead><tr><th scope="col">Dish</th><th scope="col" className="n">Price</th><th scope="col" className="n">Sold before and after</th><th scope="col">Change in sales that fits</th><th scope="col">In all</th></tr></thead><tbody>{check.rows.map((r) => <tr key={r.line.id}><th scope="row">{r.line.name}</th><td className="n" data-l="Price">{usd(r.line.now)} to {usd(r.line.chosen)}</td><td className="n" data-l="Sold">{r.answer ? <span>{r.answer.before} and {r.answer.after}<small>{r.answer.weeks} weeks each</small></span> : "Too few"}</td><td>{r.answer ? <><Span c={r} /><small>{pct(r.answer.low)} to {pct(r.answer.high)}. You can lose {pct(r.canLose)}.</small></> : <small>It needs {30} sold in the weeks before.</small>}</td><td><span className={`tag ${r.verdict === "too soon" ? "soon" : r.verdict}`}>{SAY[r.verdict]}</span></td></tr>)}</tbody></table>
          <p><small>The dark bar is every change in sales that fits your orders, nine times in ten. The red line is how much you can lose before the higher price earns less. We say &ldquo;earns more&rdquo; only when the whole bar is right of it. Weather, holidays and a new rival nearby are not taken out. <Link href="/method">How well this works</Link></small></p></>}
      </section>}
      <section className="sheet" aria-labelledby="lines"><h2 id="lines">{draft ? "Look at each price" : plural(lines.filter((x) => x.ticked && x.chosen !== x.now).length, "new price")}</h2><PriceEditor key={l.state} id={id} lines={lines} rates={kept} limit={l.limit_pct} editable={draft} unsure={unsure} /></section>
      {before.map((a) => <details key={a.id} className="sheet no-print"><summary>Approved before, by {a.approved_by} on {nice(dayOf(ws, a.approved_at))}</summary><p>{a.opened_by} opened the list again on {nice(dayOf(ws, a.created_at))}. These were the new prices:</p><ul>{(JSON.parse(a.lines) as { name: string; now: number; chosen: number }[]).map((x, i) => <li key={i}>{x.name}, {usd(x.now)} to {usd(x.chosen)}</li>)}</ul></details>)}
      {out.length > 0 && <details className="sheet"><summary>{plural(out.length, "dish", "dishes")} not in this list</summary><p>A dish needs a {name} price, an in-store price and a food cost.</p><ul>{out.map((d) => <li key={d.id}><Link href={`/app/dishes/${d.id}`}>{d.name}</Link></li>)}</ul></details>}
      {!draft && !l.live_on && <section className="sheet no-print" aria-labelledby="live"><h2 id="live">Put them in {name}</h2><p>We never touch your {name} menu. Change the prices there, then tell us the day. After two weeks of orders we can say whether each one worked.</p><LiveForm id={id} day={today(ws)} /></section>}
      <p className="row no-print">{!draft && (l.live_on ? <Act quiet method="PATCH" path={`/api/prices/${id}`} body={{ do: "not live" }}>They are not in the app after all</Act> : <Act quiet method="PATCH" path={`/api/prices/${id}`} body={{ do: "reopen" }}>Open it again to change prices</Act>)}{canDelete(ws, l) && <Do path={`/api/prices/${id}`} method="DELETE" confirm={`Delete ${l.name}?`} then="/app/prices">Delete this list</Do>}</p>
      {!canDelete(ws, l) && <p className="no-print"><small>{APPROVED} {askOwner(ws)}</small></p>}
    </>
  );
}

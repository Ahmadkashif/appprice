import type { Metadata } from "next";
import Link from "next/link";
import { DishForm, EMPTY } from "@/client/dish-form";
import { Bite } from "@/client/sub";
import { atCounter, grade } from "@/engine/price";
import { book, nowAt, rateDoubts } from "@/product/books";
import { plural, usd } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { Amount, Doubt, Filters, one, Pages, query, Start } from "../parts";

export const metadata: Metadata = { title: "Dishes" };
const EACH = 100, WORD = { loses: "Loses money", thin: "Thin", fine: "Fine" };
export default async function Page({ searchParams }: PageProps<"/app/dishes">) {
  const v = await searchParams, b = book(await pageWorkspace());
  if (!b.shop.ready) return <><h1>Dishes</h1><Start b={b} /></>;
  const show = one(v.show), q = one(v.q).trim().toLowerCase(), stock = b.stock.map(({ id, name, pack, size, unit }) => ({ id, name, pack, size, unit })), categories = [...new Set(b.dishes.map((d) => d.category).filter(Boolean))];
  const rows = b.dishes.map((d) => { const at = nowAt(b, d), counter = d.store === null || d.food === null ? null : atCounter({ now: 0, store: d.store, food: d.food, pack: d.pack, bag: 0 }), worst = at.flatMap((a) => (a.left === null ? [] : [a.left / a.price])).sort((x, y) => x - y)[0] ?? 9; return { d, at, counter, worst, grades: at.flatMap((a) => (a.left === null ? [] : [grade(a.left, a.price, counter)])) }; })
    .filter((r) => (!q || `${r.d.name} ${r.d.category}`.toLowerCase().includes(q)) && (show === "low" ? r.grades.some((g) => g !== "fine") : show === "missing" ? r.d.food === null || r.d.store === null || !r.at.length : true)).sort((x, y) => x.worst - y.worst || (x.d.name < y.d.name ? -1 : 1));
  const pages = Math.max(1, Math.ceil(rows.length / EACH)), page = Math.min(pages, Math.max(1, Number(one(v.page)) || 1)), added = Number(one(v.added)) || 0, updated = Number(one(v.updated)) || 0;
  return (
    <>
      <div className="row apart"><h1>Dishes</h1><p className="row" style={{ margin: 0 }}><Link className="button quiet" href="/app/dishes/import">Add from a spreadsheet</Link>{b.unknown.length > 0 && <Link className="button quiet" href="/app/names">Match {plural(b.unknown.length, "name")}</Link>}</p></div>
      {(added > 0 || updated > 0) && <p className="note good" role="status">{plural(added, "dish", "dishes")} added{updated > 0 && ` and ${updated} updated`}.</p>}
      <p>What one sale leaves you at today&apos;s prices, after the app, food and packaging. It is before your staff and rent. The thinnest come first.</p>
      <Doubt list={rateDoubts(b)} />
      {b.dishes.length > 0 && <><Filters label="Which dishes" at={`/app/dishes${query({ show })}`} items={[["/app/dishes", "All"], ["/app/dishes?show=low", "Thin or losing"], ["/app/dishes?show=missing", "Something missing"]]} />
      {b.dishes.length > 12 && <form className="row" role="search" style={{ marginBottom: "1rem" }}><input type="hidden" name="show" value={show} /><input type="search" name="q" aria-label="Find a dish" placeholder="Find a dish" defaultValue={one(v.q)} style={{ width: "min(100%, 18rem)" }} /><button className="quiet">Find</button></form>}
      <div className="sheet">{rows.length ? <table className="stack"><thead><tr><th scope="col">Dish</th><th scope="col" className="n">Food</th><th scope="col" className="n">In store</th><th scope="col" className="n">Leaves at the counter</th>{b.shop.apps.map((a) => <th scope="col" key={a.id}>{a.name}</th>)}</tr></thead><tbody>{rows.slice((page - 1) * EACH, page * EACH).map(({ d, at, counter }) => (
        <tr key={d.id}><th scope="row"><Link href={`/app/dishes/${d.id}`}>{d.name}</Link>{d.category && <><br /><small>{d.category}</small></>}</th><td className="n" data-l="Food">{d.food === null ? <Link href={`/app/dishes/${d.id}#edit`}>Add cost</Link> : usd(d.food)}</td><td className="n" data-l="In store">{d.store === null ? "Not given" : usd(d.store)}</td><td className="n" data-l="At the counter">{counter === null ? "" : usd(counter)}</td>
          {b.shop.apps.map((x) => { const a = at.find((y) => y.app === x.id); if (!a) return <td key={x.id} data-l={x.name}><small>No price there</small></td>; const g = a.left === null ? null : grade(a.left, a.price, counter); return <td key={x.id} data-l={x.name}><span>{a.left !== null && <Bite part={a.left / a.price} />}{usd(a.price)}{a.left !== null && <> leaves <Amount v={a.left} /></>} {g && g !== "fine" && <span className={`tag ${g}`}>{WORD[g]}</span>}</span></td>; })}</tr>
      ))}</tbody></table> : <p>{q ? "No dish matches that." : show === "low" ? "Nothing thin or losing. Every dish leaves at least half of what it leaves at the counter." : "Nothing is missing."}</p>}<Pages page={page} pages={pages} href={(n) => `/app/dishes${query({ show, q, page: n })}`} /></div></>}
      <details className="sheet" open={!b.dishes.length}><summary>Add a dish</summary><DishForm dish={EMPTY} apps={b.shop.apps} stock={stock} categories={categories} /></details>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { ComboForm } from "@/client/combo-form";
import { appName, type Book, book, comboSum, pairs, rateDoubts } from "@/product/books";
import type { BundleRow } from "@/product/records";
import { plural, usd } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { Doubt, Amount, comboParts, one, Start } from "../parts";

export const metadata: Metadata = { title: "Combos" };
export default async function Page({ searchParams }: PageProps<"/app/combos">) {
  const v = await searchParams, ws = await pageWorkspace(), b = book(ws);
  if (!b.shop.ready || !b.dishes.length) return <><h1>Combos</h1><Start b={b} /></>;
  const list = ws.data.list<BundleRow>("bundle", { desc: true }), often = pairs(b), name = (id: string) => b.dishes.find((d) => d.id === id)?.name ?? "A deleted dish", with_ = one(v.with).split(".").filter((id) => b.dishes.some((d) => d.id === id)).slice(0, 8), app = b.shop.apps.some((a) => a.id === one(v.app)) ? one(v.app) : b.shop.apps[0]!.id;
  return (
    <>
      <h1>Combos</h1><p>One bag, one delivery, a bigger order. A combo is worth it when it leaves more than the dish they would have bought on its own.</p><Doubt list={rateDoubts(b)} />
      {list.length > 0 && <div className="sheet"><table className="stack"><thead><tr><th scope="col">Combo</th><th scope="col" className="n">Price</th><th scope="col" className="n">One by one</th><th scope="col" className="n">Leaves you</th><th scope="col">Against selling just one of them</th></tr></thead><tbody>{list.map((c) => { const dishes = JSON.parse(c.dishes) as string[], s = comboSum(b, { app: c.app, price: c.price, dishes }); return (
        <tr key={c.id}><th scope="row"><Link href={`/app/combos/${c.id}`}>{c.name}</Link><br /><small>{appName(b, c.app)}: {dishes.map(name).join(", ")}</small></th><td className="n" data-l="Price">{usd(c.price)}</td><td className="n" data-l="One by one">{s ? usd(s.apart) : ""}</td><td className="n" data-l="Leaves you"><Amount v={s?.left ?? null} /></td><td>{s ? s.left > s.alone ? `${usd(s.left - s.alone)} more than the best one alone, which leaves ${usd(s.alone)}.` : <>{usd(s.alone - s.left)} less than the best one alone. {s.works ? `From ${usd(s.lowest)} it would be worth it.` : "These dishes don't work as a combo."}</> : "A food cost or an app price is missing."}</td></tr>); })}</tbody></table></div>}
      {often.length > 0 && <section className="sheet" aria-labelledby="often"><h2 id="often">Often ordered together</h2><ul className="next">{often.map((p) => <li key={p.app + p.a + p.b}><span>{name(p.a)} and {name(p.b)} <small>{appName(b, p.app)}, in {plural(p.n, "order")}</small></span><Link className="button quiet" href={`/app/combos?app=${p.app}&with=${p.a}.${p.b}#add`} aria-label={`Price as a combo: ${name(p.a)} and ${name(p.b)}`}>Price as a combo</Link></li>)}</ul></section>}
      <details className="sheet" id="add" open={!list.length || with_.length > 0}><summary>Add a combo</summary><ComboForm key={with_.join()} {...comboParts(b)} combo={with_.length > 1 ? { name: `${with_.map(name).join(" and ")}`.slice(0, 200), app, dishes: with_, price: null } : undefined} /></details>
    </>
  );
}

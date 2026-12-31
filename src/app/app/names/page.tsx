import type { Metadata } from "next";
import Link from "next/link";
import { Act } from "@/client/bits";
import { NameMatcher } from "@/client/names";
import { book, NONE } from "@/product/books";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Names" };
export default async function Page() {
  const b = book(await pageWorkspace());
  return (
    <>
      <p className="back"><Link href="/app/dishes">Dishes</Link></p><h1>Match the names in your reports</h1>
      <p>An app may call a dish something else than your menu does. Say once which dish a name means and we remember it for every report. We put forward the closest one, and nothing is matched until you save.</p>
      {b.unknown.length ? <div className="sheet"><NameMatcher unknown={b.unknown} dishes={b.dishes.map(({ id, name }) => ({ id, name }))} apps={Object.fromEntries(b.shop.apps.map((a) => [a.id, a.name]))} />{b.unknown.length > 200 && <p>These are the 200 sold most. The rest come up once these are saved.</p>}</div> : <p className="note good">Every name in your reports is matched.</p>}
      {b.names.length > 0 && <section className="sheet" aria-labelledby="done"><h2 id="done">Matched by you</h2><ul className="next">{b.names.map((n) => <li key={n.id}><span>{n.name} <small>is {!n.dish || n.dish === NONE ? "something that costs nothing" : b.dishes.find((d) => d.id === n.dish)?.name ?? "a dish you deleted"}</small></span><Act quiet method="POST" path="/api/names" body={{ set: [{ name: n.name, dish: null }] }} of={n.name}>Take back</Act></li>)}</ul></section>}
    </>
  );
}

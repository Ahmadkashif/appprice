import type { Metadata } from "next";
import { Do } from "@/client/account-forms";
import { IngredientForm } from "@/client/dish-form";
import { ShopForm } from "@/client/shop-form";
import { ingredients, shopOf } from "@/product/records";
import { usd } from "@/product/words";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Restaurant" };
export default async function Page({ searchParams }: PageProps<"/app/restaurant">) {
  const ws = await pageWorkspace(), s = shopOf(ws), stock = ingredients(ws);
  return (
    <>
      <h1>{s.ready ? "Your restaurant" : "Set up your restaurant"}</h1>{(await searchParams).saved && <p className="note good" role="status">Saved.</p>}
      <div className="sheet"><ShopForm shop={s} first={!s.ready} /></div>
      {stock.length > 0 && <section className="sheet" id="stock" aria-labelledby="st"><h2 id="st">Ingredients</h2><p>Change a price here and every dish with it in its recipe is costed again.</p>{stock.map((i) => <details key={i.id}><summary>{i.name}, {usd(i.pack)} for {i.size} {i.unit}</summary><IngredientForm i={{ id: i.id, name: i.name, pack: i.pack, size: i.size, unit: i.unit }} /><p style={{ marginTop: ".6rem" }}><Do path={`/api/ingredients/${i.id}`} method="DELETE" confirm={`Delete ${i.name}?`}>Delete ingredient</Do></p></details>)}</section>}
    </>
  );
}

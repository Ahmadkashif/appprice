import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { ComboForm } from "@/client/combo-form";
import { book } from "@/product/books";
import type { BundleRow } from "@/product/records";
import { pageWorkspace } from "@/server/page";
import { comboParts } from "../../parts";
export const metadata: Metadata = { title: "Combo" };
export default async function Page({ params }: PageProps<"/app/combos/[id]">) {
  const ws = await pageWorkspace(), c = ws.data.find<BundleRow>("bundle", (await params).id);
  if (!c) notFound();
  const b = book(ws), app = b.shop.apps.some((a) => a.id === c.app) ? c.app : b.shop.apps[0]!.id;
  return <><p className="back"><Link href="/app/combos">Combos</Link></p><h1>{c.name}</h1><div className="sheet"><ComboForm {...comboParts(b)} combo={{ id: c.id, name: c.name, app, dishes: JSON.parse(c.dishes), price: c.price }} /></div><Do path={`/api/combos/${c.id}`} method="DELETE" confirm={`Delete ${c.name}?`} then="/app/combos">Delete this combo</Do></>;
}

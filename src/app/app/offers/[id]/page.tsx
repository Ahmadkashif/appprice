import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { OfferForm } from "@/client/offer-form";
import { dishRows, type OfferRow, shopOf } from "@/product/records";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Offer" };
export default async function Page({ params }: PageProps<"/app/offers/[id]">) {
  const ws = await pageWorkspace(), o = ws.data.find<OfferRow>("offer", (await params).id);
  if (!o) notFound();
  return <><p className="back"><Link href="/app/offers">Offers</Link></p><h1>{o.name}</h1><div className="sheet"><OfferForm apps={shopOf(ws).apps} dishes={dishRows(ws).map(({ id, name }) => ({ id, name }))} offer={{ id: o.id, name: o.name, kind: o.kind, app: o.app, from_day: o.from_day, to_day: o.to_day, dishes: JSON.parse(o.dishes) }} /></div><Do path={`/api/offers/${o.id}`} method="DELETE" confirm={`Delete ${o.name}?`} then="/app/offers">Delete this offer</Do></>;
}

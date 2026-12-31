import type { Metadata } from "next";
import Link from "next/link";
import { MenuImport } from "@/client/menu-import";
import { shopOf } from "@/product/records";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Add the menu" };
export default async function Page() {
  const s = shopOf(await pageWorkspace());
  return <><p className="back"><Link href="/app/dishes">Dishes</Link></p><h1>Add your menu</h1><p>Dishes that are here already are updated, not doubled. An empty cell never wipes a figure.</p><MenuImport shop={s.apps.map(({ id, name }) => ({ id, name }))} /><p style={{ marginTop: "1.5rem" }}>No spreadsheet? <Link href="/app/dishes">Add dishes one by one</Link>, or <Link href="/app/reports">add an app report first</Link> and make dishes from the names in it.</p></>;
}

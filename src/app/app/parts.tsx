import Link from "next/link";
import type { ReactNode } from "react";
import type { Cut } from "@/client/sub";
import type { OrderResult, Sum } from "@/engine/profit";
import { type Fee, type Fees, FEES } from "@/engine/types";
import { type Book, priceOf, rateOf } from "@/product/books";
import { plural, usd } from "@/product/words";

export const FEE: Record<Fee, string> = { commission: "Commission", processing: "Card costs", marketing: "Ads", discount: "Your offers", refund: "Refunds and errors", other: "Other charges" };
/** The slices for some days. Ads and charges without an order are the app's part too. */
export const cutsOf = (s: Sum): Partial<Record<Cut, number>> => { const k = s.known; return { app: k.sales - k.kept - k.offers + s.charges, offers: k.offers, food: k.food, pack: k.pack + k.bag, own: k.profit - s.charges }; };
export const cutsOfOrder = (r: OrderResult): Partial<Record<Cut, number>> => ({ app: r.order.sales - r.kept - r.order.fees.discount, offers: r.order.fees.discount, food: r.food ?? 0, pack: r.pack + r.bag, own: r.profit ?? 0 });
export function Amount({ v }: { v: number | null }) { return v === null ? <span className="none">Not known</span> : <span className={v < 0 ? "loses" : undefined}>{usd(v)}</span>; }
export function FeeRows({ fees }: { fees: Fees }) { return FEES.filter((k) => fees[k]).map((k) => <tr key={k}><th scope="row">{FEE[k]}</th><td className="n">{usd(-fees[k])}</td></tr>); }

/** Said beside a result that the apps' own payouts don't confirm. Nothing when they do. */
export function Doubt({ list, children }: { list: { app: string; say: string }[]; children?: ReactNode }) { return list.length ? <div className="note" data-part="doubt"><p><strong>Not confirmed.</strong> {list.map((d) => d.say).join(" ")}{children && <> {children}</>}</p></div> : null; }

/** What stands between the owner and a full picture, most useful first. */
export function todo(b: Book): { text: string; href: string; go: string }[] {
  const out: { text: string; href: string; go: string }[] = [], sold = new Set(b.orders.flatMap((o) => o.lines.map((l) => l.dish))), costless = b.dishes.filter((d) => d.food === null), bare = b.orders.length > 0 && !b.orders.some((o) => o.lines.length) && !b.totals.length;
  if (!b.dishes.length) out.push({ text: "Add your menu with a food cost for each dish.", href: "/app/dishes/import", go: "Add the menu" });
  if (!b.orders.length) out.push({ text: "Add a report from one of your apps to see what it really took.", href: "/app/reports", go: "Add a report" });
  if (bare) out.push({ text: "Your orders don't say what was in them yet. Add the report that lists the items.", href: "/app/reports", go: "Add an item report" });
  if (b.unknown.length) out.push({ text: `${plural(b.unknown.length, "name")} in your reports ${b.unknown.length === 1 ? "is" : "are"} not matched to a dish.`, href: "/app/names", go: "Match names" });
  if (costless.length) out.push({ text: `${plural(costless.length, "dish has", "dishes have")} no food cost${costless.some((d) => sold.has(d.id)) ? ", so some orders can't be counted" : ""}.`, href: "/app/dishes?show=missing", go: "Fill in food costs" });
  return out;
}
export function Steps({ b }: { b: Book }) { const l = todo(b); return l.length ? <ul className="next">{l.map((t) => <li key={t.go}><span>{t.text}</span><Link className="button quiet" href={t.href}>{t.go}</Link></li>)}</ul> : null; }

/** The three things a new restaurant does first. */
export function Start({ b }: { b: Book }) {
  const steps = [[b.shop.ready, "Your apps and their rates", "Pick your plan on each app. It takes a minute.", "/app/restaurant", "Set up your restaurant"], [b.dishes.length > 0, "Your menu and food costs", "Paste it from a spreadsheet or add dishes one by one.", "/app/dishes/import", "Add the menu"], [b.orders.length > 0, "A report from an app", "Then you see what each order and dish really left you.", "/app/reports", "Add a report"]] as const, at = steps.findIndex((s) => !s[0]);
  return <section className="empty" aria-label="Getting started"><ol className="steps">{steps.map(([ok, name, what, href, go], n) => <li key={name} className={ok ? "done" : undefined}><h3>{name}{ok && ", done"}</h3><p>{what}</p>{n === at && <p><Link className="button" href={href}>{go}</Link></p>}</li>)}</ol></section>;
}
export function Filters({ items, at, label }: { items: [string, string][]; at: string; label: string }) { return <nav className="filters" aria-label={label}>{items.map(([href, name]) => <Link key={href} href={href} aria-current={href === at ? "page" : undefined}>{name}</Link>)}</nav>; }
export function Pages({ page, pages, href }: { page: number; pages: number; href: (n: number) => string }): ReactNode { return pages > 1 && <nav className="row" aria-label="Pages">{page > 1 && <Link className="button quiet" href={href(page - 1)}>Earlier page</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link className="button quiet" href={href(page + 1)}>Next page</Link>}</nav>; }
export const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
export const query = (q: Record<string, string | number>) => { const s = new URLSearchParams(Object.entries(q).filter(([, v]) => v !== "" && v !== 0).map(([k, v]) => [k, String(v)])).toString(); return s ? `?${s}` : ""; };
/** What the combo form needs to do its sums in the browser. */
export const comboParts = (b: Book) => ({ apps: b.shop.apps.map((a) => ({ id: a.id, name: a.name, fees: rateOf(b, a.id).fees })), bag: b.shop.bag, dishes: b.dishes.map((d) => ({ id: d.id, name: d.name, food: d.food, pack: d.pack, prices: Object.fromEntries(b.shop.apps.flatMap((a) => { const p = priceOf(b, d, a.id); return p ? [[a.id, p]] : []; })) })) });

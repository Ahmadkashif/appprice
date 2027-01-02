import { dollars } from "./money.ts";
import { type Order, taken } from "./types.ts";

/** Our sums against the app's own payouts. A missing payout is not a good one. */
export type Check = { orders: number; told: number; fits: number; /** What the payouts are under our sum, over the orders where they are, and what they are over it on the others. */ less: number; more: number };
export function checkOf(orders: (Pick<Order, "sales" | "fees"> & { off: number | null })[]): Check {
  const c: Check = { orders: 0, told: 0, fits: 0, less: 0, more: 0 };
  for (const o of orders) {
    if (o.off === null) { if (o.sales || taken(o.fees)) c.orders++; continue; }
    c.orders++; c.told++;
    if (Math.abs(o.off) <= 1) c.fits++; else if (o.off < 0) c.less -= o.off; else c.more += o.off;
  }
  return c;
}
/** True only when every order has a payout and our sum explains it. */
export const sure = (c: Check) => c.fits === c.orders;
const n = (x: number) => x.toLocaleString("en-US");
/** What is not confirmed, and by how much. Empty when everything is. */
export function sayCheck(c: Check, name: string): string {
  const off = c.told - c.fits, none = c.orders - c.told, out: string[] = [];
  if (off) out.push(`${name}'s own payouts come to ${[c.less && `${dollars(c.less)} less than our sum`, c.more && `${dollars(c.more)} more${c.less ? "" : " than our sum"}`].filter(Boolean).join(" on some orders and ")}${c.less && c.more ? " on others" : ""}, on ${n(off)} of ${n(c.orders)} orders.${c.less ? " Something may be taken that the columns don't show, such as an extra fee or an offer." : ""}`);
  if (none) out.push(none === c.orders ? `${name}'s report gives no payout for ${none === 1 ? "this order" : `these ${n(none)} orders`}, so a fee it doesn't list would not show here.` : `${n(none)} of ${n(c.orders)} ${name} orders ${none === 1 ? "has" : "have"} no payout in the report, so a fee it doesn't list would not show here.`);
  return out.join(" ");
}

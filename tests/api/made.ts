import { guess, type Kind } from "@/engine/read/columns";
import { csvRows } from "@/engine/read/sheet";
import { upload } from "./helpers";
import type { Person } from "./helpers";

/** Made-up input for the tests. */
export const shop = { bag: 50, nyc: false, apps: [{ id: "doordash", name: "DoorDash", plan: "Plus", delivery: 25, pickup: 6 }, { id: "ubereats", name: "Uber Eats", plan: "Premium", delivery: 30, pickup: 7 }] };
export const orders = `Order ID,Date,Order type,Subtotal,Commission,Customer discounts,Error charges,Marketing fee,Net payout
A1,2026-11-02,Delivery,24.00,-6.00,0,0,0,18.00
A2,2026-11-03,Delivery,14.00,-3.50,-5.00,0,0,5.50
A3,2026-11-04,Pickup,10.00,-0.60,0,0,0,9.40
,2026-11-05,,0,0,0,0,-30.00,-30.00`;
export const items = `Order ID,Item name,Quantity,Total price
A1,Wings,1,14.00
A1,Fries,2,10.00
A2,Wings (10 pc),1,14.00
A3,Wings,1,10.00
A3,Napkins,1,0`;
export const about = (text: string, kind: Exclude<Kind, "menu">, app = "doordash", more: object = {}) => { const rows = csvRows(text); return { app, kind, guess: guess(rows, kind), ...more }; };
export function report(text: string, kind: Exclude<Kind, "menu">, { app = "doordash", name = `${kind}.csv`, ...more }: { app?: string; name?: string; from?: string; to?: string } = {}) { const f = upload(name, new TextEncoder().encode(text)); f.set("about", JSON.stringify(about(text, kind, app, more))); return f; }
export async function restaurant(p: Person) { await p.ok("PUT", "/api/shop", shop); }
/** A restaurant with a menu and one small report, all sums small enough to check by hand. */
export async function filled(p: Person) {
  await restaurant(p);
  const wings = (await p.ok("POST", "/api/dishes", { name: "Wings", store: 1200, food: 400, pack: 30, prices: { doordash: 1400 } })).dish.id as string, fries = (await p.ok("POST", "/api/dishes", { name: "Fries", store: 450, food: 90, pack: 10, prices: { doordash: 500 } })).dish.id as string;
  await p.ok("POST", "/api/reports", report(orders, "orders")); await p.ok("POST", "/api/reports", report(items, "items"));
  return { wings, fries };
}

import { type Person, upload } from "./helpers";
import { report, restaurant } from "./made";

const list = async (p: Person) => { await p.ok("POST", "/api/dishes", { name: `SECRET-A ${Math.random()}`, store: 1200, food: 300, prices: { doordash: 1200 } }); await restaurant(p); return (await p.ok("POST", "/api/prices", { name: "SECRET-A", app: "doordash", limit: 40, ending: "99", goal: { kind: "same" } })).list.id as string; };
const two = async (p: Person) => { await restaurant(p); return Promise.all(["x", "y"].map(async (n) => (await p.ok("POST", "/api/dishes", { name: `SECRET-A ${n}${Math.random()}`, food: 1, prices: { doordash: 100 } })).dish.id as string)); };
const offer = { name: "SECRET-A", kind: "off", app: "doordash", from_day: "2026-11-01", to_day: "2026-11-30", dishes: [] };
/**
 * One line for each address with an id in it. `make` creates the thing as its owner and returns its address.
 * The isolation test tries every method on it from another workspace. A route that is missing here fails the test.
 */
export const cases: Record<string, { make: (p: Person) => Promise<string>; change?: unknown }> = {
  "/api/files/[id]": { make: async (p) => `/api/files/${(await p.ok("POST", "/api/files", upload("secret.csv", new TextEncoder().encode("a,b")))).file.id}` },
  "/api/dishes/[id]": { make: async (p) => `/api/dishes/${(await p.ok("POST", "/api/dishes", { name: "SECRET-A" })).dish.id}`, change: { name: "stolen" } },
  "/api/ingredients/[id]": { make: async (p) => `/api/ingredients/${(await p.ok("POST", "/api/ingredients", { name: "SECRET-A", pack: 100, size: 1, unit: "lb" })).ingredient.id}`, change: { name: "stolen", pack: 1, size: 1, unit: "lb" } },
  "/api/reports/[id]": { make: async (p) => { await restaurant(p); return `/api/reports/${(await p.ok("POST", "/api/reports", report("Order ID,Date,Subtotal,Commission\nSECRET-A1,2026-11-02,24.00,6.00", "orders"))).report.id}`; } },
  "/api/offers/[id]": { make: async (p) => { await restaurant(p); return `/api/offers/${(await p.ok("POST", "/api/offers", offer)).offer.id}`; }, change: offer },
  "/api/combos/[id]": { make: async (p) => `/api/combos/${(await p.ok("POST", "/api/combos", { name: "SECRET-A", app: "doordash", dishes: await two(p), price: 500 })).combo.id}`, change: { name: "stolen", app: "doordash", dishes: ["a", "b"], price: 1 } },
  "/api/prices/[id]": { make: async (p) => `/api/prices/${await list(p)}`, change: { do: "approve" } },
  "/api/prices/[id]/file": { make: async (p) => `/api/prices/${await list(p)}/file` },
};


/** Routes that do not need a workspace. Everything else must answer 401 to a stranger. */
export const open = ["/api/auth/[...all]", "/api/health", "/api/sample", "/api/billing/webhook", "/api/contact"];

/** Money is whole cents. What an app takes is a positive number; money it gives back is negative. */
export type App = string;
export type OrderKind = "delivery" | "pickup";
export type Fees = {
  /** The app's commission or service fee, and any tax on it. */
  commission: number;
  processing: number;
  /** Ads and marketing charged to this order. */
  marketing: number;
  /** Discounts the restaurant paid for. */
  discount: number;
  /** Refunds and error charges taken from the restaurant. */
  refund: number;
  /** Anything else. Positive takes money away. */
  other: number;
};
export const FEES = ["commission", "processing", "marketing", "discount", "refund", "other"] as const;
export type Fee = (typeof FEES)[number];
export type Line = { name: string; dish: string | null; qty: number; /** What the lines came to, or null when the report gives none. */ amount: number | null };
export type Order = { id: string; ref: string; app: App; day: string; kind: OrderKind; sales: number; fees: Fees; paid: number | null; lines: Line[] };
/** Money the app took or gave that belongs to no order, such as ads. Positive takes money away. */
export type Charge = { id: string; app: App; day: string; what: string; amount: number };
/** The app's totals for each item over some days, for reports that don't say which order an item was in. */
export type ItemTotals = { id: string; app: App; from: string; to: string; lines: Line[] };
/** What one of a dish costs to make and to pack. Null is "not known", which is never the same as free. */
export type Cost = { food: number | null; pack: number };
export type Dish = { id: string; name: string; aliases: string[]; category: string; store: number | null; cost: Cost };
export type Promo = { id: string; name: string; /** "off": money off the price. "free": an item given free, whose price is the discount. */ kind: "off" | "free"; app: App; from: string; to: string; /** Empty: the offer is on the whole order. */ dishes: string[] };
export const noFees = (): Fees => ({ commission: 0, processing: 0, marketing: 0, discount: 0, refund: 0, other: 0 });
export const taken = (f: Fees) => FEES.reduce((n, k) => n + f[k], 0);
export const addFees = (a: Fees, b: Fees): Fees => { const out = noFees(); for (const k of FEES) out[k] = a[k] + b[k]; return out; };

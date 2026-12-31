/** Everything a product changes first. Safe to import anywhere: no secrets here. */
export type Limits = { members: number; storageMb: number } & Record<string, number>;
export type Plan = {
  id: string;
  name: string;
  /** Shown to buyers. The amount charged is set in Stripe under the price id. */
  monthly: number;
  currency: string;
  /** Name of the environment variable that holds the Stripe price id. */
  stripePriceEnv?: string;
  limits: Limits;
};

export const product = {
  name: "AppPrice",
  /** Short, lower case. Used for cookies and file names. */
  slug: "appprice",
  port: 5228,
  trialDays: 14,
  /** What a new workspace gets during its trial, and what a sample workspace gets. */
  trial: { id: "trial", name: "Free trial", monthly: 0, currency: "USD", limits: { members: 5, storageMb: 100, dishes: 150 } } as Plan,
  plans: [
    { id: "standard", name: "Standard", monthly: 29, currency: "USD", stripePriceEnv: "STRIPE_PRICE_STANDARD", limits: { members: 3, storageMb: 500, dishes: 150 } },
    { id: "big", name: "Big menu", monthly: 49, currency: "USD", stripePriceEnv: "STRIPE_PRICE_BIG", limits: { members: 10, storageMb: 2000, dishes: 1000 } },
  ] as Plan[],
  uploads: {
    maxMb: 10,
    /** Checked against the bytes of the file, not its name. */
    types: ["text/csv", "text/plain", "application/zip", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  },
};

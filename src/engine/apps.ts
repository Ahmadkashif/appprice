/** Starting rates, seen through search results on 2026-12-31 and not read on the apps' own pages. Every rate can be changed. */
export type Plan = { name: string; delivery: number; pickup: number };
export type AppInfo = { id: string; name: string; plans: Plan[]; source: string; checked: string; pickupNote: string; reports: string };
export const apps: AppInfo[] = [
  { id: "doordash", name: "DoorDash", checked: "2026-12-31", source: "https://merchants.doordash.com/en-us/pricing", plans: [{ name: "Basic", delivery: 15, pickup: 6 }, { name: "Plus", delivery: 25, pickup: 6 }, { name: "Premier", delivery: 30, pickup: 6 }],
    pickupNote: "DoorDash gives the lower pickup rate when your pickup prices match the prices in your restaurant. Keep pickup prices as they are and raise only delivery prices.", reports: "Merchant Portal, then Reports, then Create report. Choose Financials for the orders and Product Mix for the items." },
  { id: "ubereats", name: "Uber Eats", checked: "2026-12-31", source: "https://merchants.ubereats.com/us/en/pricing/", plans: [{ name: "Lite", delivery: 20, pickup: 7 }, { name: "Plus", delivery: 25, pickup: 7 }, { name: "Premium", delivery: 30, pickup: 7 }],
    pickupNote: "Uber Eats charges less for pickup when it has checked that your pickup prices match your restaurant's. Keep pickup prices as they are and raise only delivery prices.", reports: "Uber Eats Manager, then Payments or Reports. Choose Payment details, for orders and for items." },
  { id: "grubhub", name: "Grubhub", checked: "", source: "", plans: [], pickupNote: "Grubhub's rates differ from one agreement to the next. Take yours from your agreement.", reports: "Grubhub for Restaurants, then Financials. Download the transactions." },
];
export const appName = (id: string) => apps.find((a) => a.id === id)?.name ?? id;

/** New York City's limits, read in the city's own notice for restaurants. */
export const nyc = { source: "https://www.nyc.gov/assets/dca/downloads/pdf/about/FeeCapFlyer-April2026.pdf", delivery: 15, basic: 5, enhanced: 20, card: 3 };

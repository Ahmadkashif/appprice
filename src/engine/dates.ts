/** Days are "2026-10-03". All sums are in UTC, so no clock change can move a day. */
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const day = (t: number) => new Date(t).toISOString().slice(0, 10);
export const isDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(ms(d)) && day(ms(d)) === d;
export const addDays = (d: string, n: number) => day(ms(d) + n * 86_400_000);
export const daysBetween = (a: string, b: string) => Math.round((ms(b) - ms(a)) / 86_400_000);
export const monthEnd = (d: string) => day(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 0));
export const weekday = (d: string) => new Date(ms(d)).getUTCDay();
export const monthOf = (d: string) => d.slice(0, 7);
export const days = (from: string, to: string) => daysBetween(from, to) + 1;

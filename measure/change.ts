/**
 * How well does "did the new price work?" hold up on real sales?
 *   python3 -I measure/tocsv.py online-retail-ii.xlsx retail.csv
 *   node measure/change.ts retail.csv tune|test
 * The products are split in two by their code. SPREAD in src/engine/change.ts was set on "tune". "test" was scored once.
 */
import { readFileSync } from "node:fs";
import { didItWork, findChanges, type Sale, SPREAD } from "../src/engine/change.ts";
import { addDays, days } from "../src/engine/dates.ts";

const [file, half = "tune"] = process.argv.slice(2), sales: Sale[] = [], seen = new Set<string>();
for (const line of readFileSync(file!, "utf8").split(/\r?\n/)) {
  const c = line.split(","); if (c.length < 6 || !/^\d{6}$/.test(c[0]!) || !/^\d{5}/.test(c[1]!) || +c[2]! <= 0 || +c[4]! <= 0) continue;
  // One line of one order counts as one sale, as a dish in a food order does. This shop also sells by the box.
  const key = `${c[0]}|${c[1]}`; if (seen.has(key)) continue; seen.add(key);
  sales.push({ day: c[3]!, dish: c[1]!.toUpperCase(), qty: 1, price: +c[4]! });
}
const first = sales.reduce((d, s) => (s.day < d ? s.day : d), "9"), last = sales.reduce((d, s) => (s.day > d ? s.day : d), "0");
const hash = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7), by = new Map<string, Sale[]>();
for (const s of sales) (by.get(s.dish) ?? by.set(s.dish, []).get(s.dish)!).push(s);
const busy = [...by].filter(([, l]) => l.length >= 250).map(([d]) => d), mine = busy.filter((d) => hash(d) % 2 === (half === "test" ? 1 : 0));
console.log(`${sales.length} sales lines, ${by.size} products, ${busy.length} sold 250 times or more, ${mine.length} in the ${half} half, ${first} to ${last}`);

const changes = new Map(busy.map((d) => [d, findChanges(by.get(d)!, d)]));
/** Products whose price stood still for eight weeks around a day. */
const still = (day: string) => new Set(busy.filter((d) => !changes.get(d)!.some((c) => c.day > addDays(day, -57) && c.day < addDays(day, 57))));
const dayList: string[] = []; for (let d = addDays(first, 60); d < addDays(last, -60); d = addDays(d, 7)) dayList.push(d);
const daily = new Map(busy.map((d) => { const m = new Map<string, number>(); for (const s of by.get(d)!) m.set(s.day, (m.get(s.day) ?? 0) + 1); return [d, m]; }));
/** One product and all the still ones together, day by day, for eight weeks each way. */
const REST = new Set(["rest"]), restOf = new Map<string, Map<string, number>>();
function rest(day: string, quiet: Set<string>) { let r = restOf.get(day); if (!r) { r = new Map(); for (const d of quiet) for (const [x, n] of daily.get(d)!) r.set(x, (r.get(x) ?? 0) + n); restOf.set(day, r); } return r; }
function window(day: string, dish: string, quiet: Set<string>): Sale[] {
  const out: Sale[] = [], own = daily.get(dish)!, all = rest(day, quiet);
  for (let d = addDays(day, -56); d < addDays(day, 56); d = addDays(d, 1)) { const q = own.get(d) ?? 0, r = (all.get(d) ?? 0) - (quiet.has(dish) ? q : 0); if (q) out.push({ day: d, dish, qty: q, price: 1 }); if (r) out.push({ day: d, dish: "rest", qty: r, price: 1 }); }
  return out;
}
const stillOn = new Map<string, Set<string>>(), quietOn = (day: string) => stillOn.get(day) ?? stillOn.set(day, still(day)).get(day)!;
const pct = (n: number) => `${(n * 100).toFixed(1)}%`, mid = (l: number[]) => [...l].sort((a, b) => a - b)[l.length >> 1]!;

for (const spread of half === "tune" ? [0, 0.5, 1, 1.5, 2, 2.5] : [SPREAD]) {
  // 1. Nothing changed: the right answer is "no effect".
  let n = 0, inside = 0; const ours: number[] = [], simple: number[] = [], wide: number[] = [];
  dayList.forEach((day, i) => {
    const quiet = quietOn(day);
    for (const d of mine) if (quiet.has(d) && (hash(d) + i) % 5 === 0) {
      const a = didItWork(window(day, d, quiet), { dish: d, day, from: 1, to: 1 }, REST, addDays(day, -56), addDays(day, 55), spread);
      if (!a) continue;
      n++; if (a.low <= 0 && a.high >= 0) inside++; ours.push(Math.abs(a.effect)); simple.push(Math.abs(a.after / a.before - 1)); wide.push(a.high - a.low);
    }
  });
  // 2. Real price rises: does the range from the first four weeks hold what weeks five to eight show?
  let m = 0, held = 0, spoke = 0, right = 0, simpleRight = 0, simpleSpoke = 0; const missOurs: number[] = [], missSimple: number[] = [];
  for (const d of mine) for (const c of changes.get(d)!) {
    if (c.to <= c.from || c.to / c.from > 1.6 || c.day < addDays(first, 56) || c.day > addDays(last, -56)) continue;
    if (changes.get(d)!.some((x) => x !== c && x.day > addDays(c.day, -29) && x.day < addDays(c.day, 56))) continue;
    const w = window(c.day, d, quietOn(c.day)), four = didItWork(w, c, REST, addDays(c.day, -28), addDays(c.day, 27), spread);
    if (!four) continue;
    // The later weeks, moved next to the same weeks before.
    const later = didItWork(w.filter((s) => s.day < c.day || s.day >= addDays(c.day, 28)).map((s) => (s.day >= c.day ? { ...s, day: addDays(s.day, -28) } : s)), c, REST, addDays(c.day, -28), addDays(c.day, 27), 0);
    if (!later) continue;
    m++; if (four.low <= later.effect && later.effect <= four.high) held++;
    missOurs.push(Math.abs(four.effect - later.effect)); missSimple.push(Math.abs(four.after / four.before - 1 - later.effect));
    // Half of each price is taken as cost: the rise pays while sales fall by less than this.
    const cost = c.from * 0.5, lose = 1 - (c.from - cost) / (c.to - cost), truth = later.effect > -lose;
    if (four.low > -lose || four.high < -lose) { spoke++; if ((four.low > -lose) === truth) right++; }
    simpleSpoke++; if ((four.after / four.before - 1 > -lose) === truth) simpleRight++;
  }
  console.log(`\nspread ${spread}\n no price change: ${n} cases. Range holds "no effect" in ${pct(inside / n)}. Middle miss: ours ${pct(mid(ours))}, plain before and after ${pct(mid(simple))}. Middle width ${pct(mid(wide))}`);
  console.log(` real price rises: ${m}. Range from weeks 1-4 holds weeks 5-8 in ${pct(held / m)}. Middle miss: ours ${pct(mid(missOurs))}, plain ${pct(mid(missSimple))}`);
  console.log(` better or worse: ours answered ${spoke} of ${m}, right ${right} (${pct(right / spoke)}). Plain before and after: ${simpleRight} of ${simpleSpoke} (${pct(simpleRight / simpleSpoke)})`);
}

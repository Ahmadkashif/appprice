import { cents } from '../money.ts'
import { taken } from '../types.ts'
import { type Field, type Guess, headed, isMoney, type OrdersRead, proven, shares, TAX_IN, takeOrders } from './columns.ts'

/** Something about the columns that only a person can settle. Nothing is saved while one is open. */
export type Ask = {
  kind: 'column' | 'unit' | 'tax'; at: number; /** The heading as the file has it. */ name: string;
  /** unknown: we don't know the heading. unread: we can't read most of it. payer: who paid for the offer? sales: a second sales figure. share: dollars or a share? tax: is it in the sales? rate: it is, but how much? */
  why: 'unknown' | 'unread' | 'payer' | 'sales' | 'share' | 'tax' | 'rate';
  /** What the amounts come to. */ sum: number; /** The first amount in it. */ first: string;
  /** What makes the payouts fit: a kind of money, or "" to leave it out. */ hint?: { field: Field | ''; fits: number; told: number };
}
const YOURS = /\byou(r|rs)?\b|merchant|restaurant|\bstore\b|\bshop\b|owner/i, NOT_TAXED = /sub-?total|excl|before|pre-?tax|without|net of|food|\bnet\b/i
const COUNTS = /\b(id|uuid|no|num|number|#|zip|phone|postcode|qty|quantity|count|items?|guests?|min|mins|minutes|time|year|month|week|hour|rating|stars?|distance|miles)\b/i
const firstOf = (cells: string[]) => cells.find((c) => cents(c)) ?? cells.find((c) => c.trim()) ?? ''

export function asks(rows: string[][], g: Guess): Ask[] {
  const names = rows[g.head] ?? [], body = rows.slice(g.head + 1).filter((r) => r.join('').trim() && !/^\s*(grand |sub-?)?totals?\b/i.test(r.find((c) => c.trim()) ?? '')), wide = Math.min(120, body.reduce((n, r) => Math.max(n, r.length), names.length)), out: Ask[] = []
  if (!g.columns.includes('sales')) return out
  const cells = (i: number) => body.map((r) => (r[i] ?? '').trim()).filter((c) => c && !/^(n\/?a|-+|none|null)$/i.test(c)), sumOf = (i: number) => body.reduce((n, r) => n + (cents(r[i] ?? '') ?? 0), 0), said = (i: number) => g.settled?.includes(i)
  const read = takeOrders(rows, g), good = proven(read), money = (f: Field | null) => !!f && ['sales', 'tax', 'tip', 'gives', 'commission', 'processing', 'marketing', 'discount', 'refund', 'other'].includes(f)
  for (let i = 0; i < wide; i++) {
    if (said(i)) continue
    const f = g.columns[i] ?? null, name = (names[i] ?? '').trim(), is = headed(name, 'orders'), all = cells(i), add = (why: Ask['why']) => out.push({ kind: 'column', at: i, name, why, sum: sumOf(i), first: firstOf(all) })
    const some = all.filter((c) => cents(c) || /^-?\d+(\.\d+)?\s*%$/.test(c)), mostly = some.length > 0 && all.filter((c) => isMoney(c) || /%$/.test(c)).length * 2 >= all.length, exact = some.some((c) => /[$.(),%-]/.test(c))
    if (f === 'discount') { if (some.length && !YOURS.test(name) && !good) add('payer'); continue }
    if (f === 'what' || f === 'kind') { if (mostly && some.some((c) => /[$.]\d/.test(c))) add('unknown'); continue }
    if (f || is === 'skip' || !some.length) continue
    if (!mostly) { if (money(is as Field)) add('unread'); continue }
    if (is === 'sales') { // Two figures that agree, with or without the tax, say the same thing.
      const mine = g.columns.reduce((n, c, k) => n + (c === 'sales' ? sumOf(k) : 0), 0), tax = g.columns.reduce((n, c, k) => n + (c === 'tax' ? Math.abs(sumOf(k)) : 0), 0), this_ = sumOf(i), near = (x: number) => Math.abs(this_ - x) <= Math.max(1, body.length)
      if (!near(mine) && !near(mine + tax) && !near(mine - tax)) add('sales'); continue
    }
    if (is === 'paid') continue
    if (is === 'ask') add('payer')
    else if (is === null || money(is as Field) || exact) { if (exact || !COUNTS.test(name)) add('unknown') }
  }
  // With a payout to check against we can say which answer fits, for up to three columns at once.
  const open = out.filter((a) => a.why !== 'sales' && a.why !== 'unread')
  if (read.told && open.length && open.length <= 3) {
    const tries = open.reduce<(Field | '')[][]>((l, a) => l.flatMap((x) => (a.why === 'payer' ? ['discount', ''] as const : ['other', 'gives', ''] as const).map((c) => [...x, c])), [[]])
    const cost = (r: OrdersRead) => r.orders.reduce((n, o) => n + taken(o.fees), 0)
    let best: { t: (Field | '')[]; r: OrdersRead } | null = null, twin = false
    for (const t of tries) { const columns = Array.from({ length: wide }, (_, i) => { const k = open.findIndex((a) => a.at === i); return k < 0 ? g.columns[i] ?? null : t[k] || null }), r = takeOrders(rows, { ...g, columns }); if (!best || r.fits > best.r.fits) { best = { t, r }; twin = false } else if (r.fits === best.r.fits && cost(r) !== cost(best.r)) twin = true }
    if (best && !twin && best.r.fits >= best.r.told * 0.9) open.forEach((a, k) => { a.hint = { field: best!.t[k]!, fits: best!.r.fits, told: best!.r.told } })
  }
  if (!good) for (const i of shares(rows, g)) if (!g.unit?.[i] && !cells(i).some((c) => c.endsWith('%'))) out.push({ kind: 'unit', at: i, name: (names[i] ?? '').trim(), why: 'share', sum: sumOf(i), first: firstOf(cells(i)) })
  const at = g.columns.indexOf('sales'), name = (names[at] ?? '').trim(), about = (why: Ask['why']) => out.push({ kind: 'tax', at, name, why, sum: sumOf(at), first: firstOf(cells(at)) }), taxed = g.columns.some((c, i) => c === 'tax' && sumOf(i))
  if (g.tax === 'in') { if (!taxed && !((g.taxRate ?? 0) > 0)) about('rate') }
  else if (!g.tax && !NOT_TAXED.test(name) && !TAX_IN.test(name)) {
    // A payout that is the sales plus the tax, less the fees, shows that the sales are without it. A tax of nothing needs no question.
    const plus = taxed && good && takeOrders(rows, { ...g, columns: g.columns.map((c) => (c === 'tax' ? null : c)) }).fits < read.fits
    if (!plus && !(g.columns.includes('tax') && !taxed)) about('tax')
  }
  return out
}

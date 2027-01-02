import { cents, share } from '../money.ts'
import { daysBetween, isDay } from '../dates.ts'
import { addFees, type Charge, type Fee, type Fees, FEES, type Line, noFees, type Order, type OrderKind, taken } from '../types.ts'

/** What a file holds: one row for each order, one for each item in an order, one for each item over some days, or the menu. */
export type Kind = 'orders' | 'items' | 'totals' | 'menu'
export type Field = 'ref' | 'day' | 'kind' | 'sales' | 'tax' | 'tip' | Fee | 'gives' | 'paid' | 'what' | 'item' | 'qty' | 'price' | 'amount' | 'category' | 'store' | 'food' | 'pack' | 'app'
type Given = { field: Field; label: string; need?: boolean; /** Several columns may be this, and they are added. */ many?: boolean }
export const FIELDS: Record<Kind, Given[]> = {
  orders: [
    { field: 'ref', label: 'Order number', need: true }, { field: 'day', label: 'Date', need: true }, { field: 'kind', label: 'Delivery or pickup' }, { field: 'sales', label: 'Food sales, before tax', need: true, many: true },
    { field: 'commission', label: 'Commission or service fee', need: true, many: true }, { field: 'processing', label: 'Card processing', many: true }, { field: 'marketing', label: 'Ads and marketing', many: true }, { field: 'discount', label: 'Offers you paid for', many: true },
    { field: 'refund', label: 'Refunds and errors', many: true }, { field: 'other', label: 'Other charges', many: true }, { field: 'gives', label: 'Other money to you', many: true }, { field: 'tax', label: 'Sales tax passed to you', many: true }, { field: 'tip', label: 'Tips', many: true },
    { field: 'paid', label: 'Payout for the order' }, { field: 'what', label: 'What the row is' },
  ],
  items: [{ field: 'ref', label: 'Order number', need: true }, { field: 'day', label: 'Date' }, { field: 'item', label: 'Item', need: true }, { field: 'qty', label: 'How many', need: true }, { field: 'price', label: 'Price of one' }, { field: 'amount', label: 'Price of the row' }],
  totals: [{ field: 'item', label: 'Item', need: true }, { field: 'qty', label: 'How many sold', need: true }, { field: 'amount', label: 'Sales', need: true }, { field: 'category', label: 'Category' }],
  menu: [{ field: 'item', label: 'Dish', need: true }, { field: 'category', label: 'Category' }, { field: 'store', label: 'In-store price' }, { field: 'app', label: 'App price' }, { field: 'food', label: 'Food cost of one' }, { field: 'pack', label: 'Packaging of one' }],
}

// The first pattern that fits a heading wins, so the narrow ones come first. "skip" is a column we know and leave out.
// "ask" is money whose side we can't tell from the heading.
const HEAD: Record<Kind, [Field | 'skip' | 'ask', RegExp][]> = {
  orders: [
    ['skip', /(funded|paid|covered) by (doordash|uber|grubhub|the app|the platform|third)|(doordash|uber|grubhub)[ -]funded|payout (date|id|status|time)|deposit (date|id)|currency|customer (name|id)|^(store|restaurant|merchant|location|menu|item)s?( (name|id|uuid|number|address|sku))?$|item (qty|quantity|count|price)|% |\brate\b|percent/i],
    ['commission', /(commission|service fee|marketplace fee).*\btax\b/i],
    ['tax', /tax.*(passed|remit|sales|subtotal)|(subtotal|sales) tax|^tax(es)?$|tax (amount|total)/i],
    ['commission', /commission|service fee|delivery fee.*(charged|paid by)|marketplace fee/i], ['processing', /process|card fee|payment fee/i],
    ['ask', /(\bplatform|\bapp\b|third.party).*(discount|promo|offer|coupon|loyalty|credit)/i], ['discount', /discount|promo|offer|coupon|loyalty/i], ['marketing', /market|\bads?\b|advert|sponsor/i], ['refund', /refund|error|chargeback|cancel/i], ['tip', /\btips?\b|gratuity/i],
    ['paid', /payout|net (total|pay|earn|amount)|you (earn|receive)|deposit|total paid|earnings/i], ['gives', /credit|reimburs|adjust|amend/i], ['other', /\bfee\b|\bfees\b|charge/i],
    ['what', /transaction type|description|event|row type|status/i], ['kind', /delivery type|order type|fulfil|channel|dining|service type/i],
    ['ref', /order\s*(uuid|id|no\b|num|#|ref)|^order$|transaction id|^id$/i], ['day', /date|time|placed|^day$/i], ['sales', /subtotal|food sales|gross|sales|^amount$/i],
  ],
  items: [['ref', /order\s*(uuid|id|no\b|num|#|ref)|^order$|transaction id|^id$/i], ['skip', /category|modifier|option|note|tax|store|restaurant|(item|menu) (id|uuid)/i], ['day', /date|time|placed|^day$/i], ['qty', /qty|quantity|count|how many|sold|units/i], ['price', /unit|each|price|per item/i], ['amount', /total|amount|sales|subtotal|gross/i], ['item', /item|dish|product|name|description/i]],
  totals: [['skip', /(item|menu) (id|uuid)|store|date|%|avg|average|rate|tax/i], ['category', /category|section|group/i], ['qty', /qty|quantity|count|how many|\bsold\b|units|orders/i], ['amount', /sales|amount|total|revenue|gross/i], ['item', /item|dish|product|name|description/i]],
  menu: [['skip', /\b(id|uuid|sku|description|image|tax)\b/i], ['category', /category|section|group/i], ['food', /food|cost|cogs|recipe|ingredient/i], ['pack', /pack|contain|box/i], ['app', /app|online|delivery|doordash|uber|grubhub/i], ['store', /store|price|menu|dine|counter/i], ['item', /dish|item|name|product/i]],
}
/** What each column holds, in the order of the file. */
export type Columns = (Field | null)[]
/** How rows with the same order number go together: each is a further part to add, or the same order written again for each item. */
export type Repeat = 'add' | 'same'
export type Guess = {
  head: number; columns: Columns; repeat: Repeat;
  /** Columns a person decided on, also the ones to leave out. */ settled?: number[];
  /** A fee column that holds a share of the sales, such as 0.30 or 30, and not dollars. */ unit?: Record<string, 'money' | 'share'>;
  /** Whether the sales hold the sales tax. Not there: nobody said, and it counts as before tax. */ tax?: 'in' | 'out'; /** The sales tax in percent, when the report doesn't give the tax. */ taxRate?: number;
}

export function guess(rows: string[][], kind: Kind): Guess {
  const find = (c: string) => headed(c, kind)
  let head = -1, best = 1
  rows.slice(0, 40).forEach((r, i) => { const n = new Set(r.map(find).filter((f) => f && f !== 'skip' && f !== 'ask')).size; if (n > best) { best = n; head = i } })
  const names = rows[head] ?? [], columns: Columns = names.map((n) => { const f = find(n); return f === 'skip' || f === 'ask' ? null : f }), body = rows.slice(head + 1, head + 200)
  const filled = (i: number) => body.filter((r) => (r[i] ?? '').trim()).length, ok: Partial<Record<Field, (s: string) => boolean>> = { day: (s) => dayOf(s) !== null, sales: isMoney, paid: isMoney, amount: isMoney, price: isMoney, store: isMoney, app: isMoney, food: isMoney, pack: isMoney, qty: isMoney }
  // A column that cannot be read as its heading says is no use, such as a time without a day.
  columns.forEach((f, i) => { const is = f && (ok[f] ?? (FIELDS[kind].find((x) => x.field === f)?.many ? (isFee(f) ? isCost : isMoney) : null)); if (is && filled(i) && body.filter((r) => (r[i] ?? '').trim() && !is(r[i]!)).length > filled(i) / 2) columns[i] = null })
  for (const { field, many } of FIELDS[kind]) {
    const at = columns.flatMap((f, i) => (f === field ? [i] : []))
    if (at.length < 2) continue
    if (field === 'sales') { // "Subtotal" and "Gross sales" say the same thing twice.
      const keep = at.find((i) => /subtotal|exclud|before tax/i.test(names[i]!)) ?? at[0]!
      for (const i of at) if (i !== keep) columns[i] = null
    } else if (!many) { const keep = at.reduce((a, b) => (score(names[b]!, field) + filled(b) / 1e4 > score(names[a]!, field) + filled(a) / 1e4 ? b : a)); for (const i of at) if (i !== keep) columns[i] = null }
  }
  if (kind !== 'orders') return { head, columns, repeat: 'add' }
  // A rate stands in for the commission when the report gives no amount.
  if (!columns.includes('commission')) { const i = names.findIndex((n) => /commission|service fee|marketplace fee/i.test(n) && SHARE.test(n)); if (i >= 0 && filled(i)) columns[i] = 'commission' }
  const g: Guess = { head, columns, repeat: repeats(rows, head, columns) }, unit: NonNullable<Guess['unit']> = {}
  columns.forEach((f, i) => { if (isFee(f) && SHARE.test(names[i]!)) unit[i] = 'share' })
  if (columns.some((f, i) => f === 'sales' && TAX_IN.test(names[i]!))) g.tax = 'in'
  // The app's own payout can prove that a column holds a share.
  for (const i of shares(rows, g)) if (!unit[i]) { const as = (u: 'money' | 'share') => takeOrders(rows, { ...g, unit: { ...unit, [i]: u } }), m = as('money'), s = as('share'); if (proven(s) && s.fits > m.fits) unit[i] = 'share' }
  if (Object.keys(unit).length) g.unit = unit
  return g
}
const SHARE = /%|percent|\brate\b/i
export const TAX_IN = /(incl|with|after|plus)[a-z.]*( sales)? tax|tax[- ](in\b|incl)/i
/** What a heading stands for, "skip" when we know it and leave it out, "ask" when it can be either side, null when we don't know it. */
export const headed = (c: string, kind: Kind) => (c.trim() && c.length < 90 && cents(c) === null ? HEAD[kind].find(([, re]) => re.test(c.replace(/_/g, ' ')))?.[0] ?? null : null)
export const isFee = (f: Field | null | undefined): f is Fee => (FEES as readonly string[]).includes(f ?? '')
/** "30%" or "27.5 %" as a fraction. */
const share_ = (s: string) => { const m = /^-?\(?\s*-?(\d{1,3}(?:\.\d+)?)\s*%\)?$/.exec(s.trim()); return m ? +m[1]! / 100 : null }
const isCost = (s: string) => isMoney(s) || share_(s) !== null
/** Do the payouts explain nearly every order? */
export const proven = (r: Pick<OrdersRead, 'orders' | 'told' | 'fits'>) => r.orders.length > 0 && r.told >= r.orders.length * 0.9 && r.fits >= r.told * 0.9
/** Fee columns whose numbers look more like a share of the sales than like dollars. */
export function shares(rows: string[][], { head, columns }: Pick<Guess, 'head' | 'columns'>): number[] {
  const body = rows.slice(head + 1), at = columns.flatMap((f, i) => (f === 'sales' ? [i] : []))
  return columns.flatMap((f, i) => {
    if (!isFee(f) || f === 'refund' || f === 'other') return []
    const two = body.flatMap((r) => { const v = Math.abs(Number((r[i] ?? '').replace(/[$,()\s]/g, '')) || 0), s = at.reduce((n, c) => n + (cents(r[c] ?? '') ?? 0), 0) / 100; return v && s > 0 && isMoney(r[i]!) ? [[v, s]] : [] })
    if (!two.length) return []
    const parts = two.map(([v, s]) => v! / s!).sort((a, b) => a - b), mid = parts[parts.length >> 1]!, vs = new Set(two.map((x) => x[0])), ss = new Set(two.map((x) => x[1])), top = Math.max(...vs), same = ss.size >= 3 && vs.size <= 3 && vs.size * 2 <= ss.size
    // A commission follows the sales. One that stays put, or is next to nothing or over half, is likely a rate.
    if (f === 'commission') return mid < 0.04 || mid > 0.5 || same ? [i] : []
    return top < 0.1 || (f !== 'processing' && top <= 1) || (f !== 'discount' && vs.size === 1 && ss.size >= 3 && Number.isInteger(top) && top <= 30) ? [i] : []
  })
}
export const isMoney = (s: string) => cents(s) !== null || /^(n\/?a|-+)$/i.test(s.trim())
/** Of two columns that could be the same thing, the likelier one. */
const score = (n: string, f: Field) => (f === 'ref' ? (/uuid/i.test(n) ? 3 : /order\s*(id|no|num|#)/i.test(n) ? 2 : /order/i.test(n) ? 1 : 0) : f === 'day' ? (/order|placed|local/i.test(n) ? 1 : 0) + (/date/i.test(n) ? 1 : 0) - (/utc/i.test(n) ? 1 : 0) : f === 'paid' ? (/net|payout/i.test(n) ? 1 : 0) : f === 'item' ? (/name|title|^item$|^dish$/i.test(n) ? 1 : 0) : 0)

function repeats(rows: string[][], head: number, columns: Columns): Repeat {
  const ref = columns.indexOf('ref'), money = columns.flatMap((f, i) => (f && FIELDS.orders.find((x) => x.field === f)?.many ? [i] : [])), first = new Map<string, string>()
  if (ref < 0) return 'add'
  let again = 0, same = 0
  for (const r of rows.slice(head + 1)) { const id = (r[ref] ?? '').trim(); if (!id) continue; const m = money.map((i) => r[i] ?? '').join('|'), old = first.get(id); if (old === undefined) first.set(id, m); else { again++; if (old === m) same++ } }
  return again && same >= again * 0.8 ? 'same' : 'add'
}

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
/** American order: month, day, year. A time after the day is left out. */
export function dayOf(s: string): string | null {
  const t = s.trim().toLowerCase().replace(/,/g, ' ').replace(/\s+/g, ' ')
  let m: RegExpExecArray | null, y = 0, mo = 0, d = 0
  if ((m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[t ].*)?$/.exec(t))) [y, mo, d] = [+m[1]!, +m[2]!, +m[3]!]
  else if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?: .*)?$/.exec(t))) [mo, d, y] = [+m[1]!, +m[2]!, +m[3]!]
  else if ((m = /^(\d{1,2})[ -]([a-z]{3})[a-z]*\.?[ -](\d{4}|\d{2})(?: .*)?$/.exec(t))) [d, mo, y] = [+m[1]!, MONTHS.indexOf(m[2]!) + 1, +m[3]!]
  else if ((m = /^([a-z]{3})[a-z]*\.? (\d{1,2}) (\d{4}|\d{2})(?: .*)?$/.exec(t))) [mo, d, y] = [MONTHS.indexOf(m[1]!) + 1, +m[2]!, +m[3]!]
  else return null
  const out = `${y < 100 ? 2000 + y : y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  return isDay(out) ? out : null
}

export type Wrong = { row: number; why: string }
export type ReadOrder = Omit<Order, 'id' | 'app' | 'lines'> & { tax: number; tip: number; /** The app's payout less what our sum gives, or null when it reports none. */ off: number | null }
/** One row of a report about one order: the sale, or something that came later, such as a refund. */
export type Event = { ref: string; day: string; kind: OrderKind; what: string; sales: number; fees: Fees; paid: number | null; tax: number; tip: number }
export type OrdersRead = { orders: ReadOrder[]; events: Event[]; charges: Omit<Charge, 'id' | 'app'>[]; wrong: Wrong[]; /** Rows with a payout, and how many of them our sum explains. */ told: number; fits: number; from: string; to: string }
const TOTAL = /^\s*(grand |sub-?)?totals?\b/i

/** Each order once, with its rows added. Costs come out as positive numbers whichever sign the file uses. */
export function takeOrders(rows: string[][], { head, columns, repeat, unit = {}, tax: taxed, taxRate }: Guess): OrdersRead {
  const at = (f: Field) => columns.flatMap((x, i) => (x === f ? [i] : [])), one = (r: string[], f: Field) => (r[at1[f] ?? -1] ?? '').trim(), at1: Partial<Record<Field, number>> = {}
  columns.forEach((f, i) => { if (f && at1[f] === undefined) at1[f] = i })
  const body = rows.slice(head + 1), wrong: Wrong[] = []
  // Some files write a fee as -4.20 and some as 4.20. A refunded fee has the other sign, so the column as a whole decides.
  const flip = columns.map((f, i) => (f && (FEES as readonly string[]).includes(f) && body.reduce((n, r) => n + (cents(r[i] ?? '') ?? 0), 0) < 0 ? -1 : 1))
  const num = (s: string) => Math.abs(Number(s.replace(/[$,()\s]/g, '')) || 0), whole = columns.map((f, i) => unit[i] === 'share' && isFee(f) && body.some((r) => num(r[i] ?? '') > 1))
  const sum = (r: string[], f: Field) => at(f).reduce((n, i) => n + (cents(r[i] ?? '') ?? 0) * flip[i]!, 0), taxGiven = at('tax').some((i) => body.some((r) => cents(r[i] ?? '')))
  // A share is of the food sales before tax.
  const cost = (r: string[], f: Fee, sales: number) => at(f).reduce((n, i) => { const t = r[i] ?? '', p = share_(t) ?? (unit[i] === 'share' ? num(t) / (whole[i] ? 100 : 1) : null); return n + (p === null ? (cents(t) ?? 0) * flip[i]! : share(sales, Math.round(p * 1e6), 1e6)) }, 0)
  const seen = new Set<string>(), charges: OrdersRead['charges'] = [], events: Event[] = [], last = rows[head]?.join('|')
  body.forEach((r, i) => {
    const row = head + 2 + i, text = r.join('').trim(), ref = one(r, 'ref').replace(/^#\s*/, '')
    if (!text || r.join('|') === last || (TOTAL.test(r.find((c) => c.trim()) ?? '') && !dayOf(one(r, 'day')))) return
    const bad = columns.flatMap((f, c) => (f && FIELDS.orders.find((x) => x.field === f)?.many && (r[c] ?? '').trim() && !(isFee(f) ? isCost : isMoney)(r[c]!) ? [r[c]!] : []))
    if (bad.length) { wrong.push({ row, why: `"${bad[0]}" is not an amount.` }); return }
    const day = dayOf(one(r, 'day')); if (!day) { wrong.push({ row, why: one(r, 'day') ? `"${one(r, 'day')}" is not a full date.` : 'There is no date.' }); return }
    const gross = sum(r, 'sales'), sales = taxed !== 'in' ? gross : taxGiven ? gross - sum(r, 'tax') : share(gross, 10_000, Math.round(10_000 + (taxRate ?? 0) * 100)), tax = taxed === 'in' ? gross - sales : sum(r, 'tax'), tip = sum(r, 'tip')
    const fees = noFees(); for (const f of FEES) fees[f] = cost(r, f, sales); fees.other -= sum(r, 'gives')
    const paidText = one(r, 'paid'), paid = paidText ? cents(paidText) : null
    if (!ref || /^(n\/?a|-+|none|null)$/i.test(ref)) {
      const amount = taken(fees) - sales || (paid === null ? 0 : -paid)
      if (amount) charges.push({ day, what: one(r, 'what').slice(0, 120) || 'Charge without an order', amount }); return
    }
    const key = `${ref.toLowerCase()}|${day}`, kind = /pick|takeout|take out|collect/i.test(one(r, 'kind')) ? 'pickup' as const : 'delivery' as const
    if (repeat === 'same' && seen.has(key)) return
    seen.add(key); events.push({ ref: ref.slice(0, 80), day, kind, what: one(r, 'what').slice(0, 120), sales, fees, paid, tax, tip })
  })
  const orders: ReadOrder[] = mergeOrders([{ at: '', events }]).map((o) => ({ ...o, off: null })), way = payoutWay(orders)
  for (const o of orders) o.off = offBy(o, way)
  const list = [...orders.map((o) => o.day), ...charges.map((c) => c.day)].sort()
  return { orders, events, charges, wrong, told: orders.filter((o) => o.paid !== null).length, fits: orders.filter((o) => o.off !== null && Math.abs(o.off) <= 1).length, from: list[0] ?? '', to: list.at(-1) ?? '' }
}

type Paid = Pick<ReadOrder, 'sales' | 'fees' | 'paid' | 'tax' | 'tip'>
/** Whether an app's payouts hold the sales tax and the tips. */
export type Way = { tax: boolean; tip: boolean }
/** Payouts may or may not hold tax and tips. Whichever explains the most orders is how this app does it. */
export function payoutWay(orders: Paid[]): Way {
  const ways = [[false, false], [true, false], [false, true], [true, true]].map(([tax, tip]) => ({ tax: tax!, tip: tip! })), n = (w: Way) => orders.filter((o) => { const off = offBy(o, w); return off !== null && Math.abs(off) <= 1 }).length
  return ways.map((w) => ({ w, n: n(w) })).reduce((a, b) => (b.n > a.n ? b : a)).w
}
/** The app's payout less what our sum gives. Null when the report has no payout. */
export const offBy = (o: Paid, w: Way) => (o.paid === null ? null : o.paid - (o.sales - taken(o.fees)) - (w.tax ? o.tax : 0) - (w.tip ? o.tip : 0))

/** The rows of one report, and when it was added: a later one counts more. */
export type Batch = { at: string; events: Event[] }
/**
 * One app's orders from all its reports. Reports may overlap, so a row that is in two of them counts once.
 * When two reports give the sale itself differently, the one added last is right. A refund in a later month is added to its order.
 */
export function mergeOrders(batches: Batch[]): Omit<ReadOrder, 'off'>[] {
  const all = new Map<string, { i: number; e: Event }[]>()
  ;[...batches].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)).forEach((b, i) => { for (const e of b.events) { const k = e.ref.toLowerCase(), l = all.get(k); if (l) l.push({ i, e }); else all.set(k, [{ i, e }]) } })
  return [...all.values()].flatMap((list) => {
    // Short order numbers come round again. Sales more than two days apart are two orders, and a refund belongs to the sale before it.
    const starts: string[] = []; let last = ''
    for (const d of [...new Set(list.filter((x) => x.e.sales > 0).map((x) => x.e.day))].sort()) { if (!last || daysBetween(last, d) > 2) starts.push(d); last = d }
    if (starts.length < 2) return [together(list)]
    const groups = starts.map((): typeof list => [])
    for (const x of list) groups[Math.max(0, starts.findLastIndex((d) => d <= x.e.day))]!.push(x)
    return groups.map(together)
  })
}
function together(list: { i: number; e: Event }[]): Omit<ReadOrder, 'off'> {
  const top = Math.max(...list.map((x) => (x.e.sales > 0 ? x.i : -1))), sales = list.filter((x) => x.e.sales > 0 && x.i === top).map((x) => x.e), rest = new Map<string, Event[]>(), by = new Map<string, Event[]>()
  for (const { i, e } of list) if (e.sales <= 0) { const k = [e.day, e.what, e.sales, ...FEES.map((f) => e.fees[f])].join('|'), had = by.get(`${i}|${k}`) ?? []; had.push(e); by.set(`${i}|${k}`, had); if (had.length > (rest.get(k)?.length ?? 0)) rest.set(k, had) }
  const use = [...sales, ...[...rest.values()].flat()], first = sales[0] ?? use[0]!, paid = use.filter((e) => e.paid !== null), sum = (f: (e: Event) => number) => use.reduce((n, e) => n + f(e), 0)
  return { ref: first.ref, kind: first.kind, day: (sales.length ? sales : use).reduce((d, e) => (e.day < d ? e.day : d), '9'), sales: sum((e) => e.sales), fees: use.reduce((f, e) => addFees(f, e.fees), noFees()), paid: paid.length ? sum((e) => e.paid ?? 0) : null, tax: sum((e) => e.tax), tip: sum((e) => e.tip) }
}

export type ItemsRead = { rows: ({ row: number; ref: string; day: string | null } & Omit<Line, 'dish'> & { category: string })[]; wrong: Wrong[] }
export function takeItems(rows: string[][], kind: 'items' | 'totals', { head, columns }: Pick<Guess, 'head' | 'columns'>): ItemsRead {
  const out: ItemsRead = { rows: [], wrong: [] }, cell = (r: string[], f: Field) => (r[columns.indexOf(f)] ?? '').trim(), has = (f: Field) => columns.includes(f)
  rows.slice(head + 1).forEach((r, i) => {
    const row = head + 2 + i, name = cell(r, 'item').replace(/\s+/g, ' '), ref = cell(r, 'ref').replace(/^#\s*/, '')
    if (!r.join('').trim() || TOTAL.test(r.find((c) => c.trim()) ?? '')) return
    if (!name) { out.wrong.push({ row, why: 'There is no item name.' }); return }
    if (kind === 'items' && !ref) { out.wrong.push({ row, why: 'There is no order number.' }); return }
    const qty = Number(cell(r, 'qty').replace(/,/g, '')), one = cents(cell(r, 'price')), all = cents(cell(r, 'amount'))
    if (!Number.isInteger(qty) || qty < 0 || qty > 1e6) { out.wrong.push({ row, why: `"${cell(r, 'qty')}" is not a number of items.` }); return }
    if (!qty) return
    if (has('amount') && all === null || !has('amount') && has('price') && one === null) { out.wrong.push({ row, why: `"${cell(r, has('amount') ? 'amount' : 'price')}" is not an amount.` }); return }
    const amount = all ?? (one === null ? null : one * qty)
    if (amount !== null && amount < 0) { out.wrong.push({ row, why: 'The amount is below zero.' }); return }
    out.rows.push({ row, ref: ref.slice(0, 80), day: dayOf(cell(r, 'day')), name: name.slice(0, 200), qty, amount, category: cell(r, 'category').slice(0, 80) })
  })
  return out
}

/** Does an orders report list the dishes as well? Only when a heading says so: a "Description" is often a note about the order or a fee. */
export function alsoItems(rows: string[][]): Guess | null {
  const g = guess(rows, 'items'), head = rows[g.head]?.[g.columns.indexOf('item')] ?? ''
  if (missing('items', g.columns).length || !/item|dish|product/i.test(head)) return null
  const full = rows.slice(g.head + 1).filter((r) => r.join('').trim()).length
  return takeItems(rows, 'items', g).rows.length * 2 >= full && full > 0 ? g : null
}

export type MenuRow = { name: string; category: string; store: number | null; app: number | null; food: number | null; pack: number | null }
export function takeMenu(rows: string[][], { head, columns }: Pick<Guess, 'head' | 'columns'>): { rows: MenuRow[]; wrong: Wrong[] } {
  const out: { rows: MenuRow[]; wrong: Wrong[] } = { rows: [], wrong: [] }, cell = (r: string[], f: Field) => (r[columns.indexOf(f)] ?? '').trim()
  rows.slice(head + 1).forEach((r, i) => {
    const row = head + 2 + i, name = cell(r, 'item').replace(/\s+/g, ' ')
    if (!r.join('').trim()) return
    if (!name) { out.wrong.push({ row, why: 'There is no name.' }); return }
    const m = { name: name.slice(0, 200), category: cell(r, 'category').slice(0, 80), store: null, app: null, food: null, pack: null } as MenuRow
    for (const f of ['store', 'app', 'food', 'pack'] as const) { const t = cell(r, f); if (!t || /^(n\/?a|-+)$/i.test(t)) continue; const c = cents(t); if (c === null || c < 0) { out.wrong.push({ row, why: `"${t}" is not a price.` }); return } m[f] = c }
    if (out.rows.some((x) => plainName(x.name) === plainName(name))) { out.wrong.push({ row, why: `${name} is in the list twice.` }); return }
    out.rows.push(m)
  })
  return out
}
export const missing = (kind: Kind, columns: Columns) => FIELDS[kind].filter((f) => f.need && !columns.includes(f.field))

/** Names are the same when only capitals, signs or spaces differ. */
export const plainName = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim()
/** Dishes whose names share the most words, best first. Only a person says that two names are the same dish. */
export function nearest(name: string, dishes: { id: string; name: string }[], most = 3): string[] {
  const words = (s: string) => new Set(plainName(s).split(' ').map((w) => w.replace(/(?<=..)s$/, '')).filter((w) => w && !['the', 'and', 'with', 'a', 'of'].includes(w))), a = words(name)
  return dishes.map((d) => { const b = words(d.name), both = [...a].filter((w) => b.has(w)).length; return { id: d.id, s: both / Math.max(1, a.size + b.size - both) } }).filter((x) => x.s >= 0.3).sort((x, y) => y.s - x.s).slice(0, most).map((x) => x.id)
}

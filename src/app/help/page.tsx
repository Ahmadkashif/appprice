import type { Metadata } from "next";
import Link from "next/link";
import { Site } from "../site";
export const metadata: Metadata = { title: "Help", description: "Reports we can read, food costs, prices, offers, and what to do when a sum looks wrong." };
const Q: [string, [string, React.ReactNode][]][] = [
  ["Reports", [
    ["Which files can I add?", "CSV, Excel (.xlsx) and a zip of them, up to 10 MB each. An old .xls file has to be saved as .xlsx first. A PDF can't be read, so choose CSV when the app asks."],
    ["Do I need both an orders report and an items report?", "The orders report gives sales and fees. The items report says what was in each order. With only the first you see what the app took, but not what each dish left. If one file has both, we use it for both."],
    ["My report only gives totals for each item", "Choose \"Item totals\" and give the days it covers. We share the fees of those days over the items, and mark the result as an average."],
    ["The sum doesn't match the payout", "Look at the choice above each column. Often a tax, a tip or a second fee column is left out or read as something else. If the columns are right and an order still differs, ask the app about it."],
    ["Why does a result say \"not confirmed\"?", "We check our sum for each order against the payout the app says it sent. When a report has no payout, or the payout differs, a fee or an offer may be missing from the sum. Then the month, the order and new prices say so, and by how much. Add a report that has the payout for each order, or look at the choice above each column."],
    ["Why do I have to say what a column is?", "It holds money and we don't know its heading, or it can be read in two ways: who paid for an offer, a commission as dollars or as a share, sales with or without tax. A wrong guess would show too much money left, so we ask."],
    ["I added the wrong report", <>Remove it under <Link href="/app/reports">Reports</Link>. All its rows go with it.</>],
  ]],
  ["Dishes and food costs", [
    ["I don't know my exact food cost", "Start with a guess: what you pay for the main ingredients in one portion. Fix the five dishes you sell most first. Until a dish has a cost, its orders are shown as not costed and never as pure profit."],
    ["Why does a past month change when I change a food cost?", "We use the cost on your menu now for every month. Download the month first if you want to keep the old figures."],
    ["Does \"left for you\" include staff and rent?", "No. It is what is left after the app, your offers, food and packaging. It has to pay staff, rent and everything else."],
  ]],
  ["Prices", [
    ["Can AppPrice change my prices in the app?", "No, and it never asks for your app password. You approve a list, print it or download it, and change the prices yourself."],
    ["Am I allowed to charge more on the app?", "That depends on your agreement with each app. Lower pickup rates often need pickup prices that match your restaurant's, so raise delivery prices only. Read your agreement first."],
    ["Why does it say \"stopped at your limit\"?", "The price your goal needs is above the limit you set over the in-store price. We show that price, but suggest the highest one within your limit."],
    ["Why is it always too soon to say?", "With 10 or 20 sales of a dish a week, chance alone moves the count a lot. Give it up to eight weeks. If it is still too soon by then, the change was too small for your orders to show."],
  ]],
  ["Your account", [
    ["Can my bookkeeper look in?", <>Yes. Invite them under <Link href="/app/settings">Workspace</Link>.</>],
    ["How do I get everything out?", "Workspace, then Download everything. You get a zip of CSV files and the reports you added."],
    ["How do I leave?", "Delete the workspace there, and your account under Account. Both are gone for good."],
  ]],
];
export default function Page() {
  return <Site><h1>Help</h1><div className="help">{Q.map(([t, l]) => <section key={t}><h2>{t}</h2><div>{l.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>)}</div><p>Something else? <Link href="/contact">Write to us</Link>.</p></Site>;
}

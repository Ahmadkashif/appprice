import type { Metadata } from "next";
import { Site } from "../site";
export const metadata: Metadata = { title: "How well it works", description: "What we tested, on which data, what came out, and what we don't know yet." };
export default function Page() {
  return (
    <Site>
      <h1>How well does it hold up?</h1><p className="lead">Two parts of AppPrice need proof: the sums, and the answer to &ldquo;did my new price work?&rdquo;</p>
      <div className="split side"><div>
        <h2>The sums</h2><p>Every fee of an order is shared over its dishes to the cent, so the dishes add up to the order and the orders to the month. When a report gives a payout, we check our sum against it and tell you on how many orders it fits. Where a payout is missing or differs, the month, the order and new prices say that they are not confirmed. A column with money that we don't know is never skipped in silence: you say what it is before the report is saved. A dish without a food cost is left out and said to be left out. It is never counted as free.</p>
        <h2>Did the new price work?</h2><p>Most people compare last month with this month. We wanted to know how often that is right, so we took the public sales records of an online gift shop, with prices and dates for thousands of products. We set our method on half of the products, then ran it once on the other half.</p>
        <table className="stack"><thead><tr><th scope="col">On the half held back</th><th scope="col" className="n">Plain before and after</th><th scope="col" className="n">AppPrice</th></tr></thead><tbody>
          <tr><th scope="row">28 real price rises: said &ldquo;earns more&rdquo; or &ldquo;earns less&rdquo;, and was right</th><td className="n" data-l="Plain">13 of 28</td><td className="n" data-l="AppPrice">3 of 3</td></tr>
          <tr><th scope="row">28 real price rises: said &ldquo;too soon&rdquo;</th><td className="n" data-l="Plain">Never</td><td className="n" data-l="AppPrice">25 of 28</td></tr>
          <tr><th scope="row">Typical miss on the change in sales, after a price rise</th><td className="n" data-l="Plain">43 points</td><td className="n" data-l="AppPrice">24 points</td></tr>
          <tr><th scope="row">Typical miss when no price had changed, 3,349 cases</th><td className="n" data-l="Plain">26 points</td><td className="n" data-l="AppPrice">22 points</td></tr>
        </tbody></table>
        <p>The range we show is meant to hold the truth nine times in ten. It did in 91% of the cases with no price change and in 89% of the price rises.</p>
        <p>So a plain comparison was no better than a coin. Ours is careful, and careful means it often says &ldquo;too soon&rdquo;. Three answers are too few to promise that it is always right when it does answer.</p>
      </div><aside className="sheet"><h2>What we don&apos;t know yet</h2><ul><li>The records are from a gift shop in the UK. No restaurant&apos;s app sales with prices are public, as far as we could find. Food may behave differently.</li><li>We have read reports built like the ones the apps describe in their help pages. We have not seen a real one from every app, so you check the columns before anything counts.</li><li>Weather, holidays and a new rival next door are not taken out.</li><li>We don&apos;t forecast. We tell you how much you could lose, not how much you will.</li></ul></aside></div>
      <h2>Where rates come from</h2><p>For DoorDash and Uber Eats we fill in the rates they publish, and you change them to what your agreement says. After 20 delivery orders in your reports we stop using the plan and use what the app really took in the last eight weeks, ads included.</p>
      <p><small>Data: Online Retail II, Daqing Chen, UCI Machine Learning Repository, <a href="https://doi.org/10.24432/C5CG6D">doi.org/10.24432/C5CG6D</a>, licensed under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</small></p>
    </Site>
  );
}

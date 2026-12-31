# Market

Checked 2026-12-31.

## Who buys
The owner of one or two independent restaurants on DoorDash, Uber Eats or Grubhub. No one in an office does the figures. Each week a deposit arrives that is lower than the sales. They add 15 or 20 percent to every app price and hope.

What we don't know: how many there are. We found no count of independent restaurants on delivery apps at its source.

## What they can use today
| Product | For whom | Public price | Profit for each dish from your own reports? |
|---|---|---|---|
| A spreadsheet, or the same markup on everything | Everyone | Free | By hand |
| [RestaurantCalcs](https://restaurantcalcs.com/) and other free calculators | Everyone | Free | No. You type one dish at a time |
| [DeliverGuard](https://www.deliverguard.io/) | Independent restaurants | Free tools, no account | Reads a statement and compares apps. We saw no profit for each dish |
| [Loop AI](https://www.loopai.com/) | Mostly chains | None shown. Ask for a demo | Strong on refunds, ads and delivery figures |
| Voosh | Mostly groups and chains | None found | Not checked |
| [Otter](https://www.tryotter.com/) | Restaurants of all sizes | $79, $178 or $278 a location a month | A wider system for orders and menus |

We read the pages of RestaurantCalcs and DeliverGuard. The lines about Loop AI, Voosh and Otter, and Otter's prices, come from search results. Check them before you quote them.

**Where we can be better.** Free calculators know nothing about your orders. The tools that do are sold by a demo call to larger groups. Nobody we found shows a single owner what each dish really left, suggests a price within the owner's own limit, and then checks whether it worked.

**The real rival** is the habit of adding 20% to everything. It is free and it takes a minute. The sample has to show in one minute that it is wrong for some dishes.

## Price
**Standard $29 a month, Big menu $49 a month.** 14 days free, no card. No share of sales.

- A price $0.50 higher on a dish sold 60 times a month leaves $21 more on a 30% plan, if as many are sold. Two such dishes pay for Standard.
- $29 is well under the cheapest Otter plan we saw, and can be paid without asking anyone.
- A share of the extra profit was considered. Nobody could agree what the extra is, and our own test shows how hard that is to say.

![How many would pay at five prices, and what others charge](demand.svg)

| Price a month | Paying restaurants out of 1,000 that see it | Income a month |
|---|---|---|
| $19 | 38 | $722 |
| **$29** | **30** | **$870** |
| $49 | 17 | $833 |
| $79 | 7 | $553 |
| $129 | 3 | $387 |

**These numbers are our estimate, not a measurement.** They only show why we start near $29. $29 and $49 bring in nearly the same, so test $39 early.

**The danger is leaving.** An owner may fix the prices once and cancel. What brings them back each month is the new report: did it work, which offer cost too much, which ingredient went up. If most leave after two months, sell a one-time menu check for $99 instead.

## What a customer costs us (estimate)
| Each month | Cost |
|---|---|
| Server and backup, shared by about 100 restaurants | about $0.50 |
| Reading reports | nothing extra. No paid service is used |
| Card fees on $29 | about $1.15 |
| Answering questions, 10 minutes | the owner's time |

## The first 100 customers
1. **Restaurants you can walk into.** Pick a dish that is on the app and on the wall. Work out both on your phone with the home page. That is the whole pitch. Ten visits a day, between 2 and 4 pm.
2. **Bookkeepers for restaurants.** Each one has ten to forty owners and sees the same low deposits. Big menu lets them look in.
3. **Owner groups** on Facebook and Reddit, where "are the apps worth it?" comes up every week. Answer with the sum for one dish. Read each group's rules on links first.
4. **People who search** "DoorDash commission calculator" or "should I raise my Uber Eats prices". The sandwich on the home page is a calculator that answers.

First message, to an owner:

> Hi [name], I looked at your [dish]. It is $[price] in the shop and $[price] on DoorDash. On a 25% plan that leaves you about $[amount] less than at the counter, before any offer. I made a small program that works this out for every dish from the report DoorDash gives you, and suggests a price. Would you try it on last month and tell me what it gets wrong? It is free for 14 days and needs no card: [link]

First message, to a bookkeeper:

> Hi [name], do your restaurant clients ask why the DoorDash deposit is so much lower than their sales? AppPrice takes the app's own report and shows where every dollar went, by dish, and it checks its sum against the payout. May I show you a made-up shop? It opens without an account: [link]

**Signs it works:** of the first 100 trials, 40 add a report, 15 approve a price list, 5 pay, and 3 of those add a second month.

## What the owner must supply
- One month of real reports from each app, from 5 to 10 restaurants that agree to share them. This comes first.
- A look at DoorDash's and Uber Eats's pricing pages, to check the rates in `src/engine/apps.ts`.
- A lawyer's review of the privacy page and the terms.
- A domain, a mail account for sending, and a Stripe account with two prices.
- A trademark search for the name.

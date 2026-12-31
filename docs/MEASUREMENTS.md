# Does "did the new price work?" hold up?

## The records
Online Retail II, UCI Machine Learning Repository, CC BY 4.0. An online gift shop in the UK, December 2009 to December 2011. After leaving out returns and rows without a price: 991,913 sales lines, and 1,184 products sold 250 times or more.

It is not a restaurant. We found no public sales of a restaurant on a delivery app with prices and dates. Dishes may behave differently from gifts, so take this as a test of the method, not of your menu.

## The method
AppPrice compares a dish's sales in the weeks before and after the new price, and takes out what the rest of the menu did in the same weeks. It widens the range when sales jump about from week to week, and again for the slow drift that products show with no price change at all. It then compares that range with the most sales you could lose before the new price earns less.

- The whole range is on the good side of that line: "earns more".
- The whole range is on the bad side: "earns less".
- The line is inside the range: "too soon to say".

The simple way compares sales after with sales before, and nothing else.

## Setting it
The products were split in two by a fixed rule on their code. On the first half, 578 products, we chose one number: how much to widen for drift.

| Drift | Range held "no effect" when no price had changed |
|---|---|
| 0 | 66.0% |
| 1 | 74.9% |
| 2 | 85.9% |
| **2.5** | **90.1%** |

Without it, the range is right only two times in three.

## The score
The other half, 606 products, was scored once.

| | Before and after | AppPrice |
|---|---|---|
| **No price change, 3,349 cases** | | |
| Typical miss (the right answer is no change) | 26.1 points | 22.3 points |
| Range holds the truth | has no range | 90.6% |
| **Real price rises, 28** | | |
| Typical miss on the sales in weeks 5 to 8, seen from weeks 1 to 4 | 43.1 points | 24.1 points |
| Range holds the truth | has no range | 89.3% |
| Said better or worse | 28 | 3 |
| Of those, right | 13 | 3 |

## What this means
- Before and after was right 46% of the time. A coin does as well.
- AppPrice answered 3 times out of 28. All three were right, but three is too few to prove much.
- The range is wide. From end to end it typically spans 128 points. A small restaurant will often read "too soon to say", and that is the honest answer.

## Run it again
Put the Excel file from the link in `DATA_LICENSES.md` anywhere outside this folder.

```
python3 -I measure/tocsv.py online-retail-ii.xlsx retail.csv
node measure/change.ts retail.csv tune
node measure/change.ts retail.csv test
```

## Checked by sums, not measured
- Fees, offers and costs are shared out to the cent. A test makes a random month of 400 orders on two apps and checks that dishes add up to orders and orders to the month.
- The report reader is tested on made-up reports with different headings, signs, date styles and repeated rows. **No real report from an app has been tried.**

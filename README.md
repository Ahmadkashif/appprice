# AppPrice

See what each dish leaves you on DoorDash, Uber Eats and Grubhub after every fee, and set prices that fix the ones that lose.

It is for the owner of one or two independent restaurants in the United States. It needs no link to your till or your app accounts.

![A month on the apps, drawn as a sub sandwich cut into what the app, the offers, the food and the packaging took, and what is left](docs/screenshots/month.png)

## Run it
You need Node 24.

```
npm install
npm run dev
```
Open http://127.0.0.1:5228 and press "Open a sample sub shop". `npm run seed` makes an account with sample data and prints its password.

With Docker: `docker compose up --build`, then open the same address.

For a real server, copy `.env.example` to `.env` and read the notes in it.

| Command | What it does |
|---|---|
| `npm test` | Unit and API tests |
| `PW_CHANNEL=chrome npm run test:e2e` | Browser tests on laptop and phone sizes |
| `npm run typecheck` | Types |
| `npm run backup` | Copies the database, files and the made secret to `backups/` |
| `npm run outbox` | Shows messages that were not emailed because no mail server is set |

`/api/health` says whether the app is up. Database changes run by themselves at start.

**To restore:** stop the app, put the files from the backup folder into the data folder and start again.

## What it does
1. You add your menu: in-store price, app prices, and what the food costs. A cost can be one figure or a recipe.
2. You download each app's report and add it as CSV, Excel, a zip or pasted rows. It shows how it read the columns and on how many orders its sum matches the app's own payout. A column with money that it doesn't know must be settled before the report is saved. You can correct any column. Where payouts are missing or differ, each result says that it is not confirmed.
3. It shows the month, each app, each dish and each order, with the sum behind every figure.
4. It shows what each offer cost, and how many of its orders must be new ones for it to pay.
5. It suggests a price list for one app: up to your goal, never lower than now, never above your own limit. You change, tick and approve. You type the prices into the app yourself.
6. When the next report comes in, it says whether each new price earns more, earns less, or that it is too soon to say.

## Did the new price work?
Most people compare this month with last month. We tested that, and our own check, on public sales records with real prices and dates: **an online gift shop in the UK, not a restaurant**. No restaurant's app sales with prices are public, as far as we could find.

We set the method on half of the products, then scored the other half once.

| On the half held back | Before and after | AppPrice |
|---|---|---|
| 28 real price rises: said "earns more" or "earns less", and was right | 13 of 28 | 3 of 3 |
| The same 28: said "too soon to say" | never | 25 |
| Typical miss on the change in sales after a price rise | 43 points | 24 points |
| Typical miss when no price had changed, 3,349 cases | 26 points | 22 points |

Before and after was no better than a coin. AppPrice mostly says it does not know yet. Three answers are too few to promise it is always right. The range it shows held the truth in 91% of the cases without a price change and 89% of the price rises. It is meant to hold it in 90%.

Details are in `docs/MEASUREMENTS.md`.

## What it does not do
- Change a price at an app, or connect to one.
- Forecast how many sales a price will lose. It says how many you can afford to lose.
- Count staff, rent or sales tax. "Left for you" still has to pay those.
- Read photos or PDF statements, or old `.xls` files.
- Dispute refunds.

**No real app report has been tried yet.** We built the reader from what the apps and others publish about their columns. That is why a person checks the columns before a report counts.

The rates it fills in for DoorDash and Uber Eats are defaults to check against your own agreement. After 20 delivery orders it uses what the app really took.

## How records are kept
- Every read and write is held to one workspace. Tests try to cross that line on every route.
- Reports are read on this server and sent to no other company.
- Reports are plain in the data folder. **Encrypt the server's disk.** They can hold order numbers, and customer names if the app puts them there.
- Passwords are hashed. Changes from other websites are refused. Sign-in attempts are limited. Uploads are checked by their contents, not their names.
- A person can export or delete everything. Sample workspaces go after 24 hours.

## Folders
`src/engine` holds the sums, the prices, the reader and the check on a price change, with no web framework in it. The sandwich on the home page runs the same code. `src/product` connects it to the database. `src/server` is accounts, workspaces, files and billing. `measure` holds the test on public sales. `docs/PRODUCT.md` says what the product must do, and `STATUS.md` shows the proof.

## Licence

Copyright (c) 2026 Ahmad Kashif. AGPL-3.0, see `LICENSE`: if you host a changed version for others, you must share your changes. Fonts, data and packages by others keep their own licences, listed in `DATA_LICENSES.md`.

# Status

Version 0.1, 2026-12-31. Each line of "Done means" in `docs/PRODUCT.md`, with its proof.

| # | What must be true | Proof |
|---|---|---|
| 1 | A stranger gets from sign-up to a profit for each dish with only their own files | `tests/e2e/journey.spec.ts`, "from sign-up to a new price", on laptop and phone |
| 2 | The parts add up to the cent | `tests/unit/engine.test.ts`, "dishes add up to the orders, and orders to the month, whatever the numbers" |
| 3 | Every profit opens the sum behind it | The browser journey opens a losing order and reads its sum |
| 4 | A dish without a food cost is never free | `tests/unit/engine.test.ts`, "never treats a missing food cost as free" |
| 5 | Reports with other headings, signs and repeated rows can be read and corrected, and never count twice | `tests/unit/read.test.ts`, "order reports" and "reports that overlap"; `tests/api/product.test.ts`, "the same report twice"; the browser journey corrects a column |
| 6 | Charges without an order are shown and counted in the month | `tests/unit/read.test.ts`, "its ads apart"; the browser journey, where a $5 ad comes off the month |
| 7 | A suggested price reaches the goal, never lowers a price, never passes the owner's limit | `tests/unit/engine.test.ts`, "a price" |
| 8 | A price rise shows how many sales can be lost | `tests/unit/engine.test.ts`, "says how many sales can go"; the browser test of a recipe |
| 9 | After a change: better, worse or too soon, tested on sales we did not tune on | `tests/unit/engine.test.ts`, "after a price change"; `docs/MEASUREMENTS.md` |
| 10 | Nothing changes at an app, a named person approves | `tests/api/product.test.ts`, "a price list"; the browser journey |
| 11 | One workspace never sees another's records | `tests/api/isolation.test.ts`, every route; `tests/api/product.test.ts`, "another restaurant's dishes can't be named" |
| 12 | Everything can be exported and deleted | `tests/api/accounts.test.ts`, and in the browser |

## Checked from a clean copy, 2026-12-31
The folder was copied without build output, installed from the lock file and run again.

| Check | Result |
|---|---|
| Dependency audit | 0 known problems |
| Types | no errors |
| Unit and API tests | 184 of 184 pass, on January 2, 2027, with each workspace on its own time zone |
| Browser tests, laptop and phone at 360 px, with accessibility checks | 18 of 18 pass, run again on January 2, 2027 |
| Lighthouse, home on a phone | performance 83 on the first run, on a very busy machine. Then six more runs: 90, 90, 93, 98, 99 and 100. Accessibility 99, then 100 after a heading was put in order, a change made after this run |
| Lighthouse, home on a laptop | 100 performance, 99 accessibility before that change, 100 for the rest |
| Lighthouse, how it works, pricing and method, phone and laptop | 97 to 100 performance, 100 for the rest |
| Home page size | 232 KB before pictures, 70 KB of pictures |
| File types | CSV, Excel, a zip and pasted rows are read. An old `.xls` and a PDF are refused with what to do instead. Tried in the browser by hand and in `tests/unit/read.test.ts` |
| Apps | DoorDash, Uber Eats, Grubhub and one typed in by hand, each plan chosen, with reports added for all but DoorDash by hand and DoorDash in the browser test |
| The sample | Built as if on ten different days up to March 2028. It came out complete each time |
| Docker | builds, answers its health check, and opens the sample |

## Changed on January 2, 2027
- **A column with money that we don't know is asked about before the report is saved**, on the page and by the server. So is an offer that the app may have paid for, a second sales figure, a commission that looks like a share (0.30 or 30), and sales that may hold the tax. Where the report has payouts, the page says which answer fits them. `tests/unit/asks.test.ts`.
- **Where payouts are missing or differ, the result says so**, with the amount: the month, the orders, each order, the dishes, offers, combos, new prices and both CSV files. Such prices start unticked, and approving them takes one more tick. `tests/api/product.test.ts`, "what the payouts don't confirm".
- Nothing changes where every payout matches, as in the sample.
- Found on the way: "Commission tax amount" was read as sales tax passed on, so that cost was left out. It now counts with the commission.

## Limits
- **Reports saved before January 2, 2027 are not asked about again.** Their months do show where the payouts don't match. Delete and add such a report again to answer the questions.
- A payout that is missing can't be worked out. We only say that the result is not confirmed.
- **No real app report has been tried.** The reader is built from what the apps and others publish about their columns, and tested on reports we made up. A person checks the columns before anything counts, and the app's own payout is used as a check where the report gives one.
- **The DoorDash and Uber Eats rates came from search results**, because their sites did not let our automated visits in. Every rate can be changed, and after 20 delivery orders the real rate is used.
- The price check was measured on a UK gift shop, not on a restaurant. It will often say "too soon to say".
- Food costs are today's, also for past months. The month page says so.
- When a report gives only totals for each item, fees are shared by average. The month page says so.
- One menu and one in-store price for each dish in a workspace. Sizes are separate dishes.
- Stripe and mail sending have not been tried against the real services.

## Before launch
- [ ] Real reports from DoorDash, Uber Eats and Grubhub, from 5 to 10 restaurants that agree.
- [ ] Open both pricing pages by hand and check `src/engine/apps.ts`.
- [ ] Lawyer's review of `/privacy` and `/terms`. Both are drafts.
- [ ] Trademark search for the name.
- [ ] `CONTACT_EMAIL`, `AUTH_SECRET`, `APP_URL`, `SMTP_URL` and the Stripe keys. Without Stripe keys the app takes no money and says so.
- [ ] An encrypted disk and daily backups on the server.

## Found while using it as a new customer, and fixed
- A menu without app prices left every dish with no price on any app. The import now asks where you charge the in-store price.
- The month said "None" for losing orders when nothing was known about them. It now says "Not known".
- A report with a "Description" column was taken to list dishes as well, and showed an error after it was saved.

## Changed in the shared parts
Nothing. The isolation test adds a dish where it made a note.

## Usage data
Next.js and the Stripe library can send usage data. Both are switched off, and `tests/api/usage-data.test.ts` fails if that stops being true.

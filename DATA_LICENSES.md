# Licences of data and fonts

Read on 2026-12-31.

## In this product
| What | Licence | Source |
|---|---|---|
| Bagel Fat One | SIL Open Font License 1.1, `licenses/BagelFatOne-OFL.txt` | https://github.com/JAMO-TYPEFACE/BagelFat |
| Hanken Grotesk | SIL Open Font License 1.1, `licenses/HankenGrotesk-OFL.txt` | https://github.com/marcologous/hanken-grotesk |
| The sample sub shop, its menu and orders, and every report in the tests | Made up by us | |

## Used to test, not in this product
| What | Licence | Source |
|---|---|---|
| Online Retail II, by Daqing Chen | CC BY 4.0 | https://doi.org/10.24432/C5CG6D. We downloaded a copy from https://huggingface.co/datasets/michaelmallari/online-retail-ii |

We changed it for the test: returns, rows without a price and repeated lines were left out, and each order line counts as one sale.

## Rates and rules
| What | Where it comes from |
|---|---|
| DoorDash and Uber Eats rates in `src/engine/apps.ts` | The apps' own pricing pages, seen through search results on 2026-12-31. Their sites did not let our automated visits in, so **open both pages and check the rates before launch** |
| New York City fee limits | The city's own notice, opened and read: https://www.nyc.gov/assets/dca/downloads/pdf/about/FeeCapFlyer-April2026.pdf |

DoorDash, Uber Eats and Grubhub are trademarks of their owners. AppPrice is not connected to them.

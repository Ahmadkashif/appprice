import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { strToU8, zipSync } from "fflate";
import { checkPage, lastMail, linkIn, newEmail, openMenu, password, signIn, signUp } from "./helpers";

// Each run has its own address, so the sign-up limit does not stop the tests.
test.beforeEach(async ({ context }, info) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.1.${info.workerIndex}.${info.parallelIndex + info.testId.charCodeAt(0) + info.testId.charCodeAt(5)}` });
});
const site = ["/", "/how-it-works", "/pricing", "/method", "/help", "/contact", "/privacy", "/terms", "/sign-up", "/sign-in", "/forgot", "/reset", "/no-such-page"];
const watch = (page: Page, but: RegExp = /^$/) => { const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && !but.test(m.text())) errors.push(m.text()); }); return errors; };
const MENU = "Dish\tCategory\tIn-store price\tApp price\tFood cost\tPackaging\nItalian sub\tSubs\t12.00\t14.00\t4.00\t0.30\nWings\tSides\t10.00\t10.00\t8.00\t0.40";
const MONEY = ["Timestamp local date,Transaction type,DoorDash order ID,Description,Order type,Subtotal,Commission,Payment processing fee,Customer discounts (funded by you),Marketing fees,Error charges,Net total",
  "2026-06-01,Order,A1,,Delivery,14.00,-3.50,0.00,0.00,0.00,0.00,10.50", "2026-06-02,Order,A2,,Delivery,10.00,-2.50,0.00,-2.00,0.00,0.00,5.50", "2026-06-03,Order,A3,,Delivery,14.00,-3.50,0.00,0.00,0.00,0.00,10.50", "2026-06-08,Ad fee,,Sponsored listing,,0.00,0.00,0.00,0.00,-5.00,0.00,-5.00"].join("\n");
const ITEMS = "Order date,DoorDash order ID,Item name,Quantity,Total price\n2026-06-01,A1,Italian sub,1,14.00\n2026-06-02,A2,Wings,1,10.00\n2026-06-03,A3,12in Italian,1,14.00";
const csv = (name: string, text: string) => ({ name, mimeType: "text/csv", buffer: Buffer.from(text) });

async function setUp(page: Page, name: string) {
  await signUp(page, "Owner", name);
  await page.goto("/app/restaurant");
  await page.getByLabel("DoorDash", { exact: true }).check();
  await expect(page.getByLabel("Delivery rate, %")).toHaveValue("25");
  await page.getByLabel("Bag, cutlery and napkins for one order").fill("0.50");
  await page.getByRole("button", { name: "Save and add the menu" }).click();
  await page.waitForURL("**/app/dishes/import");
  await page.getByLabel("Paste from a spreadsheet").fill(MENU);
  await page.getByRole("button", { name: "Read these rows" }).click();
  await expect(page.getByRole("heading", { name: "Check the columns" })).toBeVisible();
}
async function addReport(page: Page, file: { name: string; mimeType: string; buffer: Buffer }) {
  await page.goto("/app/reports");
  await page.getByLabel("The report").setInputFiles(file);
  await expect(page.getByRole("heading", { name: "Check how we read it" })).toBeVisible();
}

test("from sign-up to a new price, with the restaurant's own menu and reports", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = watch(page, /409/);
  await setUp(page, "Lakeside Subs");
  await checkPage(page);
  await expect(page.getByText("Where do you charge the in-store price today?")).toHaveCount(0);
  await page.getByRole("button", { name: "Add 2 dishes" }).click();
  await page.waitForURL("**/app/dishes?added=2*");
  // $14.00 less 25%, $4.00 food, $0.30 box and $0.50 bag. Wings: $10.00 less 25%, $8.00, $0.40 and $0.50.
  await expect(page.getByRole("row", { name: /Italian sub/ })).toContainText("$14.00 leaves $5.70");
  await expect(page.getByRole("row", { name: /Wings/ })).toContainText("$10.00 leaves -$1.40 Loses money");
  await checkPage(page);

  await addReport(page, csv("june.csv", MONEY));
  await expect(page.getByText("3 orders and 1 charge without an order. Sales less fees come to DoorDash's own payout on every one of them.")).toBeVisible();
  await checkPage(page);
  // A column that is left out is noticed, and can be put right.
  const offers = page.getByLabel("Column 9, headed Customer discounts (funded by you)"), was = await offers.inputValue();
  await offers.selectOption(""); await expect(page.getByText(/own payout on 2 of 3/)).toBeVisible();
  await offers.selectOption(was); await expect(page.getByText(/own payout on every one/)).toBeVisible();
  await page.getByRole("button", { name: "Add this DoorDash report" }).click();
  await page.waitForURL("**/app/reports?added=1");
  await expect(page.getByText("Your orders don't say what was in them yet.")).toBeVisible();
  await addReport(page, csv("june-items.csv", ITEMS));
  await page.getByRole("button", { name: "Add this DoorDash report" }).click();
  await page.waitForURL("**/app/reports?added=1");
  await checkPage(page);
  // The same file under another name is not counted twice.
  await addReport(page, csv("june again.csv", MONEY));
  await page.getByRole("button", { name: "Add this DoorDash report" }).click();
  await expect(page.getByText('This report is here already, added as "june.csv". Nothing was counted twice.')).toBeVisible();

  await page.goto("/app/names"); await checkPage(page);
  await expect(page.getByLabel("Dish for 12in Italian").locator("option:checked")).toHaveText("Italian sub");
  await page.getByRole("button", { name: "Save 1 name" }).click();
  await expect(page.getByText("Every name in your reports is matched.")).toBeVisible();

  // 5.70 - 3.40 + 5.70 - 5.00 for the ad.
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "The apps sold $38.00 of your food. $3.00 was left." })).toBeVisible();
  await checkPage(page);
  const got = page.waitForEvent("download"); await page.getByRole("link", { name: "Download as CSV" }).click();
  expect(readFileSync(await (await got).path(), "utf8")).toContain("Italian sub");
  await page.getByRole("link", { name: "1 order" }).click(); await page.waitForURL(/show=losing/);
  await page.getByRole("link", { name: "A2" }).click(); await page.waitForURL(/orders\/./);
  await expect(page.locator("li[data-cut=own]")).toContainText("$3.40");
  await expect(page.getByText("This matches DoorDash's own payout.")).toBeVisible();
  await checkPage(page);

  await page.goto("/app/prices"); await checkPage(page);
  await page.getByRole("button", { name: "Suggest prices" }).click();
  await page.waitForURL(/prices\/[\w-]+$/);
  await expect(page.getByLabel("New price for Wings")).toHaveValue("12.49");
  await expect(page.getByText("Stopped at your limit. It would take $22.49.")).toBeVisible();
  await page.getByLabel("New price for Wings").fill("13.50");
  await expect(page.getByText("Your own price, above your 25% limit.")).toBeVisible();
  await page.getByLabel("New price for Wings").fill("12.25");
  await page.getByRole("button", { name: "Save for later" }).click();
  await expect(page.getByRole("button", { name: "Save for later" })).toBeDisabled();
  await expect(page.getByLabel("New price for Wings")).toHaveValue("12.25");
  await checkPage(page);
  await page.getByRole("button", { name: "Approve 1 new price" }).click();
  await expect(page.getByText(/^Approved by Owner on/)).toBeVisible();
  await page.getByRole("button", { name: "Open it again to change prices" }).click();
  await expect(page.getByLabel("New price for Wings")).toBeVisible();
  await page.getByRole("button", { name: "Approve 1 new price" }).click();
  const list = page.waitForEvent("download"); await page.getByRole("link", { name: "Download as CSV" }).click();
  expect(readFileSync(await (await list).path(), "utf8")).toContain("Wings,10.00,12.25,Approved by Owner");
  await page.getByRole("button", { name: "These prices are in the app" }).click();
  await expect(page.getByText("There is too little to compare yet.")).toBeVisible();
  await checkPage(page);
  await page.goto("/app/dishes"); await expect(page.getByRole("row", { name: /Wings/ })).toContainText("$12.25 leaves $0.29");
  await page.goto("/app/history"); await expect(page.getByText("Prices approved").first()).toBeVisible(); await checkPage(page);
  expect(errors).toEqual([]);
});

test("a fee we don't know is settled first, and results without a payout say so", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = watch(page);
  await setUp(page, "Third Subs"); await page.getByRole("button", { name: "Add 2 dishes" }).click(); await page.waitForURL("**/app/dishes?added=2*");
  const body = (cells: string) => Array.from({ length: 24 }, (_, i) => `C${i},2026-06-${String(i + 1).padStart(2, "0")},${cells}`).join("\n");
  await addReport(page, csv("boost.csv", `Order ID,Date,Gross sales,Tax,Commission,Visibility boost\n${body("15.12,1.12,0.25,-1.50")}`));
  const add = page.getByRole("button", { name: "Add this DoorDash report" }); await expect(page.getByRole("heading", { name: "3 things to settle first" })).toBeVisible(); await expect(add).toBeDisabled(); await checkPage(page);
  await page.getByLabel('What is "Visibility boost"?').selectOption("other");
  await page.getByLabel("Commission: dollars, or a share of the sales?").selectOption({ label: "A share, so 0.25 means 25% of the sales" });
  await expect(page.getByRole("heading", { name: "One thing to settle first" })).toBeVisible();
  await page.getByLabel("Is the sales tax inside Gross sales?").selectOption("in");
  await expect(page.getByText("Commission is read as a share of the sales.")).toBeVisible(); await expect(page.getByText(/gives no payout for each order/)).not.toHaveClass(/good/); await expect(add).toBeEnabled(); await checkPage(page);
  await add.click(); await page.waitForURL("**/app/reports?added=1"); await expect(page.getByText("No payout in it to check against")).toBeVisible(); await checkPage(page);
  await addReport(page, csv("items.csv", `Order ID,Date,Item name,Quantity,Total price\n${body("Italian sub,1,14.00")}`)); await add.click(); await page.waitForURL("**/app/reports?added=1");
  // $14.00 less $3.50 and $1.50, $4.00 of food, $0.30 box and $0.50 bag leaves $4.20, 24 times.
  await page.goto("/app"); await expect(page.getByRole("heading", { name: "By our sum $100.80 was left, and that is not confirmed." })).toBeVisible(); await expect(page.locator("[data-part=doubt]")).toContainText("gives no payout for these 24 orders"); await checkPage(page);
  await page.getByRole("link", { name: "See the orders" }).click(); await expect(page.getByText("No payout to check").first()).toBeVisible(); await checkPage(page);
  await page.getByRole("link", { name: "C23", exact: true }).click(); await page.waitForURL(/orders\/./); await expect(page.locator("[data-part=doubt]")).toContainText("gives no payout for this order"); await checkPage(page);
  await page.goto("/app/prices"); await expect(page.locator("[data-part=doubt]")).toBeVisible(); await page.getByLabel("Share to keep, %").fill("40"); await page.getByRole("button", { name: "Suggest prices" }).click(); await page.waitForURL(/prices\/[\w-]+$/);
  await expect(page.getByText(/if the fees are right/).first()).toBeVisible(); await page.getByLabel("Change Wings").check();
  const approve = page.getByRole("button", { name: /^Approve 1 new price/ }); await expect(approve).toBeDisabled(); await page.getByLabel(/I want the prices I ticked anyway/).check(); await approve.click();
  await expect(page.getByText(/^Approved by Owner on/)).not.toHaveClass(/good/); await checkPage(page);

  // An offer that only shows in the payout.
  await addReport(page, csv("paid.csv", `Order ID,Date,Subtotal,Commission,Net payout\n${body("14.00,-3.50,8.50").replaceAll("C", "D").replaceAll("2026-06", "2026-07")}`));
  await expect(page.getByText(/own payout on 0 of 24/)).not.toHaveClass(/good/); await checkPage(page); await add.click(); await page.waitForURL("**/app/reports?added=1");
  await expect(page.getByText(/\$48\.00 less than our sum/)).toBeVisible(); expect(errors).toEqual([]);
});

test("a recipe, an offer, a combo and a zip of item totals", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = watch(page);
  await setUp(page, "Second Subs");
  await page.getByRole("button", { name: "Add 2 dishes" }).click(); await page.waitForURL("**/app/dishes?added=2*");
  await page.getByText("Add a dish", { exact: true }).click();
  await page.getByLabel("Dish", { exact: true }).fill("Soup"); await page.getByLabel("In-store price").fill("6"); await page.getByLabel("DoorDash price").fill("7");
  await page.getByLabel("Work it out from a recipe").check();
  await page.getByLabel("Name", { exact: true }).fill("Tomatoes"); await page.getByLabel("Price of a pack").fill("16.00"); await page.getByLabel("How much is in it").fill("10");
  await page.getByRole("button", { name: "Save ingredient" }).click();
  await page.getByLabel("How much", { exact: true }).fill("40"); await page.getByLabel("Unit", { exact: true }).selectOption("oz"); await page.getByLabel("Portions it makes").fill("4");
  await expect(page.getByText("One portion costs $1.00.")).toBeVisible();
  await checkPage(page);
  await page.getByRole("button", { name: "Add dish", exact: true }).click();
  // $7.00 less 25%, $1.00 of tomatoes and a $0.50 bag.
  await page.waitForURL(/dishes\/[\w-]{20,}/); await expect(page.locator("li[data-cut=own]")).toContainText("$3.75"); await checkPage(page);
  await page.getByRole("slider").fill("800"); await expect(page.locator("li[data-cut=own]")).toContainText("$4.50");
  await expect(page.getByText("You could lose 16 in 100 sales")).toBeVisible();

  await page.goto("/app/combos");
  await page.getByLabel("Name of the combo").fill("Sub and soup");
  await page.getByLabel("Dish 1").selectOption({ label: "Italian sub, $14.00" }); await page.getByLabel("Dish 2").selectOption({ label: "Soup, $7.00" }); await page.getByLabel("Combo price").fill("19");
  // $19.00 less 25%, $5.00 food, $0.30 box and one $0.50 bag.
  await expect(page.getByText("At $19.00 the combo leaves $8.45.")).toBeVisible(); await checkPage(page);
  await page.getByRole("button", { name: "Add combo" }).click();
  await expect(page.getByText("$2.75 more than the best one alone, which leaves $5.70.")).toBeVisible(); await checkPage(page);

  // Orders without items, then totals for the month out of a zip.
  await addReport(page, csv("june.csv", MONEY)); await page.getByRole("button", { name: "Add this DoorDash report" }).click(); await page.waitForURL("**/app/reports?added=1");
  const zip = Buffer.from(zipSync({ "readme.csv": strToU8("About,This file\nMade,June"), "mix.csv": strToU8("Item name,Quantity sold,Gross sales\nItalian sub,2,28.00\nWings,1,10.00") }));
  await addReport(page, { name: "mix.zip", mimeType: "application/zip", buffer: zip });
  await page.getByLabel("Which file in the zip?").selectOption({ label: "mix.csv" });
  await page.getByLabel("What does each row say?").selectOption("totals");
  const add = page.getByRole("button", { name: "Add this DoorDash report" }); await expect(add).toBeDisabled();
  await page.getByLabel("First day it covers").fill("2026-06-01"); await page.getByLabel("Last day", { exact: true }).fill("2026-06-30"); await checkPage(page);
  await add.click(); await page.waitForURL("**/app/reports?added=1");
  await page.goto("/app"); await expect(page.getByRole("heading", { name: "The apps sold $38.00 of your food. $3.00 was left." })).toBeVisible(); await expect(page.getByText("Some of these come from item totals.")).toBeVisible();

  await page.goto("/app/offers");
  await page.getByLabel("What do you call it?").fill("$2 off wings"); await page.getByLabel("First day").fill("2026-06-02"); await page.getByLabel("Last day").fill("2026-06-02");
  await page.getByRole("button", { name: "Add offer" }).click();
  await expect(page.getByRole("heading", { name: "$2 off wings" })).toBeVisible(); await expect(page.getByText("What you gave away")).toBeVisible(); await checkPage(page);
  await page.getByRole("link", { name: "Change or delete" }).click(); await page.waitForURL(/offers\/./); await checkPage(page);
  await page.getByRole("button", { name: "Delete this offer" }).click(); await page.getByRole("button", { name: "Yes, delete this offer" }).click();
  await page.waitForURL("**/app/offers"); await expect(page.getByText("No offers yet.")).toBeVisible();
  expect(errors).toEqual([]);
});

test("the sandwich on the home page follows the price, the food, the plan and the offer", async ({ page }) => {
  await page.goto("/");
  const own = page.locator("li[data-cut=own]"), says = page.locator(".verdict");
  // $14.00 less 30%, a fifth off, $4.55 of food and a $0.85 box.
  await expect(own).toContainText("$1.60"); await expect(says).toContainText("leaves you $9.45");
  await page.getByLabel("With a 20% off offer").uncheck(); await expect(own).toContainText("$4.40"); await expect(says).toContainText("it would have to be $21.49");
  await page.getByLabel("Your app and plan").selectOption({ label: "DoorDash Basic, 15%" }); await expect(own).toContainText("$6.50");
  await page.getByLabel(/App price/).fill("2150"); await expect(page.getByRole("heading", { level: 1 })).toContainText("$21.50"); await expect(says).toContainText("as much, or more");
  await page.getByLabel(/App price/).fill("900"); await page.getByLabel(/Food cost/).fill("900"); await expect(own).toContainText("You are short"); await checkPage(page);
});

test("every screen of the sample opens, fits and is accessible", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = watch(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Open a sample sub shop" }).click();
  await page.waitForURL("**/app");
  await expect(page.getByText("This is a made-up sub shop")).toBeVisible();
  const get = async <T,>(path: string) => (await (await page.request.get(path)).json()) as T, ids = (l: { id: string }[]) => l.map((x) => x.id);
  const dishes = ids((await get<{ dishes: { id: string }[] }>("/api/dishes")).dishes), lists = ids((await get<{ lists: { id: string }[] }>("/api/prices")).lists), offers = ids((await get<{ offers: { id: string }[] }>("/api/offers")).offers), combos = ids((await get<{ combos: { id: string }[] }>("/api/combos")).combos);
  for (const path of ["/app", "/app/dishes", "/app/dishes?show=low", "/app/dishes?show=missing", "/app/dishes/import", "/app/orders", "/app/orders?show=losing", "/app/orders?show=open", "/app/orders?q=none-like-this", "/app/reports", "/app/names", "/app/prices", "/app/offers", "/app/combos", "/app/restaurant", "/app/settings", "/app/history", ...dishes.slice(0, 3).map((id) => `/app/dishes/${id}`), ...lists.map((id) => `/app/prices/${id}`), ...offers.map((id) => `/app/offers/${id}`), ...combos.map((id) => `/app/combos/${id}`)]) { expect((await page.goto(path))!.status(), path).toBe(200); await checkPage(page); }
  await page.goto("/app/orders?show=losing"); await page.locator("tbody th a").first().click(); await page.waitForURL(/orders\/./); await checkPage(page);
  expect(errors).toEqual([]);
});

test("invite, reset the password, export and delete", async ({ page, browser }) => {
  const email = await signUp(page), guest = newEmail("guest");
  await page.goto("/app/settings");
  // The zone came from the browser when the workspace was made.
  const zone = page.getByRole("combobox", { name: "Time zone" }); await expect(zone).toHaveValue(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone));
  await zone.selectOption("America/Los_Angeles"); await page.getByRole("button", { name: "Save time zone" }).click(); await expect(page.getByText("Saved.")).toBeVisible();
  await page.reload(); await expect(zone).toHaveValue("America/Los_Angeles");
  await page.getByLabel("Email of the person to invite").fill(guest);
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(page.getByText(guest)).toBeVisible();
  const other = await browser.newContext(), theirs = await other.newPage();
  await theirs.goto(linkIn(lastMail(guest)));
  await expect(theirs.getByRole("heading", { name: "Join Corner Shop" })).toBeVisible();
  await checkPage(theirs);
  await theirs.getByLabel("Your name").fill("Guest"); await theirs.getByLabel("Password").fill(password);
  await theirs.getByRole("button", { name: "Create account and join" }).click();
  await theirs.waitForURL("**/app");
  await theirs.goto("/app/settings");
  await expect(theirs.getByText("Pacific. An owner can change it.")).toBeVisible(); await expect(theirs.getByRole("combobox", { name: "Time zone" })).toHaveCount(0);
  await expect(theirs.getByRole("button", { name: "Delete workspace" })).toHaveCount(0);
  await other.close();
  await page.goto("/app"); await openMenu(page);
  await page.getByRole("button", { name: "Sign out" }).click(); await page.waitForURL("**/");
  await page.goto("/forgot"); await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send me a link" }).click();
  await expect(page.getByText("a link is on its way")).toBeVisible();
  await page.goto(linkIn(lastMail(email)));
  await page.getByLabel("New password").fill("a brand new password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await page.waitForURL("**/sign-in?reset=1");
  await signIn(page, email, "a brand new password");
  for (const path of ["/app/account", "/app/settings"]) { await page.goto(path); await checkPage(page); }
  const zip = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download everything" }).click();
  expect((await zip).suggestedFilename()).toMatch(/\.zip$/);
  await page.getByRole("button", { name: "Delete workspace" }).click();
  await page.getByRole("button", { name: "Yes, delete workspace" }).click();
  await page.waitForURL("**/welcome");
});

test("on a phone the links are behind one Menu button, and the contact form sends", async ({ page }, info) => {
  await page.goto("/");
  const button = page.getByRole("button", { name: "Menu", exact: true }), link = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Help" });
  if (info.project.name === "phone") {
    await expect(link).toBeHidden(); expect((await page.locator("header").boundingBox())!.height).toBeLessThan(80);
    await button.click(); await checkPage(page); await page.keyboard.press("Escape"); await expect(link).toBeHidden(); await expect(button).toBeFocused(); await button.click();
  } else await expect(button).toBeHidden();
  await link.click(); await page.waitForURL("**/help"); await page.goto("/contact");
  await page.getByLabel("Your name").fill("Sam"); await page.getByLabel("Email").fill("sam@example.com"); await page.getByLabel("Message", { exact: true }).fill("Hello there");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Your message is saved")).toBeVisible();
});

test("wrong password says so", async ({ page }) => {
  await page.goto("/sign-in"); await page.getByLabel("Email").fill("nobody@example.com"); await page.getByLabel("Password").fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
});

test("every public page is accessible and fits the screen", async ({ page }) => {
  for (const path of site) { await page.goto(path); await checkPage(page); }
});

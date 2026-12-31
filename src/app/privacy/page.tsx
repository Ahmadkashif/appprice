import type { Metadata } from "next";
import { Site } from "../site";
export const metadata: Metadata = { title: "Privacy", description: "What AppPrice keeps, why, and how to delete it." };
// DRAFT: needs a lawyer's review before launch. See STATUS.md.
export default function Page() {
  return <Site narrow><h1>Privacy</h1>
    <h2>What we keep</h2><p>Your account: name, email and a scrambled password. Your restaurant: apps and rates, menu, food costs, the reports you add, offers, combos and price lists. A history of who changed what. If you write to us, your name, email and message.</p>
    <h2>Your guests</h2><p>We need no names, addresses or phone numbers of guests, and read none into your records. If a report has a column with them, leave it out or delete it before you add the file, because we keep the file as you gave it.</p>
    <h2>Who sees it</h2><p>The people in your workspace. Reports are read on your own computer and on our server, and are not sent to another company. We do not sell data, show it to the apps or other restaurants, or train models on it.</p>
    <h2>Cookies</h2><p>We set cookies only to keep you signed in. There is no tracking.</p>
    <h2>Deleting</h2><p>You can delete a report, a dish, a workspace or your account at any time. Sample workspaces are deleted after 24 hours. Backups may hold deleted records for a time.</p></Site>;
}

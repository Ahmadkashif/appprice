import type { Metadata } from "next";
import { Site } from "../site";
export const metadata: Metadata = { title: "Terms", description: "The terms for using AppPrice." };
// DRAFT: needs a lawyer's review before launch. See STATUS.md.
export default function Page() {
  return <Site narrow><h1>Terms</h1>
    <h2>The service</h2><p>AppPrice works out what orders and dishes leave you, from the reports and costs you give it. It can misread a report, so you check the columns before they count. It does not give accounting, tax or legal advice.</p>
    <h2>Prices</h2><p>You decide every price and change it in the app yourself. You are responsible for following your agreement with each app and the rules where you are.</p>
    <h2>The delivery apps</h2><p>AppPrice is not connected to, or approved by, DoorDash, Uber Eats, Grubhub or any other app. Their names belong to them.</p>
    <h2>Your records</h2><p>They stay yours. You confirm that you may add the files you upload.</p>
    <h2>Paying</h2><p>Plans are paid by the month and renew until you cancel. After you cancel you can still read and export your records.</p>
    <h2>Fair use</h2><p>Do not share accounts, try to reach other workspaces, or put the service under needless load.</p>
    <h2>If something goes wrong</h2><p>We work to keep the service running and your records safe, but we cannot promise that it never fails. Keep your own reports and exports.</p></Site>;
}

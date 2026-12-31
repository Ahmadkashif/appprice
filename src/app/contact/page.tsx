import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/client/contact";
import { env } from "@/server/env";
import { Site } from "../site";
export const metadata: Metadata = { title: "Contact", description: "Write to AppPrice with a question, or about a report we read wrong." };
export const dynamic = "force-dynamic";
export default function Page() {
  const to = env.named("CONTACT_EMAIL");
  return <Site><h1>Write to us</h1><div className="split side"><section className="sheet" aria-label="Your message"><ContactForm /></section><div><h2>About a report</h2><p>Tell us which app it is from, its column headings, and what we read wrong. Please don&apos;t send the report itself.</p><h2>About a fee</h2><p>We can explain our sum. Only the app can explain its bill, so ask them about a charge you don&apos;t know.</p>{to && <p>You can also write to <a href={`mailto:${to}`}>{to}</a>.</p>}<p>The <Link href="/help">help page</Link> may already have the answer.</p></div></div></Site>;
}

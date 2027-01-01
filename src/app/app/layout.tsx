import Link from "next/link";
import type { ReactNode } from "react";
import { Do } from "@/client/account-forms";
import { Tabs } from "@/client/bits";
import { Menu } from "@/client/menu";
import { nice } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { standing } from "@/server/plans";
import { dayOf } from "@/server/zone";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const ws = await pageWorkspace(), { state, trialEndsAt, billing } = standing(ws.id);
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top"><div>
        <Link className="brand" href="/app"><img src="/symbol.svg" alt="" width={46} height={32} />AppPrice</Link>
        <Menu id="more"><div className="end"><Tabs label="More" items={[["/app/reports", "Reports"], ["/app/restaurant", "Restaurant"], ["/app/settings", "Workspace"], ...(ws.sample ? [] : [["/app/account", "Account"] as [string, string]])]} />
          {!ws.sample && <><Do path="/api/auth/sign-out" then="/">Sign out</Do></>}</div></Menu>
      </div></header>
      <div className="tabs"><div><Tabs label="Main" items={[["/app", "Month"], ["/app/dishes", "Dishes"], ["/app/orders", "Orders"], ["/app/prices", "New prices"], ["/app/offers", "Offers"], ["/app/combos", "Combos"]]} /></div></div>
      {state === "sample" && <p role="note" className="banner"><span>This is a made-up sub shop with made-up orders. It is deleted after 24 hours. <Link href="/sign-up">Create an account to use your own</Link></span></p>}
      {state === "trial" && billing && <p role="note" className="banner"><span>Free trial until {nice(dayOf(ws, trialEndsAt))}. <Link href="/app/settings#plan">See plans</Link></span></p>}
      {state === "ended" && <p role="note" className="banner"><span>Your free trial has ended. You can read and export everything. <Link href="/app/settings#plan">Choose a plan to make changes</Link></span></p>}
      <main id="main">{children}</main>
    </>
  );
}

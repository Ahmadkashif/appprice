import Link from "next/link";
import type { ReactNode } from "react";
import { Menu } from "@/client/menu";

const links = [["/how-it-works", "How it works"], ["/pricing", "Pricing"], ["/method", "Does it hold up?"], ["/help", "Help"]] as const;
export function Site({ children, narrow, wide }: { children: ReactNode; narrow?: boolean; wide?: boolean }) {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top"><div><Link prefetch={false} className="brand" href="/"><img src="/symbol.svg" alt="" width={46} height={32} />AppPrice</Link><Menu><nav aria-label="Main">{links.map(([h, t]) => <Link prefetch={false} key={h} href={h}>{t}</Link>)}</nav><div className="end"><Link prefetch={false} href="/sign-in">Sign in</Link><Link prefetch={false} className="button" href="/sign-up">Create account</Link></div></Menu></div></header>
      <main id="main" className={narrow ? "narrow" : wide ? "wide" : undefined}>{children}</main>
      <footer className="foot"><div><p>AppPrice, for restaurants on the delivery apps.</p><nav aria-label="More">{[["/contact", "Contact"], ["/privacy", "Privacy"], ["/terms", "Terms"]].map(([h, t]) => <Link prefetch={false} key={h} href={h!}>{t}</Link>)}</nav></div></footer>
    </>
  );
}

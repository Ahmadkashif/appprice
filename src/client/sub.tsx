import { useId } from "react";
import { dollars } from "@/engine/money";

export type Cut = "app" | "offers" | "food" | "pack" | "own";
export const CUTS: Record<Cut, string> = { app: "The app", offers: "Your offers", food: "Food", pack: "Packaging", own: "Left for you" };
type Tone = { top: string; shine: string; leaf: string; red: string; cheese: string; meat: string; low: string };
// Each cut that goes to someone else is one colour. Only your own bite looks like food.
const TONES: Record<Cut, Tone> = {
  app: { top: "#4b5f8c", shine: "#6f82ad", leaf: "#8d9dc2", red: "#394b75", cheese: "#a9b6d3", meat: "#394b75", low: "#4b5f8c" },
  offers: { top: "#993f78", shine: "#b8659a", leaf: "#d08fb8", red: "#7a2d5e", cheese: "#e0b0ce", meat: "#7a2d5e", low: "#993f78" },
  food: { top: "#d99a14", shine: "#efbd55", leaf: "#f6d58d", red: "#b57d08", cheese: "#fae6b8", meat: "#b57d08", low: "#d99a14" },
  pack: { top: "#a69c86", shine: "#c2baa7", leaf: "#d8d2c4", red: "#877e6a", cheese: "#e6e2d8", meat: "#877e6a", low: "#a69c86" },
  own: { top: "#c97a35", shine: "#e6a562", leaf: "#6fae2e", red: "#d63f2a", cheese: "#ffd45c", meat: "#a34747", low: "#c97a35" },
};
const LEAF = (() => { let d = "M4 96"; for (let x = 4; x < 980; x += 62) d += ` q15.5 ${x % 4 ? 26 : 34} 31 6 t31 -6`; return `${d} V84 H4 Z`; })();
/** The whole sandwich in one set of colours. Every slice shows its own stretch of it, so the cuts line up. */
function Whole({ t }: { t: Tone }) {
  return (
    <>
      <path d="M0 146h1000v16c0 26-24 38-58 38H58c-34 0-58-12-58-38z" fill={t.low} />
      <path d="M10 122h980v28H10z" fill={t.meat} /><path d="M22 136h956" stroke={t.shine} strokeOpacity=".45" strokeWidth="5" strokeDasharray="70 26" />
      <path d={`M14 110h972l-0 6${Array.from({ length: 12 }, (_, i) => `l-40 22-41-22`).join("")}z`} fill={t.cheese} />
      {Array.from({ length: 13 }, (_, i) => <rect key={i} x={20 + i * 74.5} y="98" width="66" height="17" rx="8" fill={t.red} />)}
      <path d={LEAF} fill={t.leaf} />
      <path d="M0 92C0 40 46 8 118 8h764c72 0 118 32 118 84z" fill={t.top} />
      <path d="M44 58c12-20 42-32 84-32h690" fill="none" stroke={t.shine} strokeWidth="11" strokeLinecap="round" />
      {Array.from({ length: 24 }, (_, i) => <ellipse key={i} cx={70 + i * 38} cy={[48, 66, 40, 58][i % 4]} rx="7" ry="3.6" transform={`rotate(${[18, -22, 8, 30][i % 4]} ${70 + i * 38} ${[48, 66, 40, 58][i % 4]})`} fill={t.shine} />)}
    </>
  );
}

/** One price, or a month of them, cut into who gets what. The list below it says the same in words. */
export function SubChart({ price, cuts, of = "price", small, refunds }: { price: number; cuts: Partial<Record<Cut, number>>; of?: string; small?: boolean; /** The app's slice holds refunds too. */ refunds?: boolean }) {
  const id = useId().replace(/[^\w]/g, ""), costs = (["app", "offers", "food", "pack"] as Cut[]).map((k): [Cut, number] => [k, Math.max(0, cuts[k] ?? 0)]).filter(([, v]) => v > 0), spent = costs.reduce((n, [, v]) => n + v, 0), own = cuts.own ?? price - spent;
  const total = Math.max(price, spent, 1), all: [Cut, number][] = [...costs, ...(own > 0 ? [["own", own] as [Cut, number]] : [])], edge = (price / total) * 1000, share = (v: number) => `${price > 0 ? Math.round((v / price) * 100) : 0}%`;
  let at = 0;
  const slices = all.map(([k, v]) => { const x = at, w = (v / total) * 1000; at += w; return { k, v, x, w }; }).filter((s) => s.w > 2);
  return (
    <figure className={small ? "sub small" : "sub"}>
      <svg viewBox="0 0 1000 214" role="img" aria-label={`Of ${dollars(price)}: ${all.map(([k, v]) => `${k === "app" && refunds ? "app and refunds" : CUTS[k].toLowerCase()} ${dollars(v)}`).join(", ")}${own < 0 ? `. It is ${dollars(-own)} short` : ""}.`}>
        <defs>{slices.map((s, i) => <clipPath key={s.k} id={`${id}${s.k}`}><rect x={s.x + (i ? 5 : 0)} y="0" width={Math.max(1, s.w - (i ? 5 : 0) - (i < slices.length - 1 ? 5 : 0))} height="214" /></clipPath>)}</defs>
        {slices.map((s) => <g key={s.k} clipPath={`url(#${id}${s.k})`}><Whole t={TONES[s.k]} /></g>)}
        {own < 0 && <g><path d={`M${edge} 0V214`} stroke="#b3261a" strokeWidth="7" /><path d={`M${edge} 207H1000`} stroke="#b3261a" strokeWidth="9" strokeDasharray="16 9" /></g>}
      </svg>
      <figcaption><ul className="cuts">
        {(["app", "offers", "food", "pack"] as const).filter((k) => cuts[k] !== undefined && (cuts[k]! > 0 || k !== "offers")).map((k) => <li key={k} data-cut={k}><span>{k === "app" && refunds ? "App and refunds" : CUTS[k]}</span><b>{dollars(cuts[k]!)}</b><small>{share(cuts[k]!)}</small></li>)}
        <li data-cut="own" className={own < 0 ? "short" : undefined}><span>{own < 0 ? "You are short" : CUTS.own}</span><b>{dollars(Math.abs(own))}</b><small>{own < 0 ? `of the ${of}` : share(own)}</small></li>
      </ul></figcaption>
    </figure>
  );
}

/** A small sandwich for a table row: how much of it is still yours. */
export function Bite({ part }: { part: number | null }) {
  const id = useId().replace(/[^\w]/g, ""), w = Math.max(0, Math.min(1, part ?? 0)) * 120;
  return (
    <svg className="bite" viewBox="0 0 120 30" aria-hidden="true">
      <defs><clipPath id={id}><rect x={120 - w} width={w} height="30" /></clipPath></defs>
      <path d="M0 14C0 5 7 0 16 0h88c9 0 16 5 16 14zM0 20h120v2c0 5-4 8-9 8H9c-5 0-9-3-9-8z" fill="#cdd1c2" />
      {w > 0 && <g clipPath={`url(#${id})`}><path d="M0 14C0 5 7 0 16 0h88c9 0 16 5 16 14z" fill="#c97a35" /><path d="M0 14h120v3H0z" fill="#6fae2e" /><path d="M0 17h120v3H0z" fill="#d63f2a" /><path d="M0 20h120v2c0 5-4 8-9 8H9c-5 0-9-3-9-8z" fill="#c97a35" /></g>}
      {part !== null && part < 0 && <path d="M3 15h114" stroke="#b3261a" strokeWidth="4" strokeDasharray="8 5" />}
    </svg>
  );
}

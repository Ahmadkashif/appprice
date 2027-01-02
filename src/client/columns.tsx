"use client";
import type { Ask } from "@/engine/read/asks";
import { type Columns, type Field, FIELDS, type Kind, missing } from "@/engine/read/columns";

/** The first rows as they were read, with a choice above each column for what it holds. */
export function ColumnChooser({ rows, head, columns, kind, set, open = [] }: { rows: string[][]; head: number; columns: Columns; kind: Kind; set: (head: number, c: Columns, /** The column somebody chose for. */ at?: number) => void; /** Columns a question is open about. */ open?: Ask[] }) {
  const near = rows.slice(Math.max(0, head), Math.max(0, head) + 6), wide = Math.min(120, Math.max(1, ...near.map((r) => r.length))), need = missing(kind, columns);
  return (
    <div className="chooser">
      {need.length > 0 && <p className="note" role="status">Choose the column for: {need.map((f) => f.label.toLowerCase()).join(", ")}.</p>}
      <div className="scroll" tabIndex={0} role="region" aria-label="Columns as read"><table>
        <thead><tr>{Array.from({ length: wide }, (_, i) => <th key={i} scope="col"><select aria-label={`Column ${i + 1}${near[0]?.[i] ? `, headed ${near[0]![i]}` : ""}`} value={open.some((a) => a.at === i) ? "?" : columns[i] ?? ""} onChange={(e) => {
          const f = (e.target.value || null) as Field | null, many = FIELDS[kind].find((x) => x.field === f)?.many;
          set(head, Array.from({ length: Math.max(wide, columns.length) }, (_, c) => (c === i ? f : f && !many && columns[c] === f ? null : columns[c] ?? null)), i);
        }}>{open.some((a) => a.at === i) && <option value="?" disabled>Not settled yet</option>}<option value="">Leave out</option>{FIELDS[kind].map((f) => <option key={f.field} value={f.field}>{f.label}</option>)}</select></th>)}</tr></thead>
        <tbody>{near.map((r, n) => <tr key={n} className={n === 0 && head >= 0 ? "was-head" : undefined}>{Array.from({ length: wide }, (_, i) => <td key={i} title={r[i]}>{r[i]}</td>)}</tr>)}</tbody>
      </table></div>
      <p className="row"><button type="button" className="quiet" disabled={head <= 0} onClick={() => set(head - 1, columns)}>Headings are one row higher</button><button type="button" className="quiet" disabled={head >= rows.length - 2} onClick={() => set(head + 1, columns)}>One row lower</button></p>
    </div>
  );
}

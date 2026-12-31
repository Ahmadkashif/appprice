import { product } from "../../../../product.config";
import { addReport, type Counts, type ReportRow, ReportShape } from "@/product/records";
import { api, form } from "@/server/api";
import { Oops } from "@/server/errors";

const show = (r: ReportRow) => ({ id: r.id, app: r.app, kind: r.kind, file: r.file_name, from: r.from_day, to: r.to_day, counts: JSON.parse(r.counts) as Counts, added_by: r.added_by, created_at: r.created_at });
export const GET = api(({ ws }) => ({ reports: ws.data.list<ReportRow>("report", { desc: true }).map(show) }));
export const POST = api(async ({ ws, req }) => {
  const f = await form(req), file = f.get("file"), about = f.get("about");
  if (!(file instanceof File) || !file.size) throw new Oops(400, "Choose a file first.");
  if (file.size > product.uploads.maxMb * 1e6) throw new Oops(413, `That file is over ${product.uploads.maxMb} MB. Download fewer days at a time.`);
  let given: unknown; try { given = JSON.parse(String(about)); } catch { throw new Oops(400, "Choose the columns first."); }
  const r = await addReport(ws, { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) }, ReportShape.parse(given));
  ws.record("report.added", r.file_name);
  return { report: show(r) };
});

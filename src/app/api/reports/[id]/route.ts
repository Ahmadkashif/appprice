import { dropReport } from "@/product/records";
import { api } from "@/server/api";

export const DELETE = api(({ ws, params }) => { const r = dropReport(ws, params.id!); ws.record("report.deleted", r.file_name, { app: r.app, kind: r.kind, from_day: r.from_day, to_day: r.to_day, counts: JSON.parse(r.counts), added_by: r.added_by, added_at: r.created_at }); });

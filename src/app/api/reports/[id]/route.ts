import { dropReport } from "@/product/records";
import { api } from "@/server/api";

export const DELETE = api(({ ws, params }) => { const r = dropReport(ws, params.id!); ws.record("report.deleted", r.file_name); });

import { type BundleRow, BundleShape, comboLog, saveBundle } from "@/product/records";
import { api } from "@/server/api";

export const PUT = api(async ({ ws, params, body }) => { const was = comboLog(ws.data.get<BundleRow>("bundle", params.id!, "That combo")), c = saveBundle(ws, await body(BundleShape), params.id); ws.record("combo.changed", c.name, was, comboLog(c)); return { combo: { id: c.id, name: c.name } }; });
export const DELETE = api(({ ws, params }) => { const c = ws.data.remove<BundleRow>("bundle", params.id!, "That combo"); ws.record("combo.deleted", c.name, comboLog(c)); });

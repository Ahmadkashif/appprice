import { type BundleRow, BundleShape, saveBundle } from "@/product/records";
import { api } from "@/server/api";

export const PUT = api(async ({ ws, params, body }) => { ws.data.get("bundle", params.id!, "That combo"); const c = saveBundle(ws, await body(BundleShape), params.id); ws.record("combo.changed", c.name); return { combo: { id: c.id, name: c.name } }; });
export const DELETE = api(({ ws, params }) => { const c = ws.data.remove<BundleRow>("bundle", params.id!, "That combo"); ws.record("combo.deleted", c.name); });

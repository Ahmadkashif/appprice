import { type OfferRow, OfferShape, saveOffer } from "@/product/records";
import { api } from "@/server/api";

export const PUT = api(async ({ ws, params, body }) => { ws.data.get("offer", params.id!, "That offer"); const o = saveOffer(ws, await body(OfferShape), params.id); ws.record("offer.changed", o.name); return { offer: { id: o.id, name: o.name } }; });
export const DELETE = api(({ ws, params }) => { const o = ws.data.remove<OfferRow>("offer", params.id!, "That offer"); ws.record("offer.deleted", o.name); });

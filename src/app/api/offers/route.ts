import { book, offerResults } from "@/product/books";
import { OfferShape, saveOffer } from "@/product/records";
import { api } from "@/server/api";

export const GET = api(({ ws }) => ({ offers: offerResults(book(ws)).map((o) => ({ ...o.offer, workspace_id: undefined, dishes: o.dishes, result: o.result })) }));
export const POST = api(async ({ ws, body }) => { const o = saveOffer(ws, await body(OfferShape)); ws.record("offer.added", o.name); return { offer: { id: o.id, name: o.name } }; });

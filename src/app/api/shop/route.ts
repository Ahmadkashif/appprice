import { saveShop, shopOf, ShopShape } from "@/product/records";
import { api } from "@/server/api";

export const GET = api(({ ws }) => ({ shop: shopOf(ws) }));
export const PUT = api(async ({ ws, body }) => {
  const v = await body(ShopShape), before = shopOf(ws);
  saveShop(ws, v);
  ws.record("restaurant.saved", v.apps.map((a) => a.name).join(", "), before.ready ? before : undefined, v);
  return { shop: shopOf(ws) };
});

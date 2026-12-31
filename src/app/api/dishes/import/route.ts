import { addMenu, MenuShape } from "@/product/records";
import { plural } from "@/product/words";
import { api } from "@/server/api";

export const POST = api(async ({ ws, body }) => {
  const r = addMenu(ws, await body(MenuShape));
  ws.record("menu.added", `${plural(r.added, "new dish", "new dishes")}, ${r.updated} updated`);
  return r;
});

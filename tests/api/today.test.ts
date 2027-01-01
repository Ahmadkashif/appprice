import { afterEach, expect, test, vi } from "vitest";
import { db } from "@/server/db";
import { signUp } from "./helpers";
import { filled } from "./made";

afterEach(() => { vi.useRealTimers(); });
const at = (now: string) => vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
const approved = async () => {
  const p = await signUp(); await filled(p);
  const { list } = await p.ok("POST", "/api/prices", { name: "New", app: "doordash", limit: 40, ending: "99", goal: { kind: "same" } }), change = (body: object) => p.call("PATCH", `/api/prices/${list.id}`, body);
  expect((await change({ do: "approve" })).status).toBe(200);
  return { p, change, live: () => (db().prepare("select live_on from price_list where id = ?").get(list.id) as { live_on: string | null }).live_on };
};

// In the first two the day in UTC is one ahead, and in the last one it is one behind.
test.each([["America/New_York", "2027-01-15T01:00:00Z", "2027-01-14", "2027-01-15"], ["America/Los_Angeles", "2027-01-15T01:00:00Z", "2027-01-14", "2027-01-15"], ["Asia/Tokyo", "2027-01-14T20:00:00Z", "2027-01-15", "2027-01-16"]])("%s: prices can go in today and not tomorrow", async (zone, now, day, tomorrow) => {
  at(now);
  const { p, change, live } = await approved(); await p.ok("PUT", "/api/workspace/zone", { zone });
  expect((await change({ do: "live", day: tomorrow })).status).toBe(409); expect(live()).toBeNull();
  expect((await change({ do: "live", day })).status).toBe(200); expect(live()).toBe(day);
  expect((await p.get("/api/workspace/export")).headers.get("content-disposition")).toContain(day);
});

test("a new zone doesn't move a day that is already saved", async () => {
  at("2027-01-15T01:00:00Z");
  const { p, change } = await approved(); await change({ do: "live", day: "2027-01-14" });
  const saved = () => ["price_list", "report", "order_event", "charge"].map((t) => db().prepare(`select * from "${t}" where workspace_id = ?`).all(p.ws)), before = saved();
  for (const zone of ["Pacific/Honolulu", "Pacific/Auckland"]) { await p.ok("PUT", "/api/workspace/zone", { zone }); expect(saved()).toEqual(before); }
});

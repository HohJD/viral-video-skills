import assert from "node:assert/strict";
import { test } from "node:test";
import { capPerCreator, creatorMultiple, dedupe, engagement, featureContrast, momentum } from "../scripts/analytics.mjs";

test("creator multiple: candidate excluded, 5-comparator gate, positive baseline", () => {
  const o = [1, 2, 3, 4, 5, 6].map((i) => ({ id: `p${i}`, value: 1000 }));
  assert.equal(creatorMultiple({ id: "c", value: 5000 }, [...o, { id: "c", value: 5000 }]).multiple, 5);
  assert.equal(creatorMultiple({ id: "c", value: 5000 }, o.slice(0, 4)).status, "insufficient_baseline");
  assert.equal(creatorMultiple({ id: "c", value: 5000 }, o.map((x) => ({ ...x, value: 0 }))).status, "insufficient_baseline");
  assert.equal(creatorMultiple({ id: "c", value: null }, o).status, "no_value");
});
test("missing counters never become zero-based rates", () => {
  assert.deepEqual(engagement({ views: 1000, likes: 50, comments: 10, saves: null, shares: null }), { likesCommentsPerView: 6, savesSharesPerView: null, commentsPerView: 1 });
  assert.equal(engagement({ views: null, likes: 5, comments: 1 }).likesCommentsPerView, null);
});
test("dedupe + creator cap", () => {
  const r = (id, url, by) => ({ id, platform: "tiktok", url, creator: "a", discoveredBy: by });
  assert.equal(dedupe([r("1", "u", "#a"), r("1", "u?x", "#b")])[0].discoveredBy, "#a, #b");
  assert.equal(capPerCreator([{ creator: "A" }, { creator: "a" }, { creator: "a" }]).length, 2);
});
test("momentum ignores cached captures", () => {
  const a = { capturedAt: "2026-12-09T00:00:00Z", cache: "miss", views: 100 }, b = { capturedAt: "2026-12-09T10:00:00Z", cache: "miss", views: 600 };
  assert.equal(momentum([a, b]).perHour, 50);
  assert.equal(momentum([a, { ...b, cache: "hit" }]).status, "needs_two_fresh");
});
test("shared features don't distinguish", () => {
  assert.equal(featureContrast([["demo"], ["demo"]], [["demo"]])[0].distinguishes, false);
  assert.equal(featureContrast([["screen recording"], ["screen recording"]], [["list"]])[0].distinguishes, true);
});

// Offline tests for the scraping core: context.dev is simulated, so these run anywhere with no key or credits.
import assert from "node:assert/strict";
import { test } from "node:test";
import { collectIdeaEvidence, inspiration, questions, research, viralFeed } from "../scripts/core.mjs";

const video = (id, user, views, caption, extra = {}) => ({ id, url: `https://www.tiktok.com/@${user}/video/${id}`, author: { username: user }, caption, view_count: views, like_count: Math.round(views / 10), comment_count: 5, ...extra });
const reel = (id, user, views, caption) => ({ id, shortcode: id, url: `https://www.instagram.com/reel/${id}/`, owner: { username: user }, caption, view_count: views, like_count: Math.round(views / 20) });
function mockContext(routes) {
  const calls = [];
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    calls.push(body.url ?? body.query);
    const hit = Object.entries(routes).find(([k]) => (body.url ?? "").includes(k));
    const data = hit ? hit[1] : null;
    const payload = data === "NOT_FOUND" ? { parsed: { success: false, error_code: "NOT_FOUND" }, key_metadata: { credits_consumed: 1 } } : { parsed: { success: !!data, data }, key_metadata: { credits_consumed: 1 }, cache_metadata: { status: "miss" } };
    return new Response(JSON.stringify(payload), { status: 200 });
  };
  return calls;
}

test("viralFeed balances TikTok and Instagram, keeps only on-topic posts, one per creator", async () => {
  mockContext({
    "tiktok.com/tag/github": { videos: [video("1", "a", 9e6, "github repo that blew up"), video("2", "a", 8e6, "another github gem"), video("3", "b", 7e6, "github stars race"), video("4", "c", 6e6, "github tool"), video("5", "d", 5e6, "cooking pasta")] },
    "tiktok.com/tag/opensource": { videos: [] },
    "instagram.com/popular/github": { posts: [reel("r1", "x", 2e5, "github repo of the week"), reel("r2", "y", 1e5, "best github projects"), reel("r3", "z", 9e4, "github for beginners")] },
    "instagram.com/popular/opensource": "NOT_FOUND",
  });
  const f = await viralFeed([{ name: "GitHub projects", tags: ["github", "opensource"] }], { key: "test" });
  const posts = f.pillars[0].posts;
  assert.equal(posts.filter((p) => p.platform === "instagram").length, 3, "3 Instagram even though TikTok views are far larger");
  assert.equal(posts.filter((p) => p.platform === "tiktok").length, 3);
  assert.ok(!posts.some((p) => p.caption.includes("pasta")), "off-topic post dropped");
  assert.equal(new Set(posts.map((p) => p.creator)).size, posts.length, "one post per creator");
  assert.ok(f.cost.failed.some((x) => x.includes("NOT_FOUND")), "failed calls are reported, not hidden");
});

test("viralFeed falls back to the pillar's words when no hashtag has an Instagram page", async () => {
  const calls = mockContext({ "tiktok.com/tag/": { videos: [] }, "instagram.com/popular/malaysian-meal": { posts: [reel("m1", "k", 5e4, "malaysian meal prep")] }, "instagram.com/popular/": "NOT_FOUND" });
  const f = await viralFeed([{ name: "Malaysian meal prep", tags: ["mealprepmy", "lauk"] }], { key: "test" });
  assert.equal(f.pillars[0].posts.length, 1);
  assert.ok(calls.some((u) => u?.includes("popular/malaysian-meal")));
});

test("inspiration: standouts vs the creator's own median, bare @handle read on both platforms", async () => {
  const feed = Array.from({ length: 8 }, (_, i) => video(`v${i}`, "nate", i === 3 ? 50000 : 1000, `post ${i}`, { posted_at: `2026-11-0${i + 1}T00:00:00Z` }));
  const calls = mockContext({ "tiktok.com/@nate": { videos: feed }, "instagram.com/nate/": { latest_posts: [] } });
  const r = await inspiration("@nate", { key: "test" });
  assert.ok(calls.some((u) => u?.includes("tiktok.com/@nate")) && calls.some((u) => u?.includes("instagram.com/nate")));
  const c = r.creators.find((x) => x.platform === "tiktok");
  assert.equal(c.usual, 1000);
  assert.equal(c.top[0].vsUsual.multiple, 50, "50,000 vs a 1,000 median (the post itself excluded)");
  assert.equal(c.series.length, 8);
  assert.ok(!r.creators.some((x) => x.platform === "instagram"), "a platform with no posts is dropped");
});

test("plan starts from a single normalized reference and preserves it through discovery", async () => {
  const url = "https://www.instagram.com/reel/r1/";
  const calls = mockContext({
    [url]: reel("r1", "creator", 5000, "Easy rice bowls"),
    "instagram.com/creator/": { latest_posts: [{ url }] },
    "instagram.com/popular/": { posts: [reel("r1", "creator", 5000, "Easy rice bowls")] },
  });
  const { result } = await research("", { key: "test", links: [url, `${url}?igsh=shared`] });
  assert.equal(result.references.length, 1);
  assert.equal(result.references[0].url, url);
  assert.equal(result.references[0].discoveredBy, "your link");
  assert.equal(calls.filter((call) => call === url).length, 1);
  assert.ok(calls.some((call) => call?.includes("popular/easyrice")));
});

test("questions links Instagram comments and Reddit discussions and counts reported credits", async () => {
  const url = "https://www.instagram.com/p/r1/";
  mockContext({
    [url]: { ...reel("r1", "creator", 5000, "Easy rice bowls"), url, comments: [{ text: "Can I freeze this?" }] },
    "reddit.com/search": { posts: [{ title: "How do I reheat rice?", url: "https://www.reddit.com/r/MealPrepSunday/comments/abc", subreddit: "MealPrepSunday" }] },
  });
  const result = await questions("rice bowls", { key: "test", links: [url] });
  assert.deepEqual(result.audience.map((q) => [q.kind, q.url]), [
    ["Instagram comment", url],
    ["Reddit", "https://www.reddit.com/r/MealPrepSunday/comments/abc"],
  ]);
  assert.equal(result.cost.contextCredits, 2);
  await assert.rejects(questions("", { key: "test", links: ["https://example.com/instagram.com/p/r1/"] }), /Use full public/);
});

test("a brief can proceed without Context.dev or any network calls", async () => {
  const calls = mockContext({});
  assert.deepEqual(await collectIdeaEvidence("meal prep", undefined, "@cook"), { topic: "meal prep", research: null });
  assert.deepEqual(await collectIdeaEvidence("meal prep", "  "), { topic: "meal prep", research: null });
  assert.deepEqual(calls, []);
});

test("a configured key adds linked examples and credits to the same brief", async () => {
  const sample = video("42", "cook", 4500, "Rice bowls for weeknights");
  const reference = { ...reel("shared", "prep", 600, "Budget-friendly meal prep"), comments: [{ text: "How many servings is this?" }] };
  const creatorPosts = Array.from({ length: 6 }, (_, i) => video(String(i + 51), "nate", i === 0 ? 5000 : 1000, "A simple weeknight meal"));
  const discussion = "https://www.reddit.com/r/MealPrepSunday/comments/abc";
  const calls = mockContext({
    "tiktok.com/tag/rice": { videos: [sample] },
    "instagram.com/popular/rice": { posts: [reel("r2", "prep", 600, "Rice bowl meal prep")] },
    [sample.url]: { comments: [{ text: "Can I freeze this?" }] },
    [creatorPosts[0].url]: { comments: [] },
    "tiktok.com/@nate": { videos: creatorPosts },
    [reference.url]: reference,
    "reddit.com/search": { posts: [{ title: "How do I reheat rice?", url: discussion, subreddit: "MealPrepSunday" }] },
  });
  const result = await collectIdeaEvidence("rice bowls", "fixture", `https://www.tiktok.com/@nate, ${reference.url}`);
  assert.equal(result.topic, "rice bowls");
  assert.deepEqual(result.research.posts.map((post) => post.platform), ["tiktok", "instagram"]);
  assert.equal(result.research.creators[0].posts[0].multipleOfUsual, 5);
  assert.equal(result.research.creators[0].posts[0].url, creatorPosts[0].url);
  assert.deepEqual(result.research.referencePosts.map((post) => post.url), [reference.url]);
  assert.deepEqual(result.research.comments, [
    { text: "Can I freeze this?", url: sample.url },
    { text: "How many servings is this?", url: reference.url },
  ]);
  assert.deepEqual(result.research.discussions, [{ text: "How do I reheat rice?", url: discussion }]);
  assert.equal(result.research.credits, calls.length);
  assert.equal(calls.filter((url) => url === sample.url).length, 1);
});

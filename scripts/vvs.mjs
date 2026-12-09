#!/usr/bin/env node
// Viral Video Skills CLI. Node 18+, no dependencies. BYOK: CONTEXT_DEV_API_KEY (https://www.context.dev).
// Collects public TikTok / Instagram / Reddit evidence and computes the numbers; your agent does the thinking.
//
//   vvs discover --tags aiagents,productivity --keyword "ai automation" --search "ai agent tutorial" [--platform both] > candidates.json
//   vvs analyse --from candidates.json --keep C1,C4,C9 [--reddit "how do I start automating with ai"] [--links URL,URL] > evidence.json
//   vvs video <post-url> --out ref.mp4        (download the clip so a video-capable model can watch it)
//   vvs post <post-url>                       (one TikTok/Instagram post with counters and top comments)
import { writeFileSync, readFileSync } from "node:fs";
import { capPerCreator, creatorMultiple, dedupe, engagement } from "./analytics.mjs";

const KEY = process.env.CONTEXT_DEV_API_KEY;
const BASE = process.env.CONTEXT_DEV_BASE ?? "https://api.context.dev/v1";
const ledger = [];
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && /^\d+$/.test(v) ? Number(v) : null);
const str = (v) => (typeof v === "string" ? v : "");
const die = (m) => { console.error(m); process.exit(1); };

async function post(path, body, what) {
  const t = Date.now();
  try {
    const r = await fetch(BASE + path, { method: "POST", headers: { authorization: `Bearer ${KEY}`, "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(90_000) });
    const j = await r.json().catch(() => ({}));
    const ok = r.ok && (path !== "/web/scrape" || (body.formats?.parse ? j.parsed?.success === true : j.bytes?.success === true));
    ledger.push({ what, ok, credits: num(j.key_metadata?.credits_consumed) ?? 0, cache: j.cache_metadata?.status ?? null, ms: Date.now() - t, ...(ok ? {} : { error: j.parsed?.error_code ?? j.error_code ?? `HTTP ${r.status}` }) });
    return ok ? j : null;
  } catch (e) {
    ledger.push({ what, ok: false, credits: 0, cache: null, ms: Date.now() - t, error: e.name });
    return null;
  }
}
const parse = async (url, parser, what, extra = {}, maxAgeMs = 0) => {
  const j = await post("/web/scrape", { url, formats: { parse: true }, parseParams: { type: "prebuilt", parser, ...extra }, maxAgeMs }, what);
  return j ? { data: j.parsed.data ?? {}, cache: j.cache_metadata?.status ?? null, age: num(j.cache_metadata?.age_ms) } : null;
};
function ref(platform, o, by, cache, age) {
  const a = o.author ?? o.owner ?? {};
  return {
    id: str(o.id) || str(o.shortcode), platform, url: str(o.url), creator: str(a.username), caption: str(o.caption).slice(0, 800), postedAt: str(o.posted_at) || null,
    seconds: num(o.video_duration_seconds) == null ? null : Math.round(num(o.video_duration_seconds)), thumb: str(o.thumbnail_url) || null, videoUrl: str(o.video_url) || null, discoveredBy: by,
    snap: { capturedAt: new Date().toISOString(), cache, cacheAgeMs: age, views: num(o.view_count), likes: num(o.like_count), comments: num(o.comment_count), shares: num(o.share_count), saves: num(o.save_count) },
    topComments: (Array.isArray(o.comments) ? o.comments : []).sort((x, y) => (num(y.like_count) ?? 0) - (num(x.like_count) ?? 0)).map((c) => str(c.text).replace(/\s+/g, " ").slice(0, 200)).filter(Boolean).slice(0, 14),
  };
}
const C = {
  tiktokTag: async (t) => { const r = await parse(`https://www.tiktok.com/tag/${encodeURIComponent(t.replace(/^#/, ""))}`, "tiktok-feed", `tiktok #${t}`); return r ? (r.data.videos ?? []).map((v) => ref("tiktok", v, `tiktok #${t}`, r.cache, r.age)) : []; },
  tiktokProfile: async (h) => { const r = await parse(`https://www.tiktok.com/@${h}`, "tiktok-feed", `tiktok @${h} feed`); return r ? (r.data.videos ?? []).map((v) => ref("tiktok", v, `@${h} feed`, r.cache, r.age)) : []; },
  tiktokVideo: async (u, by = "link") => { const r = await parse(u, "tiktok-video", "tiktok video"); return r?.data?.url ? ref("tiktok", r.data, by, r.cache, r.age) : null; },
  tiktokComments: async (u) => { const r = await parse(u, "tiktok-comments", "tiktok comments"); return r ? (r.data.comments ?? []).map((c) => ({ text: str(c.text).replace(/\s+/g, " ").slice(0, 240), likes: num(c.like_count) })).filter((c) => c.text) : []; },
  igKeyword: async (k) => { const s = k.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, ""); const r = await parse(`https://www.instagram.com/popular/${encodeURIComponent(s)}/`, "instagram-feed", `instagram "${k}"`); return r ? (r.data.posts ?? []).map((p) => ref("instagram", p, `instagram "${k}"`, r.cache, r.age)) : []; },
  igPost: async (u, by = "link") => { const r = await parse(u, "instagram-post", "instagram post"); return r?.data?.url ? ref("instagram", r.data, by, r.cache, r.age) : null; },
  igProfile: async (h) => { const r = await parse(`https://www.instagram.com/${h}/`, "instagram-profile", `instagram @${h}`); return r ? (r.data.latest_posts ?? []).map((p) => str(p.url)).filter(Boolean) : []; },
  reddit: async (q, limit = 12) => { const r = await parse(`https://www.reddit.com/search?q=${encodeURIComponent(q)}&sort=relevance&t=year`, "reddit-search", "reddit search", { limit }, 86_400_000); return r ? (r.data.posts ?? []).map((p) => ({ title: str(p.title), body: str(p.body).slice(0, 400), url: str(p.url), subreddit: str(p.subreddit), score: num(p.score) })) : []; },
  search: async (q, domains) => { const j = await post("/web/search", { query: q, numResults: 10, ...(domains ? { includeDomains: domains } : {}) }, `search "${q}"`); return j ? (j.results ?? []).map((r) => str(r.url)) : []; },
  bytes: async (u) => { const j = await post("/web/scrape", { url: u, formats: { bytes: true }, maxAgeMs: 0 }, "media file"); return j?.bytes?.data?.base64 ? { buf: Buffer.from(j.bytes.data.base64, "base64"), type: j.bytes.data.contentType } : null; },
};
const isPost = (u) => /tiktok\.com\/@[^/]+\/(video|photo)\/|instagram\.com\/(reel|p)\//i.test(u);
const read = (u, by) => (/tiktok\.com/i.test(u) ? C.tiktokVideo(u, by) : C.igPost(u, by));
const strip = ({ videoUrl, ...r }) => r;

function args(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) argv[i].startsWith("--") ? (o[argv[i].slice(2)] = argv[i + 1]?.startsWith("--") || argv[i + 1] == null ? true : argv[++i]) : o._.push(argv[i]);
  return o;
}
const list = (v) => (typeof v === "string" ? v.split(",").map((x) => x.trim()).filter(Boolean) : []);
const out = (o, file) => (file ? writeFileSync(file, JSON.stringify(o, null, 1)) : process.stdout.write(JSON.stringify(o, null, 1) + "\n"));
const cost = () => ({ contextCredits: ledger.reduce((a, c) => a + c.credits, 0), calls: ledger.length, failed: ledger.filter((c) => !c.ok).map((c) => `${c.what}: ${c.error}`) });

const [cmd, ...rest] = process.argv.slice(2);
const a = args(rest);
if (!cmd || cmd === "help") { console.log(readFileSync(new URL(import.meta.url)).toString().split("\n").slice(1, 8).join("\n").replace(/^\/\/ ?/gm, "")); process.exit(0); }
if (!KEY) die("Set CONTEXT_DEV_API_KEY (get one free at https://www.context.dev).");

if (cmd === "discover") {
  const p = a.platform ?? "both";
  const [tt, ig, web] = await Promise.all([
    p === "instagram" ? [] : Promise.all(list(a.tags).slice(0, 3).map(C.tiktokTag)),
    p === "tiktok" ? [] : Promise.all(list(a.keyword).slice(0, 2).map(C.igKeyword)),
    a.search ? C.search(a.search, p === "tiktok" ? ["tiktok.com"] : p === "instagram" ? ["instagram.com"] : ["tiktok.com", "instagram.com"]) : [],
  ]);
  const webRefs = (await Promise.all(web.filter(isPost).slice(0, 3).map((u) => read(u, "web search")))).filter(Boolean);
  const all = dedupe([...tt.flat(), ...ig.flat(), ...webRefs]);
  const t = all.filter((x) => x.platform === "tiktok"), g = all.filter((x) => x.platform === "instagram");
  const mixed = Array.from({ length: Math.max(t.length, g.length) }, (_, i) => [t[i], g[i]]).flat().filter(Boolean);
  out({ candidates: mixed.map((r, i) => ({ key: `C${i + 1}`, ...r })), cost: cost(), note: "Pick the relevant ones by caption, then run: vvs analyse --from this-file --keep C1,C5,..." }, a.out);
} else if (cmd === "analyse" || cmd === "analyze") {
  const src = a.from ? JSON.parse(readFileSync(a.from, "utf8")).candidates : [];
  const keep = new Set(list(a.keep));
  const supplied = (await Promise.all(list(a.links).filter(isPost).slice(0, 4).map((u) => read(u, "your link")))).filter(Boolean);
  let refs = capPerCreator(src.filter((c) => keep.has(c.key)), 2).slice(0, Number(a.max ?? 8));
  // Instagram feed posts lack likes/comments/top comments: read each one.
  const merge = (base, fresh) => (fresh ? { ...fresh, key: base.key, discoveredBy: base.discoveredBy, snap: Object.fromEntries(Object.entries(fresh.snap).map(([k, v]) => [k, v ?? base.snap[k] ?? null])) } : base);
  refs = await Promise.all(refs.map(async (r) => (r.platform === "instagram" && r.snap.likes == null ? merge(r, await C.igPost(r.url, r.discoveredBy)) : r)));
  refs = [...supplied.map((r, i) => ({ ...r, key: `U${i + 1}` })), ...refs];
  const tCreators = [...new Set(refs.filter((r) => r.platform === "tiktok").map((r) => r.creator))].slice(0, Number(a.baselines ?? 4));
  const iCreators = [...new Set(refs.filter((r) => r.platform === "instagram").map((r) => r.creator))].slice(0, Number(a["ig-baselines"] ?? 2));
  const feeds = new Map(await Promise.all(tCreators.map(async (c) => [c, await C.tiktokProfile(c)])));
  const igFeeds = new Map(await Promise.all(iCreators.map(async (c) => [c, (await Promise.all((await C.igProfile(c)).slice(0, 10).map((u) => C.igPost(u, `@${c} profile`)))).filter(Boolean)])));
  const references = refs.map((r) => {
    const f = feeds.get(r.creator), g = igFeeds.get(r.creator);
    const baseline = f
      ? creatorMultiple({ id: r.id, value: r.snap.views }, f.map((v) => ({ id: v.id, value: v.snap.views })), { window: `their latest ${f.length} TikTok videos` })
      : g
        ? creatorMultiple({ id: r.id, value: r.snap.likes }, g.map((v) => ({ id: v.id, value: v.snap.likes })), { window: `likes on their latest ${g.length} Instagram posts (views hidden)`, metric: "likes" })
        : { metric: r.platform === "instagram" ? "likes" : "views", multiple: null, status: "insufficient_baseline", comparators: 0, median: null, window: "creator feed not read (budget)" };
    return { ...strip(r), hasVideo: !!r.videoUrl, baseline, rates: engagement(r.snap) };
  });
  const tFor = references.filter((r) => r.platform === "tiktok").sort((x, y) => (y.snap.comments ?? 0) - (x.snap.comments ?? 0)).slice(0, 2);
  const [tc, rd] = await Promise.all([Promise.all(tFor.map((r) => C.tiktokComments(r.url))), a.reddit ? C.reddit(a.reddit) : []]);
  const sample = [
    ...tc.flatMap((cs, i) => cs.map((c) => ({ kind: "TikTok comment", on: tFor[i].key, text: c.text }))),
    ...references.filter((r) => r.platform === "instagram").flatMap((r) => r.topComments.map((t) => ({ kind: "Instagram comment", on: r.key, text: t }))),
    ...rd.map((p) => ({ kind: "Reddit post", on: `r/${p.subreddit}`, text: `${p.title}${p.body ? ` — ${p.body.slice(0, 200)}` : ""}`, url: p.url })),
  ].map((x, i) => ({ id: `Q${i + 1}`, ...x }));
  out({
    capturedAt: new Date().toISOString(),
    references,
    audienceSample: sample,
    inspected: { tiktokComments: tFor.map((r, i) => `${tc[i].length} of ${r.snap.comments ?? "?"} on ${r.key}`), instagramComments: references.filter((r) => r.platform === "instagram").reduce((n, r) => n + r.topComments.length, 0), redditPosts: rd.length },
    limits: ["Views are public counters, not reach.", "Nothing here measures watch time, retention or follower conversion.", "Instagram exposes no shares/saves and hides views on most older reels.", "TikTok comments are the first 20 only."],
    cost: cost(),
  }, a.out);
} else if (cmd === "post") {
  const r = await read(a._[0] ?? die("vvs post <url>"), "link");
  out({ post: r && strip(r), cost: cost() }, a.out);
} else if (cmd === "video") {
  const u = a._[0] ?? die("vvs video <post-url> --out file.mp4");
  const r = await read(u, "link");
  if (!r?.videoUrl) die("No downloadable video on that post.");
  const f = /tiktok\.com/i.test(u) ? await C.bytes(r.videoUrl) : { buf: Buffer.from(await (await fetch(r.videoUrl)).arrayBuffer()), type: "video/mp4" };
  if (!f?.buf?.length) die("Download failed.");
  writeFileSync(a.out ?? "video.mp4", f.buf);
  console.error(`Saved ${a.out ?? "video.mp4"} (${Math.round(f.buf.length / 1024)} KB). ${JSON.stringify(cost())}`);
} else if (cmd === "reddit") {
  out({ posts: await C.reddit(a._.join(" ") || die("vvs reddit <question>")), cost: cost() }, a.out);
} else die(`Unknown command "${cmd}". Try: vvs help`);

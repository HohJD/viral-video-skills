#!/usr/bin/env node
// Viral Video Skills. Node 18+, no dependencies. Needs CONTEXT_DEV_API_KEY (free at https://www.context.dev).
//
//   node scripts/vvs.mjs research "45s video showing beginners an AI agent sorting their inbox" [--tags aiagents,automation] [--platform both|tiktok|instagram]
//   node scripts/vvs.mjs video <tiktok-or-instagram-url> [--out ref.mp4]
//
// research: finds relevant TikTok + Instagram videos, compares each with its creator's usual, reads comments and
// Reddit questions, and prints a brief for your agent (full data in research.json).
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
if (!cmd || cmd === "help") { console.log(readFileSync(new URL(import.meta.url)).toString().split("\n").slice(1, 6).join("\n").replace(/^\/\/ ?/gm, "")); process.exit(0); }
if (!KEY) die("Set CONTEXT_DEV_API_KEY (get one free at https://www.context.dev).");

const STOP = new Set("second seconds minute minutes min sec showing explain a an and are as at be but by for from how i in into is it its make my of on or our so that the their this to up video videos want with you your can will about using use show who what when people".split(" "));
const words = (t) => [...new Set(t.toLowerCase().replace(/https?:\/\/\S+/g, " ").split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !STOP.has(w) && !/^\d+s?$/.test(w)))];
const stem = (w) => w.replace(/(ies|es|s|ing|ed)$/, "");

if (cmd === "research") {
  const idea = a._.join(" ").trim() || die('vvs research "your idea"');
  const p = a.platform ?? "both";
  const kw = words(idea);
  // Default hashtags: the idea's two strongest keywords, joined and alone (pass --tags for better ones).
  const tags = list(a.tags).length ? list(a.tags) : [...new Set([kw.slice(0, 2).join(""), kw[0]].filter(Boolean))].slice(0, 2);
  const keyword = typeof a.keyword === "string" ? a.keyword : tags[0]; // Instagram treats a hashtag and a keyword the same
  const [tt, ig, web] = await Promise.all([
    p === "instagram" ? [] : Promise.all(tags.map(C.tiktokTag)),
    p === "tiktok" ? [] : C.igKeyword(keyword),
    C.search(`${kw.slice(0, 5).join(" ")} video`, p === "tiktok" ? ["tiktok.com"] : p === "instagram" ? ["instagram.com"] : ["tiktok.com", "instagram.com"]),
  ]);
  const links = [...idea.matchAll(/https?:\/\/\S+/g)].map((m) => m[0]).filter(isPost).slice(0, 3);
  const extra = (await Promise.all([...links.map((u) => read(u, "your link")), ...web.filter(isPost).filter((u) => !links.includes(u)).slice(0, 3).map((u) => read(u, "web search"))])).filter(Boolean);
  const all = dedupe([...tt.flat(), ...ig, ...extra]);
  // Relevance before popularity: caption must share the idea's keywords (your links always count).
  const stems = kw.map(stem);
  const score = (r) => (r.discoveredBy === "your link" ? 99 : stems.filter((w) => r.caption.toLowerCase().includes(w)).length);
  const rel = capPerCreator(all.filter((r) => score(r) > 0).sort((x, y) => score(y) - score(x) || (y.snap.views ?? y.snap.likes ?? 0) - (x.snap.views ?? x.snap.likes ?? 0)), 2);
  const half = p === "both" ? 4 : 8;
  const pick = p === "both" ? [...rel.filter((r) => r.platform === "tiktok").slice(0, half), ...rel.filter((r) => r.platform === "instagram").slice(0, half)] : rel.slice(0, 8);
  let refs = [...pick, ...rel.filter((r) => !pick.includes(r))].slice(0, 8).map((r, i) => ({ ...r, key: `R${i + 1}` }));
  const merge = (base, fresh) => (fresh ? { ...fresh, key: base.key, discoveredBy: base.discoveredBy, snap: Object.fromEntries(Object.entries(fresh.snap).map(([k, v]) => [k, v ?? base.snap[k] ?? null])) } : base);
  refs = await Promise.all(refs.map(async (r) => (r.platform === "instagram" && r.snap.likes == null ? merge(r, await C.igPost(r.url, r.discoveredBy)) : r)));
  const tC = [...new Set(refs.filter((r) => r.platform === "tiktok").map((r) => r.creator))].slice(0, 4);
  const iC = [...new Set(refs.filter((r) => r.platform === "instagram").map((r) => r.creator))].slice(0, 2);
  const [feeds, igFeeds] = await Promise.all([
    Promise.all(tC.map(async (c) => [c, await C.tiktokProfile(c)])).then((x) => new Map(x)),
    Promise.all(iC.map(async (c) => [c, (await Promise.all((await C.igProfile(c)).slice(0, 10).map((u) => C.igPost(u, "profile")))).filter(Boolean)])).then((x) => new Map(x)),
  ]);
  const references = refs.map((r) => {
    const f = feeds.get(r.creator), g = igFeeds.get(r.creator);
    const baseline = f
      ? creatorMultiple({ id: r.id, value: r.snap.views }, f.map((v) => ({ id: v.id, value: v.snap.views })), { window: `latest ${f.length} TikTok videos` })
      : g
        ? creatorMultiple({ id: r.id, value: r.snap.likes }, g.map((v) => ({ id: v.id, value: v.snap.likes })), { window: `likes on latest ${g.length} Instagram posts`, metric: "likes" })
        : { metric: r.platform === "instagram" ? "likes" : "views", multiple: null, status: "insufficient_baseline", comparators: 0, median: null, window: "not read" };
    return { ...strip(r), hasVideo: !!r.videoUrl, relevance: score(r), baseline, rates: engagement(r.snap) };
  });
  const tFor = references.filter((r) => r.platform === "tiktok").sort((x, y) => (y.snap.comments ?? 0) - (x.snap.comments ?? 0)).slice(0, 2);
  const [tc, rd] = await Promise.all([Promise.all(tFor.map((r) => C.tiktokComments(r.url))), C.reddit(`how to ${kw.slice(0, 5).join(" ")}`)]);
  const audience = [
    ...tc.flatMap((cs, i) => cs.map((c) => ({ kind: "TikTok comment", on: tFor[i].key, text: c.text }))),
    ...references.filter((r) => r.platform === "instagram").flatMap((r) => r.topComments.map((t) => ({ kind: "Instagram comment", on: r.key, text: t }))),
    ...rd.map((x) => ({ kind: "Reddit", on: `r/${x.subreddit}`, text: x.title, url: x.url })),
  ].map((x, i) => ({ id: `Q${i + 1}`, ...x }));
  const inspected = { tiktokComments: tFor.map((r, i) => `${tc[i].length} of ${r.snap.comments ?? "?"} on ${r.key}`), instagramComments: references.filter((r) => r.platform === "instagram").reduce((n, r) => n + r.topComments.length, 0), redditPosts: rd.length };
  const result = { idea, searched: { tiktokTags: p === "instagram" ? [] : tags, instagramKeyword: p === "tiktok" ? null : keyword }, found: all.length, relevant: rel.length, references, audience, inspected, capturedAt: new Date().toISOString(), cost: cost() };
  writeFileSync(a.out ?? "research.json", JSON.stringify(result, null, 1));
  // Brief for the agent: compact, every number from the data above.
  const n = (x) => (x == null ? "–" : Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(x));
  const lines = [
    `# Research: ${idea}`,
    `Searched TikTok #${result.searched.tiktokTags.join(", #") || "–"} · Instagram "${keyword}" · web. Found ${all.length}, relevant ${rel.length}, using ${references.length}. Credits: ${result.cost.contextCredits}.`,
    "",
    "| Ref | Creator | Views | Likes | Comments | Saves | vs their usual | Video |",
    "|---|---|---|---|---|---|---|---|",
    ...references.map((r) => `| ${r.key} | ${r.platform} @${r.creator} | ${n(r.snap.views)} | ${n(r.snap.likes)} | ${n(r.snap.comments)} | ${n(r.snap.saves)} | ${r.baseline.status === "ok" ? `${r.baseline.multiple}× ${r.baseline.metric} (n=${r.baseline.comparators})` : "no baseline"} | ${r.hasVideo ? "yes" : "no"} |`),
    "",
    ...references.map((r) => `${r.key}: ${r.url}\n   ${r.caption.replace(/\s+/g, " ").slice(0, 160)}`),
    "",
    `## Audience sample (${inspected.tiktokComments.join(", ") || "no TikTok comments"}; ${inspected.instagramComments} Instagram comments; ${inspected.redditPosts} Reddit posts)`,
    ...audience.slice(0, 40).map((q) => `${q.id} [${q.kind} ${q.on}] ${q.text.slice(0, 160)}`),
    "",
    `Full data: ${a.out ?? "research.json"}. Watch a video with: node scripts/vvs.mjs video <url>`,
  ];
  console.log(lines.join("\n"));
} else if (cmd === "video") {
  const u = a._[0] ?? die("vvs video <post-url> --out file.mp4");
  const r = await read(u, "link");
  if (!r?.videoUrl) die("No downloadable video on that post.");
  const f = /tiktok\.com/i.test(u) ? await C.bytes(r.videoUrl) : { buf: Buffer.from(await (await fetch(r.videoUrl)).arrayBuffer()), type: "video/mp4" };
  if (!f?.buf?.length) die("Download failed.");
  writeFileSync(a.out ?? "video.mp4", f.buf);
  console.error(`Saved ${a.out ?? "video.mp4"} (${Math.round(f.buf.length / 1024)} KB). ${JSON.stringify(cost())}`);
} else die(`Unknown command "${cmd}". Try: vvs help`);

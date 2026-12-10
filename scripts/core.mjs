// Viral Video Skills core: one research run, reusable from the CLI or a server function. No dependencies.
import { capPerCreator, creatorMultiple, dedupe, engagement } from "./analytics.mjs";

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && /^\d+$/.test(v) ? Number(v) : null);
const str = (v) => (typeof v === "string" ? v : "");
const die = (m) => { console.error(m); process.exit(1); };

function client(KEY, BASE = "https://api.context.dev/v1") {
const ledger = [];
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
return { C, post, ledger };
}
const isPost = (u) => /tiktok\.com\/@[^/]+\/(video|photo)\/|instagram\.com\/(reel|p)\//i.test(u);
const readWith = (C) => (u, by) => (/tiktok\.com/i.test(u) ? C.tiktokVideo(u, by) : C.igPost(u, by));
const strip = ({ videoUrl, ...r }) => r;


const list = (v) => (typeof v === "string" ? v.split(",").map((x) => x.trim()).filter(Boolean) : Array.isArray(v) ? v : []);
const STOP = new Set("second seconds minute minutes min sec showing explain a an and are as at be but by for from how i in into is it its make my of on or our so that the their this to up video videos want with you your can will about using use show who what when people".split(" "));
const words = (t) => [...new Set(String(typeof t === "string" ? t : t?.name ?? "").toLowerCase().replace(/https?:\/\/\S+/g, " ").split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !STOP.has(w) && !/^\d+s?$/.test(w)))];
const stem = (w) => w.replace(/(ies|es|s|ing|ed)$/, "");


/** Research one idea. opts: { key, tags?: string[], keyword?, platform?: "both"|"tiktok"|"instagram" } */
export async function research(idea, opts) {
  if (!opts?.key) throw new Error("CONTEXT_DEV_API_KEY is missing.");
  const { C, ledger } = client(opts.key);
  const read = readWith(C);
  const cost = () => ({ contextCredits: ledger.reduce((a, c) => a + c.credits, 0), calls: ledger.length, failed: ledger.filter((c) => !c.ok).map((c) => `${c.what}: ${c.error}`) });

  const p = opts.platform ?? "both";
  const kw = words(idea);
  // Default hashtags: the idea's two strongest keywords, joined and alone (pass --tags for better ones).
  const tags = (opts.tags ?? []).length ? (opts.tags ?? []) : [...new Set([kw.slice(0, 2).join(""), kw[0]].filter(Boolean))].slice(0, 2);
  const keyword = typeof opts.keyword === "string" ? opts.keyword : tags[0]; // Instagram treats a hashtag and a keyword the same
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
  // Relevance is a bar to clear (2 shared keywords when anything reaches 2), then the stronger posts lead.
  const top = Math.max(0, ...all.map((r) => (r.discoveredBy === "your link" ? 0 : score(r))));
  const bar = Math.min(2, Math.max(1, top));
  const pop = (r) => r.snap.views ?? (r.snap.likes != null ? r.snap.likes * 20 : 0);
  const rel = capPerCreator(all.filter((r) => score(r) >= bar).sort((x, y) => (y.discoveredBy === "your link") - (x.discoveredBy === "your link") || pop(y) - pop(x)), 2);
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
  ];
  return { result, brief: lines.join("\n") };
}

/** Download a post's video (TikTok via context.dev, whose play links only work from its side). */
export async function videoFile(url, key) {
  const { C } = client(key);
  const r = await readWith(C)(url, "link");
  if (!r?.videoUrl) return null;
  return /tiktok\.com/i.test(url) ? C.bytes(r.videoUrl) : { buf: Buffer.from(await (await fetch(r.videoUrl)).arrayBuffer()), type: "video/mp4" };
}
export { isPost };

/**
 * Your own public pulse: latest posts on a TikTok or Instagram profile, each compared with your median
 * (that post excluded), plus best posts and posting rhythm. TikTok = views; Instagram = likes (views hidden).
 */
export async function pulse(profileUrl, opts) {
  if (!opts?.key) throw new Error("CONTEXT_DEV_API_KEY is missing.");
  const { C, ledger } = client(opts.key);
  const tt = profileUrl.match(/tiktok\.com\/@([\w.]{1,30})/i), ig = profileUrl.match(/instagram\.com\/([\w.]{1,30})\/?$/i) ?? profileUrl.match(/instagram\.com\/([\w.]{1,30})(?:[/?]|$)/i);
  let posts = [], metric = "views", platform;
  if (tt) { platform = "tiktok"; posts = await C.tiktokProfile(tt[1]); }
  else if (ig && !["p", "reel", "reels", "explore"].includes(ig[1].toLowerCase())) {
    platform = "instagram"; metric = "likes";
    posts = (await Promise.all((await C.igProfile(ig[1])).slice(0, opts.igPosts ?? 8).map((u) => C.igPost(u, "your profile")))).filter(Boolean);
  } else throw Object.assign(new Error("Use a TikTok (tiktok.com/@name) or Instagram (instagram.com/name) profile link."), { status: 400 });
  const val = (p) => (metric === "views" ? p.snap.views : p.snap.likes);
  const rows = posts.map((p) => {
    const { videoUrl, topComments, ...rest } = p;
    return { ...rest, vsUsual: creatorMultiple({ id: p.id, value: val(p) }, posts.map((o) => ({ id: o.id, value: val(o) })), { window: `your latest ${posts.length} posts`, metric }), rates: engagement(p.snap) };
  });
  const dates = rows.map((r) => Date.parse(r.postedAt)).filter(Number.isFinite).sort((a, b) => b - a);
  const spanDays = dates.length > 1 ? (dates[0] - dates[dates.length - 1]) / 864e5 : null;
  const values = rows.map(val).filter((v) => v != null);
  return {
    platform, metric, capturedAt: new Date().toISOString(),
    posts: rows,
    median: values.length ? values.sort((a, b) => a - b)[values.length >> 1] : null,
    best: [...rows].filter((r) => r.vsUsual.status === "ok").sort((a, b) => b.vsUsual.multiple - a.vsUsual.multiple).slice(0, 3).map((r) => r.key ?? r.id),
    perWeek: spanDays && spanDays > 0 ? Math.round(((dates.length - 1) / spanDays) * 7 * 10) / 10 : null,
    lastPostDaysAgo: dates.length ? Math.round((Date.now() - dates[0]) / 864e5) : null,
    cost: { contextCredits: ledger.reduce((a, c) => a + c.credits, 0), failed: ledger.filter((c) => !c.ok).map((c) => `${c.what}: ${c.error}`) },
  };
}

/**
 * Viral content aligned to a creator's direction. For each pillar: TikTok hashtag + Instagram keyword feeds,
 * on-topic only (caption shares the pillar's keywords), one post per creator, strongest first.
 * opts: { key, platform?, perPillar? }. ~2-3 credits per pillar.
 */
export async function viralFeed(pillars, opts) {
  if (!opts?.key) throw new Error("CONTEXT_DEV_API_KEY is missing.");
  const { C, ledger } = client(opts.key);
  const p = opts.platform ?? "both";
  const out = await Promise.all(pillars.slice(0, 3).map(async (pillar) => {
    const kw = words(pillar);
    const tags = (pillar.tags?.length ? pillar.tags : [kw.slice(0, 2).join(""), kw[0]]).filter(Boolean).slice(0, 2);
    const name = typeof pillar === "string" ? pillar : pillar.name;
    const [tt, igs] = await Promise.all([p === "instagram" ? [] : Promise.all(tags.map(C.tiktokTag)), p === "tiktok" ? [] : Promise.all((tags.length ? tags : [kw.join(" ")]).map(C.igKeyword))]);
    // Both tags (some Instagram keywords have no public page); if neither has one, fall back to the pillar's words.
    const ig = igs.flat().length || p === "tiktok" ? igs.flat() : (await Promise.all([kw.slice(0, 2).join(" "), kw[0]].filter(Boolean).map(C.igKeyword))).flat();
    const stems = [...kw, ...tags.map((t) => t.toLowerCase())].map(stem).filter((w) => w.length > 2);
    const onTopic = dedupe([...tt.flat(), ...ig]).filter((r) => stems.some((w) => r.caption.toLowerCase().includes(w)));
    const strength = (r) => r.snap.views ?? (r.snap.likes != null ? r.snap.likes * 20 : 0);
    const ranked = capPerCreator(onTopic.sort((a, b) => strength(b) - strength(a)), 1);
    // TikTok view counts run larger, so pick each platform's best first (half each), then fill by strength.
    const per = opts.perPillar ?? 6, half = p === "both" ? Math.floor(per / 2) : per;
    const first = p === "both" ? [...ranked.filter((r) => r.platform === "tiktok").slice(0, half), ...ranked.filter((r) => r.platform === "instagram").slice(0, half)] : [];
    const picked = [...first, ...ranked.filter((r) => !first.includes(r))].slice(0, per).sort((a, b) => strength(b) - strength(a));
    return { pillar: name, searched: tags, found: onTopic.length, posts: picked.map(({ videoUrl, topComments, ...r }) => ({ ...r, rates: engagement(r.snap) })) };
  }));
  return { pillars: out, capturedAt: new Date().toISOString(), cost: { contextCredits: ledger.reduce((a, c) => a + c.credits, 0), failed: ledger.filter((c) => !c.ok).map((c) => `${c.what}: ${c.error}`) } };
}

/**
 * Inspiration: creators you look up to (links or @handles) and reference videos (post links).
 * Creators: their latest posts, each vs their own median, standouts first. Videos: read with counters.
 * A bare @handle is tried on TikTok, then Instagram. Bounded: 3 creators, 4 videos.
 */
export async function inspiration(text, opts) {
  if (!opts?.key) throw new Error("CONTEXT_DEV_API_KEY is missing.");
  const { C, ledger } = client(opts.key);
  const read = readWith(C);
  const urls = [...String(text).matchAll(/https?:\/\/\S+/g)].map((m) => m[0].replace(/[),.]+$/, ""));
  const videos = urls.filter(isPost).slice(0, 4);
  const handles = [
    ...urls.filter((u) => !isPost(u)).map((u) => (u.match(/tiktok\.com\/@([\w.]{1,30})/i) ? { platform: "tiktok", handle: RegExp.$1 } : u.match(/instagram\.com\/([\w.]{1,30})/i) && !/^(p|reel|reels|explore|stories)$/i.test(RegExp.$1) ? { platform: "instagram", handle: RegExp.$1 } : null)),
    ...[...String(text).replace(/https?:\/\/\S+/g, " ").matchAll(/@([\w.]{2,30})/g)].map((m) => ({ platform: null, handle: m[1] })),
  ].filter(Boolean).filter((h, i, a) => a.findIndex((x) => x.handle.toLowerCase() === h.handle.toLowerCase()) === i).slice(0, 3);
  const igFeed = async (h) => (await Promise.all((await C.igProfile(h)).slice(0, 8).map((u) => C.igPost(u, `@${h}`)))).filter(Boolean);
  // A bare @handle is read on both platforms (same name can be big on one, small on the other).
  const jobs = handles.flatMap((h) => (h.platform ? [h] : [{ ...h, platform: "tiktok" }, { ...h, platform: "instagram" }]));
  const creators = (await Promise.all(jobs.map(async ({ platform: plat, handle }) => {
    const posts = plat === "tiktok" ? await C.tiktokProfile(handle) : await igFeed(handle);
    const metric = plat === "tiktok" ? "views" : "likes";
    const val = (p) => (metric === "views" ? p.snap.views : p.snap.likes);
    const rows = posts.map(({ videoUrl, ...p }) => ({ ...p, vsUsual: creatorMultiple({ id: p.id, value: val(p) }, posts.map((o) => ({ id: o.id, value: val(o) })), { window: `their latest ${posts.length} posts`, metric }) }));
    const vals = rows.map(val).filter((v) => v != null).sort((a, b) => a - b);
    // Every recent post in date order, for a "vs their usual" chart.
    const series = [...rows].sort((a, b) => String(a.postedAt).localeCompare(String(b.postedAt))).map((r) => ({ id: r.id, value: val(r), multiple: r.vsUsual.multiple, postedAt: r.postedAt, url: r.url }));
    return { handle, platform: plat, metric, usual: vals.length ? vals[vals.length >> 1] : null, found: rows.length, series, top: rows.filter((r) => r.vsUsual.status === "ok").sort((a, b) => b.vsUsual.multiple - a.vsUsual.multiple).slice(0, 3) };
  }))).filter((c) => c.found > 0);
  const refs = (await Promise.all(videos.map((u) => read(u, "your reference")))).filter(Boolean).map(({ videoUrl, ...r }) => ({ ...r, rates: engagement(r.snap) }));
  return { creators, videos: refs, cost: { contextCredits: ledger.reduce((a, c) => a + c.credits, 0), failed: ledger.filter((c) => !c.ok).map((c) => `${c.what}: ${c.error}`) } };
}

/** First ~20 comments of TikTok posts (a sample, not all). 1 credit each. */
export async function tiktokComments(urls, key) {
  const { C } = client(key);
  const out = await Promise.all(urls.filter((u) => /tiktok\.com\/@[^/]+\/video\//i.test(u)).slice(0, 3).map(async (u) => ({ url: u, comments: await C.tiktokComments(u) })));
  return out.filter((x) => x.comments.length);
}

/** A short video as a data URI a multimodal model can watch (TikTok via context.dev, Instagram direct). Null if too big. */
export async function videoData(url, key, maxBytes = 15e6) {
  const f = await videoFile(url, key).catch(() => null);
  if (!f?.buf?.length || f.buf.length > maxBytes || !String(f.type).startsWith("video/")) return null;
  return `data:${f.type};base64,${f.buf.toString("base64")}`;
}

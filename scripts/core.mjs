// Content Ideas Skill core, usable from the CLI or a server function.
import { capPerCreator, creatorMultiple, dedupe, engagement, median } from "./analytics.mjs";
import { videoReference } from "./links.mjs";

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && /^\d+$/.test(v) ? Number(v) : null);
const str = (v) => (typeof v === "string" ? v : "");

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
const isPost = (u) => !!videoReference(u);
const readWith = (C) => (url, by) => {
  const ref = videoReference(url);
  return ref?.platform === "tiktok" ? C.tiktokVideo(ref.url, by) : ref ? C.igPost(ref.url, by) : null;
};
const strip = ({ videoUrl, ...r }) => r;


const list = (v) => (typeof v === "string" ? v.split(",").map((x) => x.trim()).filter(Boolean) : Array.isArray(v) ? v : []);
const STOP = new Set("second seconds minute minutes min sec showing explain a an and are as at be but by for from how i in into is it its make my of on or our so that the their this to up video videos want with you your can will about using use show who what when people".split(" "));
const words = (t) => [...new Set(String(typeof t === "string" ? t : t?.name ?? "").toLowerCase().replace(/https?:\/\/\S+/g, " ").split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !STOP.has(w) && !/^\d+s?$/.test(w)))];
const stem = (w) => w.replace(/(ies|es|s|ing|ed)$/, "");
const urlsIn = (text) => [...String(text).matchAll(/https?:\/\/\S+/g)].map(([url]) => url.replace(/[),.]+$/, ""));
const postLinks = (urls) => [...new Set(urls.map((url) => videoReference(url)?.url).filter(Boolean))];
const totalCost = (ledger) => ({
  contextCredits: ledger.reduce((a, c) => a + c.credits, 0),
  calls: ledger.length,
  failed: ledger.filter((c) => !c.ok).map((c) => `${c.what}: ${c.error}`),
});


/** Research an idea, draft script, or up to four links. */
export async function research(idea, opts) {
  if (!opts?.key) throw new Error("CONTEXT_DEV_API_KEY is missing.");
  const { C, ledger } = client(opts.key);
  const read = readWith(C);
  const p = opts.platform ?? "both";
  const explicit = list(opts.links);
  if (explicit.some((link) => !isPost(link))) throw new Error("Use full public TikTok or Instagram post links.");
  const links = postLinks([...explicit, ...urlsIn(idea)]).slice(0, 4);
  if (!idea.trim() && !links.length) throw new Error("Add an idea, draft script, or public post link.");
  const supplied = dedupe((await Promise.all(links.map((u) => read(u, "your link")))).filter(Boolean));
  const briefText = idea.replace(/https?:\/\/\S+/g, " ").trim();
  if (!briefText && !supplied.length) throw new Error("Couldn’t read the references. Check that they are public, or add your idea.");
  const kw = words(briefText || supplied.map((r) => r.caption).join(" "));
  // Default hashtags: the idea's two strongest keywords, joined and alone (pass --tags for better ones).
  const tags = [...new Set(list(opts.tags).length ? list(opts.tags) : [kw.slice(0, 2).join(""), kw[0]])].filter(Boolean).slice(0, 2);
  const keyword = typeof opts.keyword === "string" ? opts.keyword : tags[0]; // Instagram treats a hashtag and a keyword the same
  const [tt, ig, web] = await Promise.all([
    p === "instagram" ? [] : Promise.all(tags.map(C.tiktokTag)),
    p === "tiktok" || !keyword ? [] : C.igKeyword(keyword),
    kw.length ? C.search(`${kw.slice(0, 5).join(" ")} video`, p === "tiktok" ? ["tiktok.com"] : p === "instagram" ? ["instagram.com"] : ["tiktok.com", "instagram.com"]) : [],
  ]);
  const extra = (await Promise.all(postLinks(web).filter((u) => !links.includes(u)).slice(0, 3).map((u) => read(u, "web search")))).filter(Boolean);
  const candidates = dedupe([...tt.flat(), ...ig, ...extra]).filter((r) => !supplied.some((s) => s.platform === r.platform && ((s.id && s.id === r.id) || s.url === r.url)));
  const all = [...supplied, ...candidates];
  // Relevance before popularity: caption must share the idea's keywords (your links always count).
  const stems = kw.map(stem);
  const score = (r) => (supplied.some((s) => s.url === r.url) ? 99 : stems.filter((w) => r.caption.toLowerCase().includes(w)).length);
  // Relevance is a bar to clear (2 shared keywords when anything reaches 2), then the stronger posts lead.
  const top = Math.max(0, ...candidates.map(score));
  const bar = Math.min(2, Math.max(1, top));
  const pop = (r) => r.snap.views ?? (r.snap.likes != null ? r.snap.likes * 20 : 0);
  const rel = capPerCreator(candidates.filter((r) => score(r) >= bar).sort((x, y) => pop(y) - pop(x)), 2);
  const half = Math.floor((8 - supplied.length) / 2);
  const pick = p === "both" ? [...rel.filter((r) => r.platform === "tiktok").slice(0, half), ...rel.filter((r) => r.platform === "instagram").slice(0, half)] : [];
  let refs = [...supplied, ...pick, ...rel.filter((r) => !pick.includes(r))].slice(0, 8).map((r, i) => ({ ...r, key: `R${i + 1}` }));
  const merge = (base, fresh) => (fresh ? { ...fresh, key: base.key, discoveredBy: base.discoveredBy, snap: Object.fromEntries(Object.entries(fresh.snap).map(([k, v]) => [k, v ?? base.snap[k] ?? null])) } : base);
  const igReads = new Map(supplied.filter((r) => r.platform === "instagram").map((r) => [videoReference(r.url)?.url, r]));
  async function readInstagram(url, by) {
    const normalized = videoReference(url)?.url;
    if (!normalized) return null;
    if (!igReads.has(normalized)) igReads.set(normalized, C.igPost(normalized, by));
    return igReads.get(normalized);
  }
  refs = await Promise.all(refs.map(async (r) => r.platform === "instagram" && r.snap.likes == null ? merge(r, await readInstagram(r.url, r.discoveredBy)) : r));
  const tC = [...new Set(refs.filter((r) => r.platform === "tiktok" && r.creator).map((r) => r.creator))].slice(0, 4);
  const iC = [...new Set(refs.filter((r) => r.platform === "instagram" && r.creator).map((r) => r.creator))].slice(0, 2);
  const [feeds, igFeeds] = await Promise.all([
    Promise.all(tC.map(async (c) => [c, await C.tiktokProfile(c)])).then((x) => new Map(x)),
    Promise.all(iC.map(async (c) => {
      const urls = postLinks(await C.igProfile(c)).slice(0, 10);
      const posts = (await Promise.all(urls.map((u) => readInstagram(u, "profile")))).filter(Boolean);
      return [c, posts];
    })).then((x) => new Map(x)),
  ]);
  const references = refs.map((r) => {
    const f = r.platform === "tiktok" ? feeds.get(r.creator) : undefined;
    const g = r.platform === "instagram" ? igFeeds.get(r.creator) : undefined;
    const baseline = f
      ? creatorMultiple({ id: r.id, value: r.snap.views }, f.map((v) => ({ id: v.id, value: v.snap.views })), { window: `latest ${f.length} TikTok videos` })
      : g
        ? creatorMultiple({ id: r.id, value: r.snap.likes }, g.map((v) => ({ id: v.id, value: v.snap.likes })), { window: `likes on latest ${g.length} Instagram posts`, metric: "likes" })
        : { metric: r.platform === "instagram" ? "likes" : "views", multiple: null, status: "insufficient_baseline", comparators: 0, median: null, window: "not read" };
    return { ...strip(r), hasVideo: !!r.videoUrl, relevance: score(r), baseline, rates: engagement(r.snap) };
  });
  const { audience, inspected } = await audienceSample(C, references, kw.length ? `how to ${kw.slice(0, 5).join(" ")}` : "");
  const result = { idea, links, searched: { tiktokTags: p === "instagram" ? [] : tags, instagramKeyword: p === "tiktok" ? null : keyword }, found: all.length, relevant: rel.length + supplied.length, references, audience, inspected, capturedAt: new Date().toISOString(), cost: totalCost(ledger) };
  return { result, brief: researchBrief(result) };
}

async function audienceSample(C, references, topic) {
  const tFor = references.filter((r) => r.platform === "tiktok" && isPost(r.url))
    .sort((x, y) => Number(y.discoveredBy === "your link") - Number(x.discoveredBy === "your link") || (y.snap.comments ?? 0) - (x.snap.comments ?? 0)).slice(0, 2);
  const [tc, rd] = await Promise.all([Promise.all(tFor.map((r) => C.tiktokComments(r.url))), topic ? C.reddit(topic) : []]);
  const audience = [
    ...tc.flatMap((cs, i) => cs.slice(0, 20).map((c) => ({ kind: "TikTok comment", on: tFor[i].key, text: c.text, url: tFor[i].url }))),
    ...references.filter((r) => r.platform === "instagram").flatMap((r) => r.topComments.map((t) => ({ kind: "Instagram comment", on: r.key, text: t, url: r.url }))),
    ...rd.map((x) => ({ kind: "Reddit", on: `r/${x.subreddit}`, text: x.title, url: x.url })),
  ].map((x, i) => ({ id: `Q${i + 1}`, ...x }));
  const inspected = { tiktokComments: tFor.map((r, i) => `${Math.min(20, tc[i].length)} of ${r.snap.comments ?? "?"} on ${r.key}`), instagramComments: references.filter((r) => r.platform === "instagram").reduce((n, r) => n + r.topComments.length, 0), redditPosts: rd.length };
  return { audience, inspected };
}

export async function questions(topic, { key, links } = {}) {
  if (!key) throw new Error("CONTEXT_DEV_API_KEY is missing.");
  const requested = list(links);
  if (requested.some((link) => !isPost(link))) throw new Error("Use full public TikTok or Instagram post links.");
  const urls = postLinks(requested).slice(0, 4);
  if (!topic.trim() && !urls.length) throw new Error("Add a topic or public post link.");
  const { C, ledger } = client(key);
  const read = readWith(C);
  const references = (await Promise.all(urls.map((url) => read(url, "your link")))).filter(Boolean).map((r, i) => ({ ...strip(r), key: `R${i + 1}` }));
  return { topic, references, ...(await audienceSample(C, references, topic.trim())), cost: totalCost(ledger) };
}

function researchBrief(result) {
  const { idea, references, audience, inspected } = result;
  // Brief for the agent: compact, every number from the data above.
  const n = (x) => (x == null ? "–" : Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(x));
  const lines = [
    `# Plan a video: ${idea || "your reference posts"}`,
    `Searched TikTok ${result.searched.tiktokTags.map((tag) => `#${tag}`).join(", ") || "–"} · Instagram ${result.searched.instagramKeyword ?? "–"}. Found ${result.found}, relevant ${result.relevant}, using ${references.length}. Context.dev credits: ${result.cost.contextCredits}.`,
    "",
    "| Ref | Creator | Views | Likes | Comments | Saves | vs their usual | Video |",
    "|---|---|---|---|---|---|---|---|",
    ...references.map((r) => `| ${r.key} | ${r.platform} @${r.creator} | ${n(r.snap.views)} | ${n(r.snap.likes)} | ${n(r.snap.comments)} | ${n(r.snap.saves)} | ${r.baseline.status === "ok" ? `${r.baseline.multiple}× ${r.baseline.metric} (n=${r.baseline.comparators})` : "no baseline"} | ${r.hasVideo ? "yes" : "no"} |`),
    "",
    ...references.map((r) => `${r.key}: ${r.url}\n   ${r.caption.replace(/\s+/g, " ").slice(0, 160)}`),
    "",
    `## Audience sample (${inspected.tiktokComments.join(", ") || "no TikTok comments"}; ${inspected.instagramComments} Instagram comments; ${inspected.redditPosts} Reddit posts)`,
    ...audience.slice(0, 40).map((q) => `${q.id} [${q.kind} ${q.on}] ${q.text.slice(0, 160)} · ${q.url}`),
    "",
  ];
  return lines.join("\n");
}

/** Download a post's video (TikTok via context.dev, whose play links only work from its side). */
export async function videoFile(url, key) {
  const { C } = client(key);
  const r = await readWith(C)(url, "link");
  if (!r?.videoUrl) return null;
  if (r.platform === "tiktok") return C.bytes(r.videoUrl);
  const response = await fetch(r.videoUrl, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) return null;
  return { buf: Buffer.from(await response.arrayBuffer()), type: response.headers.get("content-type") ?? "video/mp4" };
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
    median: median(values),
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
  const urls = urlsIn(text);
  const videos = postLinks(urls).slice(0, Math.min(4, opts.maxVideos ?? 4));
  const handles = [
    ...urls.filter((u) => !isPost(u)).map((raw) => {
      try {
        const url = new URL(raw);
        const handle = url.pathname.match(/^\/@?([\w.]{1,30})\/?$/)?.[1];
        if (!handle || url.username || url.password || url.port) return null;
        if (/^(www\.|m\.)?tiktok\.com$/.test(url.hostname) && url.pathname.startsWith("/@")) return { platform: "tiktok", handle };
        if (/^(www\.)?instagram\.com$/.test(url.hostname) && !/^(p|reel|reels|explore|stories)$/i.test(handle)) return { platform: "instagram", handle };
      } catch {}
      return null;
    }),
    ...[...String(text).replace(/https?:\/\/\S+/g, " ").matchAll(/@([\w.]{1,30})/g)].map((m) => ({ platform: null, handle: m[1] })),
  ].filter(Boolean).filter((h, i, a) => a.findIndex((x) => x.handle.toLowerCase() === h.handle.toLowerCase()) === i).slice(0, Math.min(3, opts.maxCreators ?? 3));
  const igFeed = async (h) => (await Promise.all((await C.igProfile(h)).slice(0, 8).map((u) => C.igPost(u, `@${h}`)))).filter(Boolean);
  // A bare @handle is read on both platforms (same name can be big on one, small on the other).
  const jobs = handles.flatMap((h) => (h.platform ? [h] : [{ ...h, platform: "tiktok" }, { ...h, platform: "instagram" }]));
  const creators = (await Promise.all(jobs.map(async ({ platform: plat, handle }) => {
    const posts = plat === "tiktok" ? await C.tiktokProfile(handle) : await igFeed(handle);
    const metric = plat === "tiktok" ? "views" : "likes";
    const val = (p) => (metric === "views" ? p.snap.views : p.snap.likes);
    const rows = posts.map(({ videoUrl, ...p }) => ({ ...p, vsUsual: creatorMultiple({ id: p.id, value: val(p) }, posts.map((o) => ({ id: o.id, value: val(o) })), { window: `their latest ${posts.length} posts`, metric }) }));
    // Every recent post in date order, for a "vs their usual" chart.
    const ordered = [...rows].sort((a, b) => String(a.postedAt).localeCompare(String(b.postedAt)));
    const series = ordered.map((r) => ({ id: r.id, value: val(r), multiple: r.vsUsual.multiple, postedAt: r.postedAt, url: r.url }));
    return { handle, platform: plat, metric, usual: median(rows.map(val)), found: rows.length, series, recent: ordered.slice(-2).reverse(), top: rows.filter((r) => r.vsUsual.status === "ok").sort((a, b) => b.vsUsual.multiple - a.vsUsual.multiple).slice(0, 3) };
  }))).filter((c) => c.found > 0);
  const refs = (await Promise.all(videos.map((u) => read(u, "your reference")))).filter(Boolean).map(({ videoUrl, ...r }) => ({ ...r, rates: engagement(r.snap) }));
  return { creators, videos: refs, cost: { contextCredits: ledger.reduce((a, c) => a + c.credits, 0), failed: ledger.filter((c) => !c.ok).map((c) => `${c.what}: ${c.error}`) } };
}

/** First ~20 comments of TikTok posts (a sample, not all). 1 credit each. */
export async function tiktokComments(urls, key) {
  return (await readTikTokComments(urls, key)).threads;
}

export async function readTikTokComments(urls, key) {
  const { C, ledger } = client(key);
  const out = await Promise.all(postLinks(urls).filter((u) => videoReference(u)?.platform === "tiktok").slice(0, 3).map(async (url) => ({ url, comments: await C.tiktokComments(url) })));
  return { threads: out.filter((x) => x.comments.length), cost: totalCost(ledger) };
}

export async function collectIdeaEvidence(topic, key, reference = "") {
  const token = key?.trim();
  if (!token) return { topic, research: null };

  const [feed, examples, discussions] = await Promise.all([
    viralFeed([{ name: topic, tags: [] }], { key: token, perPillar: 4 }),
    reference ? inspiration(reference, { key: token, maxCreators: 1, maxVideos: 1 }) : null,
    questions(topic, { key: token }),
  ]);
  const topicPosts = feed.pillars[0].posts;
  const creators = (examples?.creators ?? []).map((creator) => ({ ...creator, sample: creator.top.length ? creator.top : creator.recent }));
  const referencePosts = [...(examples?.videos ?? []), ...creators.flatMap((creator) => creator.sample)];
  const mostDiscussed = [...topicPosts, ...referencePosts].filter((post) => post.platform === "tiktok" && post.snap.comments > 0)
    .sort((a, b) => b.snap.comments - a.snap.comments);
  const urls = postLinks(mostDiscussed.map((post) => post.url)).slice(0, 2);
  const { threads, cost } = await readTikTokComments(urls, token);
  const costs = [feed.cost, discussions.cost, cost];
  if (examples) costs.push(examples.cost);

  const describe = ({ platform, creator, caption, url, snap, vsUsual }) => ({
    platform, creator, caption, url, views: snap.views, likes: snap.likes,
    ...(vsUsual ? { multipleOfUsual: vsUsual.multiple, comparedBy: vsUsual.metric } : {}),
  });

  return {
    topic,
    research: {
      posts: topicPosts.map(describe),
      creators: creators.map(({ handle, platform, metric, usual, sample }) => ({ handle, platform, metric, usual, posts: sample.map(describe) })),
      referencePosts: (examples?.videos ?? []).map(describe),
      comments: [
        ...threads.flatMap(({ url, comments }) => comments.slice(0, 8).map(({ text }) => ({ text, url }))),
        ...dedupe(referencePosts.filter((post) => post.platform === "instagram"))
          .flatMap(({ url, topComments = [] }) => topComments.slice(0, 3).map((text) => ({ text, url }))),
      ],
      discussions: discussions.audience.slice(0, 5).map(({ text, url }) => ({ text, url })),
      credits: costs.reduce((used, entry) => used + entry.contextCredits, 0),
      incomplete: costs.some((entry) => entry.failed.length > 0),
    },
  };
}

/** A short video as a data URI a multimodal model can watch (TikTok via context.dev, Instagram direct). Null if too big. */
export async function videoData(url, key, maxBytes = 15e6) {
  const f = await videoFile(url, key).catch(() => null);
  if (!f?.buf?.length || f.buf.length > maxBytes || !String(f.type).startsWith("video/")) return null;
  return `data:${f.type};base64,${f.buf.toString("base64")}`;
}

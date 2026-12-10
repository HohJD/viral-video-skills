#!/usr/bin/env node
// Viral Video Skills. Node 18+, no dependencies. Needs CONTEXT_DEV_API_KEY (free at https://www.context.dev).
//
//   node scripts/vvs.mjs ideas "AI content about viral GitHub projects" [--tags github,aitools] [--like "@nateherkai, <video link>"]
//   node scripts/vvs.mjs research "45s video showing beginners an AI agent sorting their inbox" [--tags aiagents,automation]
//   node scripts/vvs.mjs video <tiktok-or-instagram-url> [--out ref.mp4]
//
// research: finds relevant TikTok + Instagram videos, compares each with its creator's usual, reads comments and
// Reddit questions, and prints a brief for your agent (full data in research.json).
import { readFileSync, writeFileSync } from "node:fs";
import { inspiration, research, tiktokComments, videoFile, viralFeed } from "./core.mjs";

const die = (m) => { console.error(m); process.exit(1); };
const [cmd, ...rest] = process.argv.slice(2);
const a = { _: [] };
for (let i = 0; i < rest.length; i++) rest[i].startsWith("--") ? (a[rest[i].slice(2)] = rest[i + 1] == null || rest[i + 1].startsWith("--") ? true : rest[++i]) : a._.push(rest[i]);
if (!cmd || cmd === "help") { console.log(readFileSync(new URL(import.meta.url)).toString().split("\n").slice(1, 7).join("\n").replace(/^\/\/ ?/gm, "")); process.exit(0); }
const key = process.env.CONTEXT_DEV_API_KEY || die("Set CONTEXT_DEV_API_KEY (free at https://www.context.dev).");

const n = (x) => (x == null ? "–" : Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(x));
const big = (r) => (r.snap.views != null ? `${n(r.snap.views)} views` : `${n(r.snap.likes)} likes`);

if (cmd === "ideas") {
  // Viral posts for your niche + standouts from creators you like + what viewers say. Your agent writes the ideas.
  const niche = a._.join(" ").trim();
  const like = typeof a.like === "string" ? a.like : "";
  if (niche.length < 3 && !like) die('vvs ideas "what you make" [--like "@creator, video link"]');
  const tags = typeof a.tags === "string" ? a.tags.split(",").map((t) => t.trim().replace(/^#/, "")).filter(Boolean) : [];
  const pillars = niche ? (typeof a.pillars === "string" ? a.pillars.split("|").map((x) => ({ name: x.trim(), tags: [] })) : [{ name: niche, tags }]) : [];
  const none = { pillars: [], creators: [], videos: [], cost: { contextCredits: 0 } };
  const [feed, insp] = await Promise.all([pillars.length ? viralFeed(pillars, { key, platform: a.platform }) : none, like ? inspiration(like, { key }) : none]);
  feed.pillars.forEach((p, i) => p.posts.forEach((r, k) => (r.key = `P${i + 1}.${k + 1}`)));
  insp.creators.forEach((c, i) => c.top.forEach((r, k) => (r.key = `C${i + 1}.${k + 1}`)));
  insp.videos.forEach((r, k) => (r.key = `V${k + 1}`));
  const all = [...feed.pillars.flatMap((p) => p.posts), ...insp.creators.flatMap((c) => c.top), ...insp.videos];
  const talky = all.filter((r) => r.platform === "tiktok").sort((x, y) => (y.snap.comments ?? 0) - (x.snap.comments ?? 0)).slice(0, 2);
  const threads = await tiktokComments(talky.map((r) => r.url), key).catch(() => []);
  const comments = threads.flatMap((t) => t.comments.slice(0, 20).map((c) => ({ on: all.find((r) => r.url === t.url)?.key, text: c.text })));
  const watch = all.filter((r) => r.seconds != null && r.seconds <= 90).sort((x, y) => (y.snap.views ?? 0) - (x.snap.views ?? 0)).slice(0, 2);
  const credits = (feed.cost?.contextCredits ?? 0) + (insp.cost?.contextCredits ?? 0) + talky.length;
  writeFileSync(a.out ?? "ideas.json", JSON.stringify({ niche, like, feed, inspiration: insp, comments, watchFirst: watch.map((r) => r.url), credits, capturedAt: new Date().toISOString() }, null, 1));
  const L = [`# Ideas research: ${niche || like}`, ""];
  for (const p of feed.pillars) {
    L.push(`## Viral in "${p.pillar}" (#${p.searched.join(" #")} · ${p.found} on-topic posts)`);
    for (const r of p.posts) L.push(`${r.key} ${r.platform} @${r.creator} · ${big(r)}${r.snap.saves != null ? ` · ${n(r.snap.saves)} saves` : ""} · ${r.url}\n   ${r.caption.replace(/\s+/g, " ").slice(0, 150)}`);
    L.push("");
  }
  for (const c of insp.creators) {
    L.push(`## @${c.handle} on ${c.platform}: usual ${n(c.usual)} ${c.metric}/post (${c.found} posts read)`);
    for (const r of c.top) L.push(`${r.key} ${r.vsUsual.multiple}× their usual · ${big(r)} · ${r.url}\n   ${r.caption.replace(/\s+/g, " ").slice(0, 150)}`);
    L.push("");
  }
  if (insp.videos.length) { L.push("## Your reference videos"); for (const r of insp.videos) L.push(`${r.key} ${r.platform} @${r.creator} · ${big(r)} · ${r.url}`); L.push(""); }
  if (comments.length) { L.push(`## What viewers say (${comments.length} comments read on ${talky.map((r) => r.key).join(", ")})`); comments.slice(0, 30).forEach((c, i) => L.push(`Q${i + 1} [${c.on}] ${c.text.slice(0, 140)}`)); L.push(""); }
  if (watch.length) L.push(`Watch first (short, strongest): ${watch.map((r) => `${r.key} → node scripts/vvs.mjs video ${r.url}`).join(" | ")}`);
  L.push(`\nCredits used: ~${credits}. Full data: ${a.out ?? "ideas.json"}.`);
  console.log(L.join("\n"));
} else if (cmd === "research") {
  const idea = a._.join(" ").trim() || die('vvs research "your idea"');
  const { result, brief } = await research(idea, { key, tags: typeof a.tags === "string" ? a.tags.split(",") : [], keyword: a.keyword, platform: a.platform });
  writeFileSync(a.out ?? "research.json", JSON.stringify(result, null, 1));
  console.log(`${brief}\n\nFull data: ${a.out ?? "research.json"}. Watch a video with: node scripts/vvs.mjs video <url>`);
} else if (cmd === "video") {
  const f = await videoFile(a._[0] ?? die("vvs video <post-url> --out file.mp4"), key);
  if (!f?.buf?.length) die("No downloadable video on that post.");
  writeFileSync(a.out ?? "video.mp4", f.buf);
  console.error(`Saved ${a.out ?? "video.mp4"} (${Math.round(f.buf.length / 1024)} KB).`);
} else die(`Unknown command "${cmd}". Try: node scripts/vvs.mjs help`);

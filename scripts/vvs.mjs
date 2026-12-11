#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { inspiration, questions, readTikTokComments, research, videoFile, viralFeed } from "./core.mjs";
import { videoReference } from "./links.mjs";

const HELP = `Vetaven Signals · Creator research powered by Context.dev

  node scripts/vvs.mjs demo
  node scripts/vvs.mjs ideas "your niche" [--like "@creator"] [--tags tag1,tag2]
  node scripts/vvs.mjs study "@creator or profile URL"
  node scripts/vvs.mjs plan "your idea" [--script draft.txt] [--links "url1,url2"]
  node scripts/vvs.mjs questions "topic" [--links "url1,url2"]
  node scripts/vvs.mjs video <public post URL> [--out ref.mp4]

Set CONTEXT_DEV_API_KEY for live research. Demo and help are offline.
Use full public post URLs with --links. Add --out to choose the output file.`;

const die = (m) => { console.error(m); process.exit(1); };
const [cmd, ...rest] = process.argv.slice(2);
const a = { _: [] };
for (let i = 0; i < rest.length; i++) rest[i].startsWith("--") ? (a[rest[i].slice(2)] = rest[i + 1] == null || rest[i + 1].startsWith("--") ? true : rest[++i]) : a._.push(rest[i]);
if (!cmd || cmd === "help" || cmd === "--help" || rest.includes("--help")) { console.log(HELP); process.exit(0); }
if (cmd === "demo") { console.log(readFileSync(new URL("../examples/ideas-skincare.md", import.meta.url), "utf8")); process.exit(0); }
if (!["ideas", "study", "plan", "research", "questions", "video"].includes(cmd)) die(`Unknown command "${cmd}". Run node scripts/vvs.mjs help.`);
const key = process.env.CONTEXT_DEV_API_KEY || die("Set CONTEXT_DEV_API_KEY (free at https://www.context.dev).");

const n = (x) => (x == null ? "–" : Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(x));
const big = (r) => (r.snap.views != null ? `${n(r.snap.views)} views` : `${n(r.snap.likes)} likes`);

try {
  if (cmd === "ideas" || cmd === "study") {
    // Viral posts for your niche + standouts from creators you like + what viewers say. Your agent writes the ideas.
    const niche = cmd === "ideas" ? a._.join(" ").trim() : "";
    const like = cmd === "study" ? a._.join(" ").trim() : typeof a.like === "string" ? a.like : "";
    if (niche.length < 3 && !like) die(cmd === "study" ? 'vvs study "@creator or profile URL"' : 'vvs ideas "what you make" [--like "@creator, video link"]');
    if (cmd === "study" && (videoReference(like) || !/^(https?:\/\/|@?[\w.]+$)/i.test(like))) die("Use a creator profile link or @handle. For a post link, use plan --links.");
    const inspirationInput = cmd === "study" && /^[\w.]+$/.test(like) ? `@${like}` : like;
    const tags = typeof a.tags === "string" ? a.tags.split(",").map((t) => t.trim().replace(/^#/, "")).filter(Boolean) : [];
    const pillars = niche ? (typeof a.pillars === "string" ? a.pillars.split("|").map((x) => ({ name: x.trim(), tags: [] })) : [{ name: niche, tags }]) : [];
    const none = { pillars: [], creators: [], videos: [], cost: { contextCredits: 0 } };
    const [feed, insp] = await Promise.all([pillars.length ? viralFeed(pillars, { key, platform: a.platform }) : none, like ? inspiration(inspirationInput, { key }) : none]);
    feed.pillars.forEach((p, i) => p.posts.forEach((r, k) => (r.key = `P${i + 1}.${k + 1}`)));
    insp.creators.forEach((c, i) => c.top.forEach((r, k) => (r.key = `C${i + 1}.${k + 1}`)));
    insp.videos.forEach((r, k) => (r.key = `V${k + 1}`));
    const all = [...feed.pillars.flatMap((p) => p.posts), ...insp.creators.flatMap((c) => c.top), ...insp.videos];
    const talky = all.filter((r) => r.platform === "tiktok").sort((x, y) => (y.snap.comments ?? 0) - (x.snap.comments ?? 0)).slice(0, 2);
    const { threads, cost } = await readTikTokComments(talky.map((r) => r.url), key);
    const comments = [
      ...threads.flatMap((t) => t.comments.slice(0, 20).map((c) => ({ on: all.find((r) => videoReference(r.url)?.url === t.url)?.key, text: c.text, url: t.url }))),
      ...all.filter((post) => post.platform === "instagram").flatMap((post) => (post.topComments ?? []).map((text) => ({ on: post.key, text, url: post.url }))),
    ];
    const watch = all.filter((r) => r.seconds != null && r.seconds <= 90).sort((x, y) => (y.snap.views ?? 0) - (x.snap.views ?? 0)).slice(0, 2);
    const credits = (feed.cost?.contextCredits ?? 0) + (insp.cost?.contextCredits ?? 0) + cost.contextCredits;
    const failures = [...(feed.cost?.failed ?? []), ...(insp.cost?.failed ?? []), ...cost.failed];
    const out = a.out ?? (cmd === "study" ? "study.json" : "ideas.json");
    writeFileSync(out, JSON.stringify({ niche, like, feed, inspiration: insp, comments, watchFirst: watch.map((r) => r.url), credits, failures, capturedAt: new Date().toISOString() }, null, 1));
    const L = [`# ${cmd === "study" ? "Study a creator" : "Find ideas"}: ${niche || like}`, ""];
    if (!all.length && !insp.creators.length) L.push("No matching public posts. Check the handle, broaden the topic, or inspect failed reads in the JSON.", "");
    for (const p of feed.pillars) {
      L.push(`## Viral in "${p.pillar}" (#${p.searched.join(" #")} · ${p.found} on-topic posts)`);
      for (const r of p.posts) L.push(`${r.key} ${r.platform} @${r.creator} · ${big(r)}${r.snap.saves != null ? ` · ${n(r.snap.saves)} saves` : ""} · ${r.url}\n   ${r.caption.replace(/\s+/g, " ").slice(0, 150)}`);
      L.push("");
    }
    for (const c of insp.creators) {
      L.push(`## @${c.handle} on ${c.platform}: usual ${n(c.usual)} ${c.metric}/post (${c.found} posts read)`);
      for (const r of c.top) L.push(`${r.key} ${r.vsUsual.multiple}× their usual · ${big(r)} · ${r.url}\n   ${r.caption.replace(/\s+/g, " ").slice(0, 150)}`);
      if (!c.top.length) {
        L.push("Recent posts (limited data for a creator baseline):");
        for (const r of c.series.slice(-3).reverse()) L.push(`${n(r.value)} ${c.metric} · ${r.url}`);
      }
      L.push("");
    }
    if (insp.videos.length) { L.push("## Your reference videos"); for (const r of insp.videos) L.push(`${r.key} ${r.platform} @${r.creator} · ${big(r)} · ${r.url}`); L.push(""); }
    if (comments.length) { L.push(`## What viewers say (${comments.length} comments sampled)`); comments.slice(0, 30).forEach((c, i) => L.push(`Q${i + 1} [${c.on}] ${c.text.slice(0, 140)} · ${c.url}`)); L.push(""); }
    if (watch.length) L.push(`Watch first (short, strongest): ${watch.map((r) => `${r.key} → node scripts/vvs.mjs video ${r.url}`).join(" | ")}`);
    L.push(`\nContext.dev credits: ${credits}. Full data: ${out}.`);
    if (failures.length) L.push(`Some reads failed (${failures.length}). See failures in the JSON file.`);
    console.log(L.join("\n"));
  } else if (cmd === "plan" || cmd === "research") {
    if (a.script === true || a.links === true) die("Pass a file path after --script or full post links after --links.");
    const script = typeof a.script === "string" ? readFileSync(a.script, "utf8").trim() : "";
    const idea = [a._.join(" ").trim(), script].filter(Boolean).join("\n\n").slice(0, 4000);
    const { result, brief } = await research(idea, { key, tags: a.tags, keyword: a.keyword, platform: a.platform, links: a.links });
    writeFileSync(a.out ?? "research.json", JSON.stringify(result, null, 1));
    console.log(`${brief}\n\nFull data: ${a.out ?? "research.json"}. Watch a video with: node scripts/vvs.mjs video <url>`);
  } else if (cmd === "questions") {
    if (a.links === true) die("Pass full post links after --links.");
    const result = await questions(a._.join(" ").trim(), { key, links: a.links });
    const out = a.out ?? "questions.json";
    writeFileSync(out, JSON.stringify(result, null, 1));
    for (const item of result.audience) console.log(`${item.id} [${item.kind} ${item.on}] ${item.text} · ${item.url}`);
    if (!result.audience.length) console.log("No viewer questions found. Try another topic or public post.");
    console.log(`Context.dev credits: ${result.cost.contextCredits}. Full data: ${out}.`);
  } else if (cmd === "video") {
    const f = await videoFile(a._[0] ?? die("vvs video <post-url> --out file.mp4"), key);
    if (!f?.buf?.length || !String(f.type).startsWith("video/")) die("No downloadable video on that post.");
    writeFileSync(a.out ?? "video.mp4", f.buf);
    console.error(`Saved ${a.out ?? "video.mp4"} (${Math.round(f.buf.length / 1024)} KB).`);
  }
} catch (error) {
  die(error instanceof Error ? error.message : String(error));
}

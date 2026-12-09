#!/usr/bin/env node
// Viral Video Skills. Node 18+, no dependencies. Needs CONTEXT_DEV_API_KEY (free at https://www.context.dev).
//
//   node scripts/vvs.mjs research "45s video showing beginners an AI agent sorting their inbox" [--tags aiagents,automation] [--platform both|tiktok|instagram]
//   node scripts/vvs.mjs video <tiktok-or-instagram-url> [--out ref.mp4]
//
// research: finds relevant TikTok + Instagram videos, compares each with its creator's usual, reads comments and
// Reddit questions, and prints a brief for your agent (full data in research.json).
import { readFileSync, writeFileSync } from "node:fs";
import { research, videoFile } from "./core.mjs";

const die = (m) => { console.error(m); process.exit(1); };
const [cmd, ...rest] = process.argv.slice(2);
const a = { _: [] };
for (let i = 0; i < rest.length; i++) rest[i].startsWith("--") ? (a[rest[i].slice(2)] = rest[i + 1] == null || rest[i + 1].startsWith("--") ? true : rest[++i]) : a._.push(rest[i]);
if (!cmd || cmd === "help") { console.log(readFileSync(new URL(import.meta.url)).toString().split("\n").slice(1, 6).join("\n").replace(/^\/\/ ?/gm, "")); process.exit(0); }
const key = process.env.CONTEXT_DEV_API_KEY || die("Set CONTEXT_DEV_API_KEY (free at https://www.context.dev).");

if (cmd === "research") {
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

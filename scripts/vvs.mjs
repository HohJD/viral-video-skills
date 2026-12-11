#!/usr/bin/env node
import { collectIdeaEvidence } from "./core.mjs";

const args = process.argv.slice(2);
if (args[0] === "ideas" && args.length === 2) args.shift();
const [topic, reference] = args;

if (!args.length || topic === "--help" || topic === "help") {
  console.log('Usage: node scripts/vvs.mjs "your topic" ["@creator or public post URL"]');
  console.log("Collects optional examples for Content Ideas Skill. The agent writes the idea and script.");
} else if (args.length > 2 || !topic.trim() || topic.startsWith("-") || reference?.startsWith("-")) {
  console.error('Pass a topic and an optional creator or post. Example: node scripts/vvs.mjs "meal prep for small kitchens"');
  process.exitCode = 1;
} else {
  try {
    console.log(JSON.stringify(await collectIdeaEvidence(topic.trim(), process.env.CONTEXT_DEV_API_KEY, reference?.trim()), null, 2));
  } catch {
    console.log(JSON.stringify({ topic: topic.trim(), research: null, status: "unavailable" }, null, 2));
  }
}

# Viral Video Skills

**Research what works for your next video, then make it your own.**

An agent skill for Claude Code, Codex and other coding agents. Bring an idea, a rough script or a reference video. The skill finds relevant TikTok and Instagram examples, compares each with its creator's usual numbers, samples what viewers are asking, and helps your agent write 2–3 original approaches and a scene-by-scene filming plan, with the evidence behind every claim.

- **Evidence**: public posts, counters and comments via [context.dev](https://www.context.dev) (bring your own key).
- **Numbers**: computed deterministically by `scripts/analytics.mjs` (creator multiples with a 5-comparator gate, named engagement rates that stay null when data is missing, fresh-capture momentum).
- **Thinking**: done by your agent, following the rules in `SKILL.md`: no invented metrics, no claims about the algorithm, no copied scripts.

Hosted version with a recorder and teleprompter: [Vetaven Creator Studio](https://www.vetaven.com).

## Install

```bash
git clone https://github.com/HohJD/viral-video-skills
# Claude Code
mkdir -p ~/.claude/skills && cp -r viral-video-skills ~/.claude/skills/
# Codex / other agents: copy the folder into your agent's skills directory, or point it at SKILL.md
export CONTEXT_DEV_API_KEY=your_key   # free tier: 1,000 credits/month
```

Then ask your agent: *"Use viral-video-skills: I want a 45-second video showing beginners how an AI agent sorts their inbox. I film solo with my laptop. I want saves."*

## CLI (what the agent runs)

```bash
node scripts/vvs.mjs discover --tags aiagents --keyword "ai automation for beginners" --search "ai agent automate daily tasks" --out candidates.json
node scripts/vvs.mjs analyse --from candidates.json --keep C1,C3,C5 --reddit "how do I start automating boring tasks with ai" --out evidence.json
node scripts/vvs.mjs video https://www.tiktok.com/@someone/video/123 --out ref.mp4
node scripts/vvs.mjs post https://www.instagram.com/reel/abc/
```

## Real numbers (9 Dec 2026)

| Step | Result | context.dev credits | Time |
|---|---|---|---|
| discover (1 TikTok hashtag, 1 Instagram keyword, 1 web search) | 44 candidates (29 TikTok, 15 Instagram) | 6 | 4 s |
| analyse 6 references (+ creator baselines, comments, Reddit) | 6 references, 5 with baselines, 79 audience items | 31 | 16 s |
| video download | 1.7 MB MP4 | 2 | <5 s |

See `examples/` for a real evidence file and `references/` for the analytics rules and report template.

## What it can't do
Public counters only: no retention, watch time, unique reach, demographics or follower conversion. TikTok feeds return the first page (≤15 profile / ≤30 hashtag videos); TikTok comments are the first 20; Instagram hides shares/saves and most older reel views. The report says so instead of guessing.

## Tests
`npm test` (deterministic, no network).

MIT licensed.

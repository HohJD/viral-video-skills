# Viral Video Skills

**Research what works for your next video, then make it your own.**

A skill for Claude Code, Codex and other AI agents. Give it a video idea; it finds relevant TikTok and Instagram videos, compares each with its creator's usual numbers, reads what viewers ask, and your agent writes original options and a filming plan backed by real numbers.

## Setup (1 minute)

```bash
git clone https://github.com/HohJD/viral-video-skills ~/.claude/skills/viral-video-skills   # Claude Code
export CONTEXT_DEV_API_KEY=your_key   # free at context.dev (1,000 credits/month ≈ 25 researches)
```

Codex or another agent: put the folder in its skills directory, or tell it to read `SKILL.md`.

## Use

Ask your agent: *"Use viral-video-skills. I want a 45-second video showing beginners how an AI agent can automate boring tasks. I want saves."*

Or run it yourself:

```bash
node scripts/vvs.mjs research "AI agents that automate boring tasks, for beginners" --tags aiagents,aiautomation
```

Example output (9 Dec 2026, 31 s, 36 credits):

| Ref | Creator | Views | Likes | Saves | vs their usual |
|---|---|---|---|---|---|
| R1 | tiktok @isecreams | 909.8K | 70.1K | 68.8K | 757.5× views |
| R4 | tiktok @hackswithbanks4 | 165K | 13.4K | 10.9K | 7.7× views |
| R5 | instagram @coffeecontracts | – | 3.1K | – | 11.3× likes |

## Limits
Public numbers only: no watch time, retention, reach or followers gained. Instagram hides shares, saves and most older reel views; TikTok comments are the first 20. Dashes stay dashes.

Node 18+, no dependencies, MIT. Tests: `npm test`. Hosted version with a teleprompter recorder: [Vetaven](https://www.vetaven.com).

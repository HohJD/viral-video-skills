# Viral Video Skills

**Find what to film next, with the numbers to back it.** A skill for Claude Code, Codex and other AI agents.

Tell your agent what you make. It scrapes viral TikTok and Instagram posts in your niche, the standout posts of creators you admire, and what viewers ask in the comments. Then it writes original ideas, picks one to **make first**, and gives you a scene-by-scene script, caption and hashtags.

- **Real data** via [context.dev](https://www.context.dev) (bring your own key; the free plan covers ~50 scans a month).
- **Honest numbers**: computed by the scripts, never guessed by the AI. Missing data stays missing.
- **No install**: Node 18+, zero dependencies, MIT.

## Setup (1 minute)

```bash
# Claude Code
git clone https://github.com/HohJD/viral-video-skills ~/.claude/skills/viral-video-skills
# Codex / other agents: clone anywhere and point the agent at SKILL.md
export CONTEXT_DEV_API_KEY=your_key
```

## Use

Ask your agent:

> Use viral-video-skills. I make skincare content for humid weather. I like @hyram. What should I post next?

Or run the data step yourself:

```bash
node scripts/vvs.mjs ideas "skincare for humid weather" --tags skincaretips,oilyskin --like "@hyram"
```

Real output (Dec 2026, 13 seconds, ~15 credits), trimmed:

```text
## Viral in "skincare for humid weather" (#skincaretips #oilyskin · 56 on-topic posts)
P1.1 instagram @imsharon.beauty · 16M views
P1.5 tiktok @izzythepa · 4.9M views · 90.3K saves
## @hyram on tiktok: usual 244.4K views/post (15 posts read)
## What viewers say (38 comments read on P1.5, P1.4)
Watch first (short, strongest): P1.4 → node scripts/vvs.mjs video https://www.tiktok.com/@miapark00/video/…
```

Your agent turns that into:
1. **Make this first**: one idea, why it should work (with the numbers), a 5–8 scene script, caption and hashtags
2. **More ideas**: 5 more with opening lines and evidence
3. **What viewers keep asking**
4. **Evidence**: every post it used, with links

Full example: [`examples/ideas-skincare.md`](examples/ideas-skincare.md).

## Commands

| Command | What it does |
|---|---|
| `ideas "<niche>" [--tags a,b] [--like "@creator, link"]` | Viral posts for your niche (balanced TikTok + Instagram), creators' standouts vs their usual, viewer comments |
| `research "<idea or script>" [--tags a,b]` | Close references for one idea, each compared with its creator's usual, plus Reddit and comment questions |
| `video <url> [--out v.mp4]` | Download a TikTok or Instagram video so a video-capable model can watch it |

## How it works
- **Discovery:** TikTok hashtag feeds and Instagram keyword feeds, with a fallback when Instagram has no page for a hashtag. Only posts whose captions match your niche are kept; one per creator; the best 3 from each platform.
- **"N× their usual":** a post's views (Instagram: likes, since views are often hidden) divided by the median of that creator's other recent posts, excluding the post itself. Needs at least 5 comparison posts, else no multiple is shown.
- **Comments:** the first ~20 on the most-discussed TikToks, a sample rather than every comment.

## Limits
Public numbers only: no watch time, retention, reach or followers gained. Instagram hides saves and shares, and views on many older reels. TikTok feeds return the first page only.

## Tests
`npm test`: 8 offline tests (analytics and scraping logic, context.dev simulated). No key or credits needed.

Built by [AI Talent Labs](https://www.ai-talentlabs.com). There's a hosted version with a dashboard at [ai-talentlabs.com/dashboard/ideas](https://www.ai-talentlabs.com/dashboard/ideas).

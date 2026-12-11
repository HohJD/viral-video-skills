# Content Ideas Skill

Find your next video idea and turn it into a script. This open-source skill uses [Context.dev](https://www.context.dev) to read TikTok and Instagram posts, public stats, comments, and Reddit discussions.

[Try it in your browser](https://www.vetaven.com/#try) or run it in Claude Code or Codex with your own Context.dev key.

## Quick start

```bash
git clone https://github.com/HohJD/content-ideas-skill.git
cd content-ideas-skill
node scripts/vvs.mjs demo
```

The demo runs offline with Node 18+ and no dependencies. For live research, set your [Context.dev API key](https://www.context.dev) and run a scan.

```bash
export CONTEXT_DEV_API_KEY='your_key'
node scripts/vvs.mjs ideas "skincare for humid weather"
```

For Claude Code, clone into `~/.claude/skills/content-ideas-skill`. For Codex, point it to [SKILL.md](SKILL.md). Then ask:

> I make skincare videos for humid weather. Use Content Ideas Skill to find three ideas and write a script for the best one. Show me which posts inspired it.

## Commands

Run these with `node scripts/vvs.mjs`.

| Command | What it does |
|---|---|
| `ideas "your niche"` | Find relevant posts and learn what viewers ask |
| `study "@creator"` | See which posts stood out against that creator’s usual performance |
| `plan "your idea"` | Research an idea, draft, or public video link |
| `questions "your topic"` | Gather Reddit discussions and comments from supplied posts |
| `video "$POST_URL"` | Download an available public clip for video analysis |

Use `--script draft.txt` with `plan` or `--links "$POST_URL"` with `plan` and `questions`. Links should point to full public TikTok or Instagram posts. Run `help` for examples.

The CLI saves the evidence as JSON and reports Context.dev credits. Your agent uses the evidence to write the script. See the [sample output](examples/ideas-skincare.md) and [Context.dev parser docs](https://docs.context.dev/scrape/prebuilt-parsers).

[Try a free scan on Vetaven](https://www.vetaven.com/#try). Pick an idea to continue in Studio and film with the teleprompter.

[MIT license](LICENSE) · `npm test` runs offline

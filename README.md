# Content Ideas Skill

Give Claude Code or Codex a topic. Get **one video idea, a hook, and a short script you can film**.

## Use it

Clone this repo into `~/.claude/skills/content-ideas-skill` for Claude Code. In Codex, point it to this repo’s [SKILL.md](SKILL.md).

```bash
git clone https://github.com/HohJD/content-ideas-skill.git
```

Then ask:

> Use Content Ideas Skill. I make skincare videos for beginners with oily skin. What should I film next?

## Optional research

The skill works from your brief alone. To add real TikTok and Instagram examples, set `CONTEXT_DEV_API_KEY` in the terminal that runs your agent. The research helper uses Node 18+ and reports the credits used. Get a key at [Context.dev](https://www.context.dev).

[Try it in your browser](https://www.vetaven.com/#try) · [MIT license](LICENSE)

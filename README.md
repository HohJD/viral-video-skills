# Content Ideas Skill

Tell Claude Code or Codex what you want to create and what kind of creator you want to be. Get **one video idea, a hook, and a short script you can film**.

## Use it

Clone this repo into `~/.claude/skills/content-ideas-skill` for Claude Code. In Codex, point it to this repo’s [SKILL.md](SKILL.md).

```bash
git clone https://github.com/HohJD/content-ideas-skill.git
```

Then ask:

> Use Content Ideas Skill. I want to make skincare videos for beginners with oily skin. I want to be known for simple routines on a budget. What should I film next?

## Optional research

The skill works from your brief alone. Set `CONTEXT_DEV_API_KEY` to let it automatically research relevant TikTok and Instagram posts, viewer comments, Reddit discussions, and a creator or post you share. It uses that evidence to choose an idea that fits your goal. The research helper uses Node 18+ and reports credits used. Get a key at [Context.dev](https://www.context.dev).

[Try it in your browser](https://www.vetaven.com/#try) · [MIT license](LICENSE)

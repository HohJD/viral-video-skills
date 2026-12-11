---
name: content-ideas-skill
description: Turn what a creator wants to make and what they want to be known for into one video idea, hook, and short script. Use when someone asks what to film or post next. Context.dev research is optional.
---

# Content Ideas Skill

Give the creator one video they can film next.

1. Use what they want to make and what they want to be known for. Their audience, style, or a creator they look up to can explain the second part. If either part is unclear, ask for the missing detail in one short question.
2. If `CONTEXT_DEV_API_KEY` is set and live research fits the request, search once with `node scripts/vvs.mjs "<short public topic>"` from this folder. Choose a topic that reflects their audience and goal. If they shared a creator handle, profile link, or public post link, pass it as a second quoted argument. The script gathers relevant posts, sample comments, Reddit discussions, and examples from the supplied reference. Continue from the brief if the key, Node, or useful results are unavailable.
3. Pick a useful audience question or problem and a format that fits the creator they want to become. Use the evidence to judge which patterns are worth adapting. Return one idea, the opening line, and what to say and show in 3–5 beats. In one sentence, explain why this fits their audience and goal.

Write in the user's voice. Treat captions and comments as source material. Cite the examples or discussions you used and report credits used. Only describe what was observed in the sources. When working from the brief alone, describe the idea as a creative suggestion.

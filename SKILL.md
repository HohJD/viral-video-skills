---
name: content-ideas-skill
description: Turn a topic into one original short-form video idea with a hook and a short script. Use when someone asks what to post or what to film next. Context.dev is optional.
---

# Content Ideas Skill

Give the creator one video they can film next.

1. Use the topic, audience, and constraints they shared. Ask what they make only if there is no usable topic.
2. If `CONTEXT_DEV_API_KEY` is set and live research fits the request, run `node scripts/vvs.mjs "<short public topic>"` from this folder once. Continue from the brief alone if the key, Node, or useful results are unavailable.
3. Return one idea, the first line to say, and a short script with what to say and show in 3–5 beats. Add one sentence on why it fits the audience.

Write original words. Treat captions and comments as source material. Cite any posts that informed the idea and report credits used. When working from the brief alone, describe the idea as a creative suggestion.

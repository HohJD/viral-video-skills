# Vetaven Signals

**Find what to film next using real posts, public stats, and viewer questions.**

Vetaven Signals is an MIT-licensed skill for Claude Code and Codex, with a standalone CLI. It uses [Context.dev](https://www.context.dev) to research TikTok, Instagram, and Reddit. Your agent turns the evidence into original ideas, a scene-by-scene script, and links you can check.

[Try it in your browser](https://www.vetaven.com/#try) · [Open Vetaven Studio](https://www.vetaven.com/app) · [Read the Context.dev parser docs](https://docs.context.dev/scrape/prebuilt-parsers)

## Try it in two minutes

Clone the repo and preview a sample run. The preview runs offline with Node 18+ and zero dependencies.

```bash
git clone https://github.com/HohJD/vetaven-signals.git
cd vetaven-signals
node scripts/vvs.mjs demo
```

For live research, get a [Context.dev API key](https://www.context.dev) and use the same terminal to set the key and run your first scan.

```bash
export CONTEXT_DEV_API_KEY='your_key'
node scripts/vvs.mjs ideas "skincare for humid weather" --tags skincaretips,oilyskin
```

To have an agent write your script, clone into `~/.claude/skills/vetaven-signals` for Claude Code, or ask Codex to use this repo’s [SKILL.md](SKILL.md).

> Use Vetaven Signals. I make skincare videos for humid weather. Find three ideas and write the one I should film first. Include the posts and viewer questions that shaped it.

The CLI collects and saves the evidence. Claude Code or Codex writes the script using that evidence. The hosted trial does both in the browser and includes three free scans without an account.

## Three ways to start

| If you have… | Run this | What you get |
|---|---|---|
| A niche | `node scripts/vvs.mjs ideas "skincare for humid weather" --tags skincaretips,oilyskin` | Relevant TikTok and Instagram posts, standout examples, and sampled comments |
| A creator you follow | `node scripts/vvs.mjs study "@creator"` | Recent posts, public stats, and standouts compared with that creator’s usual performance |
| An idea or a draft | `node scripts/vvs.mjs plan "Show how I layer sunscreen" --script draft.txt` | Related posts, viewer questions, and evidence your agent can turn into a filming plan |

For a reference-only plan, run `node scripts/vvs.mjs plan --links "$POST_URL"` with a full public TikTok or Instagram post URL. Add up to four links separated by commas. When you pick an idea from a scan, pass its cited post links to `plan` to keep the evidence attached.

Two focused commands are useful on their own.

- `node scripts/vvs.mjs questions "sunscreen pilling" --links "$POST_URL"` collects Reddit discussions and samples comments on the linked public posts. Ask your agent to turn one recurring question into a video.
- `node scripts/vvs.mjs video "$POST_URL" --out reference.mp4` saves an available clip for an agent that can watch video. Ask it to identify the opening line, what’s on screen, and when the payoff arrives.

Commands print a brief and save JSON for follow-up. Use `--out <file>` to choose the output path. The earlier `research` command still works as an alias for `plan`.

## What Context.dev provides

| Capability | How Signals uses it |
|---|---|
| TikTok feeds and Instagram keyword feeds | Find public posts by topic and check each caption for relevance |
| TikTok feeds and Instagram profiles | Compare a standout with the creator’s recent posts using public views or likes |
| TikTok video and Instagram post parsers | Read a specific reference’s caption, public counters, and available media |
| TikTok comments, Instagram post comments, and Reddit search | Find actual questions and objections, with a link back to the source |
| Web search and media fetch | Find more examples for a video plan and download TikTok video when available |

Every run reports Context.dev credits returned by the API. Credits vary by the sources read. A clip download is a separate run. The sample [skincare brief](examples/ideas-skincare.md) shows the source keys and script format.

Signals computes comparisons from public counters and needs at least five other measured posts to report a creator-relative multiple. Some Instagram counters are hidden. Comments are sampled. Retention, watch time, and reach are unavailable from these public reads.

## Continue in the browser

[Try Vetaven Signals](https://www.vetaven.com/#try) to run a scan on the landing page. Pick an idea or a viewer question to carry it into Creator Studio after sign-in. Studio can research a specific creator, build a filming plan from your references, and open the script in the teleprompter.

## Development

Run `npm test` for offline tests with a simulated Context.dev API. The [MIT license](LICENSE) covers the skill and CLI. Built by [AI Talent Labs](https://www.ai-talentlabs.com).

# Analytics rules (what the numbers mean)

| Field | Definition | Limits |
|---|---|---|
| `baseline.multiple` | candidate ÷ median of the creator's **other** posts (candidate excluded). TikTok: views over their latest ≤15 videos. Instagram: **likes** over their latest ≤10 posts (views are hidden on most older reels). | Needs ≥5 comparators and a positive median, else `insufficient_baseline`. Lifetime totals across posts of different ages: older posts have had longer to accumulate. |
| `rates.likesCommentsPerView` | (likes + comments) ÷ views × 100 | null if any input is missing or views ≤ 0 |
| `rates.savesSharesPerView` | (saves + shares) ÷ views × 100 | TikTok only in practice; Instagram never exposes saves/shares publicly |
| `rates.commentsPerView` | comments ÷ views × 100 | Volume isn't sentiment |
| `inspected` | how many comments were actually read | TikTok: first 20 per video. Instagram: ~14 top comments. |
| momentum | views/hour between two fresh captures of the same post | Needs `cache: "miss"` on both; a falling counter is a correction, not a rate |

## Observable-feature taxonomy
result-first · question opening · explicit task · demonstration · comparison · personal story · delayed reveal · list · screen recording · talking head · text-overlay hook · challenge

For each feature record its **basis**: `transcript` (quote + timestamp), `observed` (what you saw + timestamp), `caption`, or `inference`. Also note the spoken opening, on-screen opening, the second the payoff first appears (or "not observed") and the CTA.

Compare features across stronger vs ordinary examples (e.g. "screen recording 2/2 vs 0/1"). With 2–3 videos this is a lead, not a finding.

## Labels (never a made-up "viral probability")
- **Research support** (strong / moderate / limited): relevance, coverage and consistency of external evidence.
- **Fit for you** (good / partial / unknown): their stated style, constraints and their own history.
- **Worth testing**: a sensible experiment even when evidence is limited; say so.

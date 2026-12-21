# PolicyGuard for Reacher

**Live Demo:** <https://roboht.github.io/reacher-policy-guard/>

PolicyGuard is an interactive TikTok Shop policy compliance, creator brief preview, Target Collab automation preflight, and virtualized OpenAPI workbench built directly from live hands-on testing of Reacher (`reacherapp.com/tiktok-policy`, `docs.reacherapp.com`, `reacher-affiliate-intelligence.vercel.app`) and CEO Jerry Qian's open-source `ReacherApp/reacher-skills-public` repository on December 20, 2026.

![PolicyGuard Multi-Claim Policy & Outreach Workbench](docs/uat/01-policy-workbench.png)

## Why I built it

Driving Reacher's public AI Policy Advisor, API documentation, open-source dashboard, and `reacher-skills-public` repo end to end surfaced six concrete production issues:

1. **Orphaned 5-word heading chunk bug on `reacherapp.com/tiktok-policy`:** Asking *"Is paying $50 for a 5-star review prohibited on TikTok Shop?"* returns **`Not enough policy evidence`** because the vector index retrieves a 5-word heading-only stub (`Prohibited / Non-Compliant Review Practices`, captured 2026-07-06 UTC) with zero body text — even though clicking Reacher's own *"Customer reviews"* preset on the same page retrieves `Review Policy · Unfairly Influencing Reviews` banning rewards for reviews.
2. **Single-query top-4 RAG crowd-out on multi-issue drafts:** Pasting a realistic outreach draft combining a scalp-serum cure claim, `#1 on Amazon`, `$500/day` creator earnings, `$50` Venmo for a 5-star review, and an Instagram DM redirect returns only health-content chunks, forcing the advisor to report it has no evidence for reviews, rankings, earnings, or off-platform redirects — even though both `Review Policy` and `Avoid Redirecting Traffic` sit in Reacher's own library.
3. **155-day stale index & HTML scraper whitespace corruption:** `Avoid Redirecting Traffic` is indexed from `2026-07-06 UTC` while Reacher's Policy Library directly underneath on the same page shows TikTok updated it `2026-12-08 UTC`. Scraped excerpts concatenate inline bold spans (`AvoidReview Services:`, `AvoidManipulating Reviews:`, `FAQsto`).
4. **Policy feed noise, duplicate library entries & UI mode reset:** Change `#394` at the top of the 394-edit feed is `Removed "e" -> Added "E"` (`excel` to `Excel`), `Content Policy` (`#390`) renders raw slug `article-link`, `How To Remove Invalid Or Incorrect Customer Reviews` appears twice in active search results, and submitting in `Review a draft` mode silently resets the toggle back to `Ask a question`.
5. **`docs.reacherapp.com` 6.78 MB flat HTML main-thread freeze:** The public API reference ships all 417 paths (473 operations) in a single unvirtualized 6.78 MB HTML file that froze Chromium for over 30 seconds.
6. **`reacher-skills-public` script edge cases & missing brief preview:** Three edge-case bugs sit in `creator-sourcing/scripts/` (`process_export.py` stops at commas in `$1,000-$5,000` returning `1`; `route_to_automation.py` is case- and `#`-sensitive; `finalize_lists.py` misses `@`-prefixed handles), `README.md` links to `https://reacher.com` (SSL hostname mismatch), and `brief-creation/SKILL.md` notes the API returns brief JSON with no visual render or preview endpoint.

## What PolicyGuard does

### 1. Clause-Decomposed Policy & Outreach Preflight + Creator Image Brief Poster Preview
- Splits multi-sentence outreach DMs, creator briefs, and policy questions into atomic clauses with exact `[start, end]` character offsets and runs per-clause hybrid retrieval strictly over parent-section-merged chunks (rejecting heading-only stubs).
- Displays a side-by-side comparison of the **Single-Query Top-4 Baseline** vs **PolicyGuard**, clickable character-level highlights, stale-index freshness badges (`Jul 6` vs `Dec 8`), and a one-click **Policy-Safe Rewrite** enforced under Target Collab's 500-character cap with zero `"amazon"` mentions and zero em dashes.
- Includes a **Creator Image Brief Poster Preview & Hook Screener** (`zine` and `editorial-dark` themes) that screens top-earning organic hooks for medical claims, expired discounts (`75% OFF ENDS TONIGHT`), and profanity before exporting a standalone CSP-safe HTML poster or sanitized `POST /image-briefs` payload.

![Creator Image Brief Poster Preview & Hook Screener](docs/uat/02-brief-poster-preview.png)

### 2. Target Collab Preflight & `reacher-skills-public` Inspector
- **10-guard `POST /automations/target-collab` validator:** Catches `commission_rate` scale errors (`15` vs `0.15`), unpaired `schedule.start_time`/`end_time` 422s, `30/day` throttle traps (computing exact drain time: 1,000 days / 2.74 years on a 30k pool), destructive `filters` silently wiping `lists_selected` & `list_upload`, `SUPPORT_CONTACT_REQUIRED`, `extra="forbid"`, UUID v4 `idempotency_key`, `"amazon"` rejection, and policy violations.
- **Automation health decoder & AI Search GMV-floor cliff simulator:** Decodes true live state from `status_message` instead of broken `is_evergreen: false` / `status: "Completed"`, surfaces stale 56-day one-shot `TC Cleanup` jobs and windowed `automations_list.aggregate` mismatches (`0` vs `8,707`), and models Jerry Qian's measured 90.2% zero-GMV collapse (`10,781 -> 37`).
- **Interactive before/after widgets** reproducing and fixing all 3 script bugs in `ReacherApp/reacher-skills-public/creator-sourcing/scripts/`.

![Target Collab Preflight & Skills Inspector](docs/uat/03-target-collab-preflight.png)

### 3. Live Audit Receipts, Feed Materiality Filter & Virtualized 473-Op OpenAPI Explorer
- Archives all 6 captured live screenshots from December 20, 2026 in [`docs/evidence/`](docs/evidence/).
- Filters single-character capitalization noise (`#394 excel -> Excel`) from substantive policy edits, repairs raw `article-link` slugs, deduplicates active library pages (`7 -> 6`), and sanitizes concatenated scraper strings.
- Bundles all **473 real operations across 417 paths and 56 tags** from `api.reacherapp.com/api/public-api/openapi.json` into a 193 KB index searchable in under 5 ms with copyable `curl` snippets.

![Virtualized 473-Operation Reacher OpenAPI Explorer](docs/uat/04-openapi-explorer.png)

### 4. 32-Case Deterministic & Adversarial Eval Harness
Runs live in the browser and in CI (`npm test`), comparing the unpatched single-query baseline (**4/32**, 13%) against PolicyGuard (**32/32**, 100%) across multi-violation drafts, orphan-chunk & freshness retrieval, Target Collab & skills script edge cases, feed materiality, and clean true-negative controls.

![32-Case Eval Harness](docs/uat/05-eval-harness.png)

## How it was tested

- **Unit, integration & 32-case eval suite:** `npm test` (Vitest) — 17 tests across 4 describe suites asserting orphan-stub rejection, exact character offsets, rewrite invariants, all 10 Target Collab validators, all 3 Python script fixes, OpenAPI index integrity (473 operations), and 32/32 eval pass rate.
- **Strict TypeScript production build & CI deploy:** `npm run build` (`tsc -b && vite build`) verified cleanly and deployed automatically via GitHub Actions to GitHub Pages.
- **Live-URL end-to-end browser UAT:** Driven against `https://roboht.github.io/reacher-policy-guard/` across all 4 tabs, interactive preset switches, brief hook approve/reject/theme toggles, Target Collab live edits, 473-op OpenAPI filtering, and the 32-case eval harness. Screenshots are stored in [`docs/uat/`](docs/uat/).

## Local development

```bash
npm install
npm test
npm run dev
```

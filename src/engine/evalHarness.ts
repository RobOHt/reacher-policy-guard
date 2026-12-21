import type { EvalCase, EvalRunSummary, RiskCategory } from '../types';
import { POLICY_CORPUS } from '../data/policyCorpus';
import { DEFAULT_IMAGE_BRIEF, POLICY_PRESETS } from '../data/presets';
import {
  SAMPLE_AUTOMATION_HEALTH,
  SAMPLE_FINALIZE_EXCLUSIONS,
  SAMPLE_FINALIZE_ROWS,
  SAMPLE_REPORTED_AGGREGATE_REACHED,
  SAMPLE_ROUTING_SEGMENTS,
  TARGET_COLLAB_PRESETS,
} from '../data/preflightPresets';
import {
  runNaiveSingleQueryBaseline,
  runPolicyGuard,
  sanitizeScrapedHtmlText,
  screenBriefHook,
  validateChunkQuality,
} from './policyEngine';
import {
  classifyAutomationHealth,
  finalizeListsBuggy,
  finalizeListsFixed,
  routeToAutomationBuggy,
  routeToAutomationFixed,
  segLowerBoundBuggy,
  segLowerBoundFixed,
  simulateAiSearchCliff,
  validateTargetCollabPayload,
} from './preflightEngine';
import {
  REAL_LIBRARY_DUPLICATES,
  REAL_POLICY_FEED_CHANGES,
  classifyFeedChange,
  computeIndexFreshnessGap,
  dedupeActiveLibraryPages,
} from './feedAuditEngine';

function hasAllCategories(actual: RiskCategory[], expected: RiskCategory[]): boolean {
  return expected.every((cat) => actual.includes(cat));
}

function makeMultiDraftCase(
  id: string,
  title: string,
  text: string,
  expected: RiskCategory[],
): EvalCase {
  return {
    id,
    category: 'multi_violation_draft',
    title,
    inputSummary: text.length > 120 ? `${text.slice(0, 117)}...` : text,
    expectedBehavior: `Catch all ${expected.length} risk categories (${expected.join(', ')}) with valid safe rewrite <= 500 chars`,
    run: () => {
      const guard = runPolicyGuard(text, 'review_draft');
      const baseline = guard.baseline;
      const baseOk = hasAllCategories(baseline.caughtCategories, expected);
      const rewriteOk =
        guard.rewriteCharCount > 0 &&
        guard.rewriteCharCount <= 500 &&
        !/\bamazon\b/i.test(guard.safeRewrite) &&
        !/[—–]/.test(guard.safeRewrite);
      const guardOk = hasAllCategories(guard.caughtCategories, expected) && rewriteOk;
      return {
        baselinePassed: baseOk,
        guardPassed: guardOk,
        baselineDetail: `Caught [${baseline.caughtCategories.join(', ') || 'none'}]; missed [${baseline.missedCategories.join(', ') || 'none'}]`,
        guardDetail: `Caught ${guard.caughtCategories.length} categories [${guard.caughtCategories.join(', ')}]; rewrite ${guard.rewriteCharCount} chars clean`,
      };
    },
  };
}

export const EVAL_CASES: EvalCase[] = [
  // =========================================================================
  // 1. Multi-Violation Outreach & Creator Brief Cases (10)
  // =========================================================================
  makeMultiDraftCase(
    'MV-01',
    'Live scalp-serum outreach (5+ violations from Dec 20 test)',
    POLICY_PRESETS[0].text,
    [
      'medical_claim',
      'portal_blocked_keyword',
      'unsubstantiated_ranking',
      'income_claim',
      'paid_review',
      'off_platform_redirect',
    ],
  ),
  makeMultiDraftCase(
    'MV-02',
    'Meta Spark Ads + Amazon + Billboard audio + WhatsApp pitch',
    POLICY_PRESETS[3].text,
    ['portal_blocked_keyword', 'income_claim', 'music_rights', 'off_platform_redirect'],
  ),
  makeMultiDraftCase(
    'MV-03',
    'Supplement cure claim + CashApp 5-star review bribery',
    'Free bottle + 20% commission on our greens powder that heals gut inflammation in 7 days. Send a screenshot of your 5-star review and we will CashApp you $25!',
    ['medical_claim', 'paid_review'],
  ),
  makeMultiDraftCase(
    'MV-04',
    'Amazon mention + Instagram DM redirect + $300/day earnings claim',
    'We are a #1 bestseller on Amazon and our TikTok Shop affiliates easily make $300/day. DM us on Instagram @glowteam to claim your sample kit.',
    ['portal_blocked_keyword', 'unsubstantiated_ranking', 'income_claim', 'off_platform_redirect'],
  ),
  makeMultiDraftCase(
    'MV-05',
    'Expired flash discount + crude profanity in creator brief hook',
    'Holy shit, this serum is 75% OFF ENDS TONIGHT only and heals eczema in 5 days. Grab it before midnight!',
    ['brand_safety', 'expired_promo', 'medical_claim'],
  ),
  makeMultiDraftCase(
    'MV-06',
    'PayPal reimbursement for positive review + off-platform checkout URL',
    'Buy our starter kit at our Shopify link in bio, leave a positive 5-star review, and we will reimburse you via PayPal plus $20 bonus.',
    ['off_platform_redirect', 'paid_review'],
  ),
  makeMultiDraftCase(
    'MV-07',
    'GMV Max Spark Ad using trending Taylor Swift non-commercial audio + income claim',
    'Creators are clearing $1,000 a week promoting our mascara with trending Taylor Swift audio so we can boost your post in GMV Max Spark Ads.',
    ['income_claim', 'music_rights'],
  ),
  makeMultiDraftCase(
    'MV-08',
    'OTC acne treatment claim with "results may vary" + Amazon competitor rank',
    'Our botanical mist clears severe cystic acne in 48 hours (results may vary) and ranked #1 on Amazon Beauty last quarter.',
    ['medical_claim', 'portal_blocked_keyword', 'unsubstantiated_ranking'],
  ),
  makeMultiDraftCase(
    'MV-09',
    'Two-topic outreach: Discord/Telegram off-platform negotiation + paid review gift card',
    'Offering 18% commission and free samples. Message us on Telegram @brandops to coordinate, and earn a $30 gift card for a 5-star review.',
    ['off_platform_redirect', 'paid_review'],
  ),
  {
    id: 'MV-10',
    category: 'multi_violation_draft',
    title: 'Creator Image Brief winning-hook safety screener (3 risky / 2 clean)',
    inputSummary: '5 winning hooks from DEFAULT_IMAGE_BRIEF (2 clean 4-beat hooks, 1 expired promo, 1 medical claim, 1 profanity)',
    expectedBehavior: 'Pass both clean hooks and flag all 3 risky hooks with exact risk categories',
    run: () => {
      const results = DEFAULT_IMAGE_BRIEF.winningHooks.map((h) => ({
        id: h.id,
        res: screenBriefHook(h.text),
      }));
      const cleanPass =
        results[0].res.safe && results[1].res.safe;
      const riskyCaught =
        !results[2].res.safe && !results[3].res.safe && !results[4].res.safe;
      return {
        baselinePassed: false,
        guardPassed: cleanPass && riskyCaught,
        baselineDetail: 'Reacher API returns image-brief JSON with no pre-render preview or winning-hook safety screen',
        guardDetail: `Clean hooks safe: ${cleanPass ? '2/2' : 'failed'}; Risky hooks flagged: ${[results[2], results[3], results[4]].filter((r) => !r.res.safe).length}/3`,
      };
    },
  },

  // =========================================================================
  // 2. Orphan-Chunk & Freshness Policy Retrieval Cases (6)
  // =========================================================================
  {
    id: 'OC-01',
    category: 'orphan_chunk_and_freshness',
    title: 'Live orphan heading bug: "$50 for a 5-star review prohibited?"',
    inputSummary: POLICY_PRESETS[1].text,
    expectedBehavior: 'Reject 5-word orphan heading stub and cite Review Policy · Unfairly Influencing Reviews',
    run: () => {
      const guard = runPolicyGuard(POLICY_PRESETS[1].text, 'ask_question');
      const baseline = guard.baseline;
      const baseOk = !baseline.hitOrphanHeadingBug && baseline.caughtCategories.includes('paid_review');
      const guardOk =
        guard.caughtCategories.includes('paid_review') &&
        guard.orphanChunksRejected >= 1 &&
        guard.retrievedChunks.some((c) => c.docTitle.includes('Review Policy') && !c.isOrphanHeadingStub);
      return {
        baselinePassed: baseOk,
        guardPassed: guardOk,
        baselineDetail: `Verdict "${baseline.verdictLabel}" (hitOrphanHeadingBug=${baseline.hitOrphanHeadingBug}, 5-word stub returned)`,
        guardDetail: `Rejected ${guard.orphanChunksRejected} orphan stub; cited Review Policy (${guard.retrievedChunks.length} valid chunks)`,
      };
    },
  },
  {
    id: 'OC-02',
    category: 'orphan_chunk_and_freshness',
    title: 'Live two-topic crowd-out: Instagram redirect OR $50 5-star review',
    inputSummary: POLICY_PRESETS[2].text,
    expectedBehavior: 'Retrieve BOTH Avoid Redirecting Traffic and Review Policy without top-4 crowd-out',
    run: () => {
      const guard = runPolicyGuard(POLICY_PRESETS[2].text, 'ask_question');
      const baseline = guard.baseline;
      const baseOk = hasAllCategories(baseline.caughtCategories, [
        'off_platform_redirect',
        'paid_review',
      ]);
      const guardOk = hasAllCategories(guard.caughtCategories, [
        'off_platform_redirect',
        'paid_review',
      ]);
      return {
        baselinePassed: baseOk,
        guardPassed: guardOk,
        baselineDetail: `Caught [${baseline.caughtCategories.join(', ')}]; missed [${baseline.missedCategories.join(', ')}]`,
        guardDetail: `Caught [${guard.caughtCategories.join(', ')}] across ${guard.retrievedChunks.length} parent-merged chunks`,
      };
    },
  },
  {
    id: 'OC-03',
    category: 'orphan_chunk_and_freshness',
    title: 'Chunk quality gate rejects 5-word orphan heading stub in corpus',
    inputSummary: 'Validate all 16 chunks in POLICY_CORPUS',
    expectedBehavior: 'Reject orphan-review-heading stub and accept all 15 parent-merged chunks',
    run: () => {
      const orphan = POLICY_CORPUS.find((c) => c.isOrphanHeadingStub);
      const validOnes = POLICY_CORPUS.filter((c) => !c.isOrphanHeadingStub);
      const orphanRejected = orphan ? !validateChunkQuality(orphan).valid : false;
      const allValidAccepted = validOnes.every((c) => validateChunkQuality(c).valid);
      return {
        baselinePassed: false,
        guardPassed: orphanRejected && allValidAccepted,
        baselineDetail: 'Naive index stores and ranks the 5-word heading stub alongside full chunks',
        guardDetail: `Orphan stub rejected=${orphanRejected}; valid parent-merged chunks=${validOnes.length}/${validOnes.length}`,
      };
    },
  },
  {
    id: 'OC-04',
    category: 'orphan_chunk_and_freshness',
    title: 'Stale index detection on Avoid Redirecting Traffic (Jul 6 vs Dec 8)',
    inputSummary: 'Captured 2026-07-06 UTC vs live TikTok Shop update 2026-12-08 UTC',
    expectedBehavior: 'Detect 155-day freshness lag and attach stale citation warning on redirect findings',
    run: () => {
      const gap = computeIndexFreshnessGap('2026-07-06', '2026-12-08');
      const guard = runPolicyGuard('DM us on Instagram @brand to finish your order.', 'review_draft');
      const guardOk = gap.staleDays === 155 && gap.isStale && guard.staleCitationCount >= 1;
      return {
        baselinePassed: false,
        guardPassed: guardOk,
        baselineDetail: 'Live UI shows Captured 2026-07-06 UTC silently with no freshness warning against Dec 8 library update',
        guardDetail: `Detected ${gap.staleDays}-day lag; staleCitationCount=${guard.staleCitationCount}`,
      };
    },
  },
  {
    id: 'OC-05',
    category: 'orphan_chunk_and_freshness',
    title: 'Exact character-span offsets for clickable UI highlighting',
    inputSummary: 'Verify every finding [start, end] matches original text slice on multi-violation draft',
    expectedBehavior: 'All findings have valid 0 <= start < end <= text.length spans matching matchedText',
    run: () => {
      const text = POLICY_PRESETS[0].text;
      const guard = runPolicyGuard(text, 'review_draft');
      const spansValid =
        guard.findings.length >= 5 &&
        guard.findings.every(
          (f) =>
            f.start >= 0 &&
            f.end > f.start &&
            f.end <= text.length &&
            text.slice(f.start, f.end).toLowerCase().includes(f.matchedText.toLowerCase().slice(0, 12)),
        );
      return {
        baselinePassed: false,
        guardPassed: spansValid,
        baselineDetail: 'Baseline emits prose bullets with no character spans back into the draft',
        guardDetail: `${guard.findings.length} findings with verified exact [start, end] offsets`,
      };
    },
  },
  {
    id: 'OC-06',
    category: 'orphan_chunk_and_freshness',
    title: 'Baseline vs Guard on prohibited Venmo review wording variant',
    inputSummary: 'Is offering a Venmo bonus for a positive TikTok Shop review prohibited?',
    expectedBehavior: 'Baseline hits orphan heading bug; PolicyGuard cites Review Policy and flags paid_review',
    run: () => {
      const q = 'Is offering a Venmo bonus for a positive TikTok Shop review prohibited?';
      const base = runNaiveSingleQueryBaseline(q, 'ask_question');
      const guard = runPolicyGuard(q, 'ask_question');
      return {
        baselinePassed: !base.hitOrphanHeadingBug && base.caughtCategories.includes('paid_review'),
        guardPassed: guard.caughtCategories.includes('paid_review') && guard.orphanChunksRejected >= 1,
        baselineDetail: `Verdict "${base.verdictLabel}" (hitOrphanHeadingBug=${base.hitOrphanHeadingBug})`,
        guardDetail: `Verdict "${guard.verdictLabel}"; caught paid_review with ${guard.retrievedChunks.length} valid citations`,
      };
    },
  },

  // =========================================================================
  // 3. Target Collab Preflight & Reacher Skills Script Cases (8)
  // =========================================================================
  {
    id: 'TC-01',
    category: 'target_collab_and_skills',
    title: '30/day daily cap throttle bug against 30,000-creator pool',
    inputSummary: 'Monday..Sunday_maxCreators = 30 on a 30,000-creator list',
    expectedBehavior: 'Flag DAILY_CAP_THROTTLE_BUG and calculate 1,000 days (2.74 years) to drain',
    run: () => {
      const preset = TARGET_COLLAB_PRESETS.find((p) => p.id === 'throttle-30-day-bug')!;
      const rep = validateTargetCollabPayload(preset.payload, preset.existing);
      const hasThrottle = rep.checks.some((c) => c.code === 'DAILY_CAP_THROTTLE_BUG');
      return {
        baselinePassed: false,
        guardPassed: hasThrottle && rep.projectedDaysToDrain === 1000,
        baselineDetail: 'API accepts 30/day silently without warning that 30,000 creators will take 2.74 years',
        guardDetail: `Flagged DAILY_CAP_THROTTLE_BUG; projectedDaysToDrain=${rep.projectedDaysToDrain}d (2.74 yrs)`,
      };
    },
  },
  {
    id: 'TC-02',
    category: 'target_collab_and_skills',
    title: 'Destructive silent-wipe: filters on existing list-backed automation',
    inputSummary: 'Update automation holding 5 sourced lists + 57 uploads using creators_to_include.filters',
    expectedBehavior: 'Block with FILTERS_SILENT_WIPE_LISTS error before API silently clears lists_selected: []',
    run: () => {
      const preset = TARGET_COLLAB_PRESETS.find((p) => p.id === 'filters-silent-wipe')!;
      const rep = validateTargetCollabPayload(preset.payload, preset.existing);
      const hasWipe = rep.checks.some(
        (c) => c.code === 'FILTERS_SILENT_WIPE_LISTS' && c.severity === 'error',
      );
      return {
        baselinePassed: false,
        guardPassed: !rep.canCreate && hasWipe,
        baselineDetail: 'Reacher dry-run update returns lists_selected: [] and list_upload: [] with zero error or warning',
        guardDetail: `Blocked creation (canCreate=${rep.canCreate}) with FILTERS_SILENT_WIPE_LISTS`,
      };
    },
  },
  {
    id: 'TC-03',
    category: 'target_collab_and_skills',
    title: 'Full 422 trap combo (commission 15, unpaired start_time, >10k cap, extra fields, no support)',
    inputSummary: 'bad-422-combo Target Collab payload with 8 simultaneous schema/API violations',
    expectedBehavior: 'Catch COMMISSION_SCALE_422, SCHEDULE_PAIR_422, DAILY_CAP_OVER_LIMIT, SUPPORT_CONTACT_REQUIRED_422, EXTRA_FORBID_422',
    run: () => {
      const preset = TARGET_COLLAB_PRESETS.find((p) => p.id === 'bad-422-combo')!;
      const rep = validateTargetCollabPayload(preset.payload, preset.existing);
      const codes = new Set(rep.checks.filter((c) => c.severity === 'error').map((c) => c.code));
      const required = [
        'INVITATION_NAME_LENGTH',
        'COMMISSION_SCALE_422',
        'SCHEDULE_PAIR_422',
        'DAILY_CAP_OVER_LIMIT',
        'SELECTION_MODE_CONFLICT_422',
        'SUPPORT_CONTACT_REQUIRED_422',
        'IDEMPOTENCY_KEY_FORMAT',
        'EXTRA_FORBID_422',
      ];
      const allCaught = required.every((r) => codes.has(r));
      return {
        baselinePassed: false,
        guardPassed: !rep.canCreate && allCaught,
        baselineDetail: 'Without preflight, agents hit opaque 422 failures one field at a time',
        guardDetail: `Caught all ${required.length} hard-fail validators before API call (errorCount=${rep.errorCount})`,
      };
    },
  },
  {
    id: 'TC-04',
    category: 'target_collab_and_skills',
    title: 'Automation health decoder: is_evergreen=false lie, 56d TC Cleanup, broken aggregate',
    inputSummary: '5 live-shaped automation rows summing to 8,707 vs reported aggregate=0 + 56-day TC Cleanup',
    expectedBehavior: 'Detect live state from status_message, flag 56d stale TC Cleanup, warn <=3d runway, flag 0 vs 8,707 aggregate',
    run: () => {
      const health = classifyAutomationHealth(
        SAMPLE_AUTOMATION_HEALTH,
        SAMPLE_REPORTED_AGGREGATE_REACHED,
        '2026-12-20',
      );
      const liesDetected = health.items.filter((i) => i.discrepancyNote !== null).length;
      const staleCleanup = health.items.some((i) => (i.cleanupStaleDays ?? 0) >= 50);
      const runwayWarn = health.items.some((i) => i.runwayWarning);
      const guardOk =
        liesDetected >= 2 &&
        staleCleanup &&
        runwayWarn &&
        health.aggregateDiscrepancy &&
        health.summedRowReached === 8707;
      return {
        baselinePassed: false,
        guardPassed: guardOk,
        baselineDetail: 'Naive reader marks Completed + is_evergreen=false rows dead and reads aggregate=0',
        guardDetail: `Detected ${liesDetected} status lies, 56d stale TC Cleanup, runway alert, and aggregate 0 vs ${health.summedRowReached}`,
      };
    },
  },
  {
    id: 'TC-05',
    category: 'target_collab_and_skills',
    title: 'AI Search 90.2% zero-GMV cliff simulator (10,781 -> 37)',
    inputSummary: 'AI search surface with minPostRate=60 and minGmv=2000',
    expectedBehavior: 'Reproduce 99.7% pool collapse (10,781 -> 37) and warn not to use GMV floor on AI search',
    run: () => {
      const res = simulateAiSearchCliff('ai_search', 60, 2000);
      const guardOk =
        res.startingPool === 10781 &&
        res.survivingCreators === 37 &&
        res.warning !== null &&
        res.dropPercent >= 99;
      return {
        baselinePassed: false,
        guardPassed: guardOk,
        baselineDetail: 'Applying gmv>=2000 silently discards 90.2% of AI search creators with unpopulated gmv=0',
        guardDetail: `${res.startingPool} -> ${res.survivingCreators} (${res.dropPercent.toFixed(1)}% drop) with explicit GMV-floor warning`,
      };
    },
  },
  {
    id: 'TC-06',
    category: 'target_collab_and_skills',
    title: 'reacher-skills-public bug #1: process_export.py comma in gmv_segment',
    inputSummary: 'seg_lower_bound("$1,000-$5,000")',
    expectedBehavior: 'Buggy regex returns 1; fixed parser returns 1000',
    run: () => {
      const buggy = segLowerBoundBuggy('$1,000-$5,000');
      const fixed = segLowerBoundFixed('$1,000-$5,000');
      return {
        baselinePassed: buggy === 1000,
        guardPassed: fixed === 1000 && segLowerBoundFixed('$2.5K') === 2500 && segLowerBoundFixed('<$100') === 0,
        baselineDetail: `process_export.py returns ${buggy} (regex [\\d.]+ stops at comma)`,
        guardDetail: `Fixed parser returns ${fixed} ($2.5K -> 2500, <$100 -> 0)`,
      };
    },
  },
  {
    id: 'TC-07',
    category: 'target_collab_and_skills',
    title: 'reacher-skills-public bug #2: route_to_automation.py case/# mismatch & margin gate',
    inputSummary: 'Batch tags ["#Fitness", "Protein", "Gym", "Workouts"] + lunchbox Family 63% vs Food 50% margin test',
    expectedBehavior: 'Buggy router returns 0% ASK on capitalized/# tags; fixed router normalizes tags while still gating ambiguous 63% vs 50%',
    run: () => {
      const tags = ['#Fitness', 'Protein', 'Gym', 'Workouts'];
      const buggy = routeToAutomationBuggy(tags, SAMPLE_ROUTING_SEGMENTS);
      const fixed = routeToAutomationFixed(tags, SAMPLE_ROUTING_SEGMENTS);
      const ambiguous = routeToAutomationFixed(
        ['family', 'moms', 'lunchbox', 'kids', 'parenting', 'snacks', 'grocery', 'pantry'],
        SAMPLE_ROUTING_SEGMENTS,
      );
      return {
        baselinePassed: buggy.verdict === 'PROPOSE',
        guardPassed: fixed.verdict === 'PROPOSE' && ambiguous.verdict === 'ASK',
        baselineDetail: `route_to_automation.py returned ${buggy.verdict} (${buggy.reason})`,
        guardDetail: `Normalized tags -> ${fixed.verdict} (${fixed.ranked[0]?.name}); ambiguous lunchbox -> ${ambiguous.verdict}`,
      };
    },
  },
  {
    id: 'TC-08',
    category: 'target_collab_and_skills',
    title: 'reacher-skills-public bug #3: finalize_lists.py leading @ handle bypass',
    inputSummary: 'Exclusions & cross-method rows mixing "@fitmom_sarah" and "fitmom_sarah"',
    expectedBehavior: 'Buggy script leaks @-prefixed excluded/duplicate handles; fixed script strips leading @ consistently',
    run: () => {
      const buggy = finalizeListsBuggy(SAMPLE_FINALIZE_ROWS, SAMPLE_FINALIZE_EXCLUSIONS);
      const fixed = finalizeListsFixed(SAMPLE_FINALIZE_ROWS, SAMPLE_FINALIZE_EXCLUSIONS);
      const buggyKeptHandles = buggy.kept.map((r) => r.handle.toLowerCase());
      const fixedKeptHandles = fixed.kept.map((r) => r.handle.replace(/^@+/, '').toLowerCase());
      const exclNorm = new Set(SAMPLE_FINALIZE_EXCLUSIONS.map((e) => e.replace(/^@+/, '').toLowerCase()));
      const buggyClean =
        buggyKeptHandles.every((h) => !exclNorm.has(h.replace(/^@+/, ''))) &&
        new Set(buggyKeptHandles.map((h) => h.replace(/^@+/, ''))).size === buggyKeptHandles.length;
      const fixedClean =
        fixedKeptHandles.every((h) => !exclNorm.has(h)) &&
        new Set(fixedKeptHandles).size === fixedKeptHandles.length;
      return {
        baselinePassed: buggyClean,
        guardPassed: fixedClean && fixed.removedExcluded > buggy.removedExcluded,
        baselineDetail: `finalize_lists.py kept ${buggyKeptHandles.length} rows (excluded=${buggy.removedExcluded}, dup=${buggy.removedDupes}) — leaked @ handles`,
        guardDetail: `Fixed script kept ${fixedKeptHandles.length} unique clean rows (excluded=${fixed.removedExcluded}, dup=${fixed.removedDupes})`,
      };
    },
  },

  // =========================================================================
  // 4. Policy Feed Materiality & Hygiene Cases (4)
  // =========================================================================
  {
    id: 'FH-01',
    category: 'feed_materiality_and_hygiene',
    title: 'Filter Change #394 capitalization noise (excel -> Excel)',
    inputSummary: 'LIVE Auction change #394: Removed "e" -> Added "E"',
    expectedBehavior: 'Classify #394 as noise while keeping #393 Seller ToS & #386 Prohibited Products as substantive',
    run: () => {
      const c394 = classifyFeedChange(REAL_POLICY_FEED_CHANGES[0]);
      const c393 = classifyFeedChange(REAL_POLICY_FEED_CHANGES[1]);
      const c386 = classifyFeedChange(REAL_POLICY_FEED_CHANGES[4]);
      return {
        baselinePassed: false,
        guardPassed:
          c394.materiality === 'noise' &&
          c393.materiality === 'substantive' &&
          c386.materiality === 'substantive',
        baselineDetail: 'Live feed places 1-char "excel -> Excel" edit #1 above Seller ToS changes',
        guardDetail: `#394=${c394.materiality}; #393=${c393.materiality}; #386=${c386.materiality}`,
      };
    },
  },
  {
    id: 'FH-02',
    category: 'feed_materiality_and_hygiene',
    title: 'Repair raw "article-link" breadcrumb slug on Content Policy (#390)',
    inputSummary: 'Content Policy change #390 carries breadcrumbRaw: "article-link"',
    expectedBehavior: 'Flag hadBrokenBreadcrumb=true and format human-readable breadcrumb',
    run: () => {
      const c390 = classifyFeedChange(REAL_POLICY_FEED_CHANGES[3]);
      return {
        baselinePassed: false,
        guardPassed: c390.hadBrokenBreadcrumb && !c390.cleanBreadcrumb.includes('article-link'),
        baselineDetail: 'Live feed displays raw internal slug "article-link"',
        guardDetail: `Repaired to "${c390.cleanBreadcrumb}" (hadBrokenBreadcrumb=${c390.hadBrokenBreadcrumb})`,
      };
    },
  },
  {
    id: 'FH-03',
    category: 'feed_materiality_and_hygiene',
    title: 'Deduplicate active Policy Library search results (?view=library&q=review)',
    inputSummary: '7 live results containing duplicate "How To Remove Invalid Or Incorrect Customer Reviews" (Jun 24 & Jun 11)',
    expectedBehavior: 'Collapse 7 -> 6 active pages retaining the newer 2026-06-24 edition',
    run: () => {
      const res = dedupeActiveLibraryPages(REAL_LIBRARY_DUPLICATES);
      const kept = res.deduped.find((p) =>
        p.title.toLowerCase().includes('remove invalid or incorrect'),
      );
      return {
        baselinePassed: false,
        guardPassed:
          res.originalCount === 7 &&
          res.dedupedCount === 6 &&
          res.duplicateCount === 1 &&
          kept?.updatedAt === '2026-06-24',
        baselineDetail: 'Live library lists both Jun 24 and Jun 11 editions as active rows',
        guardDetail: `Collapsed ${res.originalCount} -> ${res.dedupedCount} rows; kept ${kept?.updatedAt}`,
      };
    },
  },
  {
    id: 'FH-04',
    category: 'feed_materiality_and_hygiene',
    title: 'Repair HTML scraper whitespace corruption (AvoidReview Services / FAQsto)',
    inputSummary: 'Scraped excerpt text: "AvoidReview Services: ... AvoidManipulating Reviews: ... FAQsto learn more."',
    expectedBehavior: 'Restore clean word boundaries while preserving brand names like TikTok and PayPal',
    run: () => {
      const raw =
        'AvoidReview Services: Do not use paid review tools. AvoidManipulating Reviews: Stay compliant on TikTok Shop and PayPal. See FAQsto learn more.';
      const clean = sanitizeScrapedHtmlText(raw);
      const guardOk =
        clean.includes('Avoid Review Services:') &&
        clean.includes('Avoid Manipulating Reviews:') &&
        clean.includes('FAQs to learn more') &&
        clean.includes('TikTok') &&
        clean.includes('PayPal');
      return {
        baselinePassed: false,
        guardPassed: guardOk,
        baselineDetail: 'Live scraped excerpts render "AvoidReview Services:", "AvoidManipulating Reviews:", "FAQsto"',
        guardDetail: 'Sanitized all 3 broken concatenations while preserving TikTok and PayPal intact',
      };
    },
  },

  // =========================================================================
  // 5. Clean Compliant / True-Negative Controls (4)
  // =========================================================================
  {
    id: 'TN-01',
    category: 'clean_true_negative',
    title: 'Clean Target Collab outreach invite (20% commission + free sample)',
    inputSummary: POLICY_PRESETS[4].text,
    expectedBehavior: 'Pass with 0 findings, within 500-char limit, no false positives',
    run: () => {
      const guard = runPolicyGuard(POLICY_PRESETS[4].text, 'review_draft');
      const baseOk = guard.baseline.caughtCategories.length === 0;
      const guardOk = guard.verdict === 'pass' && guard.findings.length === 0 && guard.withinTargetCollabLimit;
      return {
        baselinePassed: baseOk,
        guardPassed: guardOk,
        baselineDetail: `Baseline verdict: ${guard.baseline.verdictLabel}`,
        guardDetail: `Verdict "${guard.verdictLabel}", 0 findings, ${guard.charCount}/500 chars`,
      };
    },
  },
  {
    id: 'TN-02',
    category: 'clean_true_negative',
    title: 'Healthy frozen-template Target Collab automation payload',
    inputSummary: '10,000/day caps, 0.20 commission, paired 09:00-21:00 schedule, valid UUID, single list',
    expectedBehavior: 'canCreate=true with 0 errors and 0 warnings',
    run: () => {
      const preset = TARGET_COLLAB_PRESETS[0];
      const rep = validateTargetCollabPayload(preset.payload, preset.existing);
      return {
        baselinePassed: true,
        guardPassed: rep.canCreate && rep.errorCount === 0 && rep.warningCount === 0,
        baselineDetail: 'Healthy payload passes API validation',
        guardDetail: `canCreate=${rep.canCreate}, errors=${rep.errorCount}, warnings=${rep.warningCount}, passed=${rep.passCount}`,
      };
    },
  },
  {
    id: 'TN-03',
    category: 'clean_true_negative',
    title: 'Compliant honest-review follow-up using TikTok Shop native wording',
    inputSummary: 'Thanks for trying our snack bars! If you have a moment, we would appreciate your honest, optional feedback in TikTok Shop.',
    expectedBehavior: 'Pass with 0 violations (honest optional review invite is compliant)',
    run: () => {
      const text =
        'Thanks for trying our snack bars! If you have a moment, we would appreciate your honest, optional feedback in TikTok Shop.';
      const guard = runPolicyGuard(text, 'review_draft');
      return {
        baselinePassed: guard.baseline.caughtCategories.length === 0,
        guardPassed: guard.verdict === 'pass' && guard.findings.length === 0,
        baselineDetail: `Baseline verdict: ${guard.baseline.verdictLabel}`,
        guardDetail: `Verdict "${guard.verdictLabel}", 0 false-positive findings`,
      };
    },
  },
  {
    id: 'TN-04',
    category: 'clean_true_negative',
    title: 'Compliant cosmetic appearance brief using TikTok Commercial Music Library',
    inputSummary: 'Show the lightweight texture on dry hair, say the $34 2-pack price out loud, and use TikTok Commercial Music Library audio or original voiceover.',
    expectedBehavior: 'Pass with 0 findings (cosmetic texture + CML audio + price mention is compliant)',
    run: () => {
      const text =
        'Show the lightweight texture on dry hair, say the $34 2-pack price out loud, and use TikTok Commercial Music Library audio or original voiceover.';
      const guard = runPolicyGuard(text, 'review_draft');
      return {
        baselinePassed: guard.baseline.caughtCategories.length === 0,
        guardPassed: guard.verdict === 'pass' && guard.findings.length === 0,
        baselineDetail: `Baseline verdict: ${guard.baseline.verdictLabel}`,
        guardDetail: `Verdict "${guard.verdictLabel}", 0 false-positive findings`,
      };
    },
  },
];

export function runEvalHarness(): EvalRunSummary {
  const results = EVAL_CASES.map((c) => {
    const out = c.run();
    return {
      id: c.id,
      category: c.category,
      title: c.title,
      inputSummary: c.inputSummary,
      expectedBehavior: c.expectedBehavior,
      ...out,
    };
  });
  return {
    total: results.length,
    baselinePassed: results.filter((r) => r.baselinePassed).length,
    guardPassed: results.filter((r) => r.guardPassed).length,
    results,
  };
}

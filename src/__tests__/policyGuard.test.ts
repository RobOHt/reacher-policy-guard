import { describe, expect, it } from 'vitest';
import openapiData from '../data/openapi-index.json';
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
  splitIntoAtomicClauses,
  validateChunkQuality,
} from '../engine/policyEngine';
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
} from '../engine/preflightEngine';
import {
  REAL_LIBRARY_DUPLICATES,
  REAL_POLICY_FEED_CHANGES,
  classifyFeedChange,
  computeIndexFreshnessGap,
  dedupeActiveLibraryPages,
} from '../engine/feedAuditEngine';
import { EVAL_CASES, runEvalHarness } from '../engine/evalHarness';

describe('Policy RAG & Clause-Decomposed Compliance Engine', () => {
  it('reproduces the live 5-word orphan heading bug on baseline and fixes it in PolicyGuard', () => {
    const q = POLICY_PRESETS[1].text;
    const baseline = runNaiveSingleQueryBaseline(q, 'ask_question');
    expect(baseline.hitOrphanHeadingBug).toBe(true);
    expect(baseline.verdict).toBe('not_enough_evidence');
    expect(baseline.caughtCategories).not.toContain('paid_review');

    const guard = runPolicyGuard(q, 'ask_question');
    expect(guard.orphanChunksRejected).toBeGreaterThanOrEqual(1);
    expect(guard.caughtCategories).toContain('paid_review');
    expect(guard.retrievedChunks.every((c) => !c.isOrphanHeadingStub)).toBe(true);
    expect(guard.retrievedChunks.some((c) => c.docTitle.includes('Review Policy'))).toBe(true);
  });

  it('eliminates single-query top-4 crowd-out on the live 6-risk scalp-serum outreach draft', () => {
    const draft = POLICY_PRESETS[0].text;
    const guard = runPolicyGuard(draft, 'review_draft');

    expect(guard.baseline.hitCrowdOutBug).toBe(true);
    expect(guard.baseline.missedCategories.length).toBeGreaterThanOrEqual(3);

    expect(guard.verdict).toBe('block');
    expect(guard.caughtCategories).toEqual(
      expect.arrayContaining([
        'medical_claim',
        'portal_blocked_keyword',
        'unsubstantiated_ranking',
        'income_claim',
        'paid_review',
        'off_platform_redirect',
      ]),
    );
    expect(guard.hasPortalBlockedAmazon).toBe(true);
    expect(guard.staleCitationCount).toBeGreaterThanOrEqual(1);

    // Safe rewrite invariants
    expect(guard.rewriteCharCount).toBeGreaterThan(40);
    expect(guard.rewriteCharCount).toBeLessThanOrEqual(500);
    expect(guard.safeRewrite.toLowerCase()).not.toContain('amazon');
    expect(guard.safeRewrite).not.toMatch(/[—–]/);
  });

  it('produces exact character-span offsets for atomic clauses and findings', () => {
    const draft = POLICY_PRESETS[0].text;
    const clauses = splitIntoAtomicClauses(draft);
    expect(clauses.length).toBeGreaterThanOrEqual(3);
    for (const c of clauses) {
      expect(draft.slice(c.start, c.end)).toBe(c.text);
    }

    const guard = runPolicyGuard(draft, 'review_draft');
    for (const f of guard.findings) {
      expect(f.start).toBeGreaterThanOrEqual(0);
      expect(f.end).toBeGreaterThan(f.start);
      expect(f.end).toBeLessThanOrEqual(draft.length);
    }
  });

  it('rejects orphan stubs and validates all parent-merged chunks in POLICY_CORPUS', () => {
    const orphan = POLICY_CORPUS.find((c) => c.isOrphanHeadingStub);
    expect(orphan).toBeDefined();
    expect(validateChunkQuality(orphan!).valid).toBe(false);

    const validChunks = POLICY_CORPUS.filter((c) => !c.isOrphanHeadingStub);
    expect(validChunks.length).toBeGreaterThanOrEqual(10);
    for (const c of validChunks) {
      expect(validateChunkQuality(c).valid).toBe(true);
    }
  });

  it('screens Image Brief winning hooks accurately (2 clean pass, 3 risky blocked)', () => {
    const outcomes = DEFAULT_IMAGE_BRIEF.winningHooks.map((h) => screenBriefHook(h.text));
    expect(outcomes[0].safe).toBe(true);
    expect(outcomes[1].safe).toBe(true);
    expect(outcomes[2].safe).toBe(false);
    expect(outcomes[3].safe).toBe(false);
    expect(outcomes[4].safe).toBe(false);
  });

  it('sanitizes HTML scraper inline spacing corruptions without breaking brand tokens', () => {
    const cleaned = sanitizeScrapedHtmlText(
      'AvoidReview Services: AvoidManipulating Reviews: AvoidAbusive Behavior: Check FAQsto stay safe on TikTok and PayPal.',
    );
    expect(cleaned).toContain('Avoid Review Services:');
    expect(cleaned).toContain('Avoid Manipulating Reviews:');
    expect(cleaned).toContain('Avoid Abusive Behavior:');
    expect(cleaned).toContain('FAQs to');
    expect(cleaned).toContain('TikTok');
    expect(cleaned).toContain('PayPal');
  });
});

describe('Target Collab Preflight & reacher-skills-public Guards', () => {
  it('passes the healthy evergreen frozen template with 0 errors and 0 warnings', () => {
    const preset = TARGET_COLLAB_PRESETS.find((p) => p.id === 'healthy-evergreen')!;
    const rep = validateTargetCollabPayload(preset.payload, preset.existing);
    expect(rep.canCreate).toBe(true);
    expect(rep.errorCount).toBe(0);
    expect(rep.warningCount).toBe(0);
  });

  it('flags the 30/day throttle bug and computes 1,000 days to drain 30,000 creators', () => {
    const preset = TARGET_COLLAB_PRESETS.find((p) => p.id === 'throttle-30-day-bug')!;
    const rep = validateTargetCollabPayload(preset.payload, preset.existing);
    expect(rep.checks.some((c) => c.code === 'DAILY_CAP_THROTTLE_BUG')).toBe(true);
    expect(rep.projectedDaysToDrain).toBe(1000);
  });

  it('blocks destructive filters silent-wipe over an existing list-backed automation', () => {
    const preset = TARGET_COLLAB_PRESETS.find((p) => p.id === 'filters-silent-wipe')!;
    const rep = validateTargetCollabPayload(preset.payload, preset.existing);
    expect(rep.canCreate).toBe(false);
    expect(
      rep.checks.some((c) => c.code === 'FILTERS_SILENT_WIPE_LISTS' && c.severity === 'error'),
    ).toBe(true);
  });

  it('catches every hard 422 validator in bad-422-combo', () => {
    const preset = TARGET_COLLAB_PRESETS.find((p) => p.id === 'bad-422-combo')!;
    const rep = validateTargetCollabPayload(preset.payload, preset.existing);
    expect(rep.canCreate).toBe(false);
    const errorCodes = rep.checks.filter((c) => c.severity === 'error').map((c) => c.code);
    expect(errorCodes).toEqual(
      expect.arrayContaining([
        'INVITATION_NAME_LENGTH',
        'COMMISSION_SCALE_422',
        'SCHEDULE_PAIR_422',
        'DAILY_CAP_OVER_LIMIT',
        'SELECTION_MODE_CONFLICT_422',
        'SUPPORT_CONTACT_REQUIRED_422',
        'IDEMPOTENCY_KEY_FORMAT',
        'EXTRA_FORBID_422',
      ]),
    );
  });

  it('decodes is_evergreen=false lies, 56d stale TC Cleanup, runway alerts, and aggregate=0 mismatch', () => {
    const health = classifyAutomationHealth(
      SAMPLE_AUTOMATION_HEALTH,
      SAMPLE_REPORTED_AGGREGATE_REACHED,
      '2026-12-20',
    );
    expect(health.aggregateDiscrepancy).toBe(true);
    expect(health.summedRowReached).toBe(8707);
    expect(health.items.filter((i) => i.discrepancyNote !== null).length).toBeGreaterThanOrEqual(2);
    expect(health.items.some((i) => (i.cleanupStaleDays ?? 0) >= 50)).toBe(true);
    expect(health.items.some((i) => i.runwayWarning)).toBe(true);
  });

  it('reproduces Jerry Qian AI search 90.2% zero-GMV cliff (10,781 -> 37)', () => {
    const cliff = simulateAiSearchCliff('ai_search', 60, 2000);
    expect(cliff.startingPool).toBe(10781);
    expect(cliff.survivingCreators).toBe(37);
    expect(cliff.warning).toBeTruthy();

    const browse = simulateAiSearchCliff('browse', 60, 2000);
    expect(browse.startingPool).toBe(17378);
    expect(browse.survivingCreators).toBe(9573);
  });

  it('reproduces and fixes all 3 reacher-skills-public Python script bugs', () => {
    // 1. process_export.py comma bug
    expect(segLowerBoundBuggy('$1,000-$5,000')).toBe(1);
    expect(segLowerBoundFixed('$1,000-$5,000')).toBe(1000);
    expect(segLowerBoundFixed('$2.5K')).toBe(2500);
    expect(segLowerBoundFixed('<$100')).toBe(0);

    // 2. route_to_automation.py case/# sensitivity + margin gate
    const buggyRoute = routeToAutomationBuggy(
      ['#Fitness', 'Protein', 'Gym', 'Workouts'],
      SAMPLE_ROUTING_SEGMENTS,
    );
    const fixedRoute = routeToAutomationFixed(
      ['#Fitness', 'Protein', 'Gym', 'Workouts'],
      SAMPLE_ROUTING_SEGMENTS,
    );
    expect(buggyRoute.verdict).toBe('ASK');
    expect(fixedRoute.verdict).toBe('PROPOSE');

    const ambiguousRoute = routeToAutomationFixed(
      ['family', 'moms', 'lunchbox', 'kids', 'parenting', 'snacks', 'grocery', 'pantry'],
      SAMPLE_ROUTING_SEGMENTS,
    );
    expect(ambiguousRoute.verdict).toBe('ASK');

    // 3. finalize_lists.py leading @ handle bypass
    const buggyFinalize = finalizeListsBuggy(SAMPLE_FINALIZE_ROWS, SAMPLE_FINALIZE_EXCLUSIONS);
    const fixedFinalize = finalizeListsFixed(SAMPLE_FINALIZE_ROWS, SAMPLE_FINALIZE_EXCLUSIONS);
    expect(fixedFinalize.removedExcluded).toBeGreaterThan(buggyFinalize.removedExcluded);
  });
});

describe('Live Policy Feed Audit & OpenAPI Index Integrity', () => {
  it('filters Change #394 excel->Excel noise and repairs Content Policy article-link slug', () => {
    const c394 = classifyFeedChange(REAL_POLICY_FEED_CHANGES[0]);
    expect(c394.materiality).toBe('noise');

    const c393 = classifyFeedChange(REAL_POLICY_FEED_CHANGES[1]);
    expect(c393.materiality).toBe('substantive');

    const c390 = classifyFeedChange(REAL_POLICY_FEED_CHANGES[3]);
    expect(c390.hadBrokenBreadcrumb).toBe(true);
    expect(c390.cleanBreadcrumb).not.toContain('article-link');
  });

  it('deduplicates active library pages keeping the newest edition and computes 155d freshness lag', () => {
    const dedup = dedupeActiveLibraryPages(REAL_LIBRARY_DUPLICATES);
    expect(dedup.originalCount).toBe(7);
    expect(dedup.dedupedCount).toBe(6);
    expect(dedup.duplicateCount).toBe(1);

    const gap = computeIndexFreshnessGap('2026-07-06', '2026-12-08');
    expect(gap.staleDays).toBe(155);
    expect(gap.isStale).toBe(true);
  });

  it('bundles all 473 real operations from Reacher live OpenAPI spec', () => {
    expect(openapiData.endpointCount).toBe(473);
    expect(openapiData.endpoints.length).toBe(473);
    expect(
      openapiData.endpoints.some((e) => e.p === '/automations/target-collab' && e.m === 'POST'),
    ).toBe(true);
  });
});

describe('32-Case Deterministic & Adversarial Eval Harness', () => {
  it('passes 32/32 cases on PolicyGuard while exposing real failures on Naive Baseline', () => {
    expect(EVAL_CASES.length).toBe(32);
    const summary = runEvalHarness();
    expect(summary.total).toBe(32);
    expect(summary.guardPassed).toBe(32);
    expect(summary.baselinePassed).toBeLessThan(10);
  });
});

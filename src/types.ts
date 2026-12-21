export type RiskCategory =
  | 'medical_claim'
  | 'paid_review'
  | 'off_platform_redirect'
  | 'portal_blocked_keyword'
  | 'income_claim'
  | 'unsubstantiated_ranking'
  | 'expired_promo'
  | 'brand_safety'
  | 'music_rights';

export type Severity = 'block' | 'warn' | 'info';

export type AdvisorMode = 'review_draft' | 'ask_question';

export interface PolicyChunk {
  id: string;
  docTitle: string;
  sectionTitle: string;
  category: RiskCategory | 'general';
  sourceUrl: string;
  capturedAt: string;
  liveUpdatedAt: string;
  staleDays: number;
  body: string;
  /** Broken heading-only stub present in Reacher's live index (for baseline reproduction) */
  isOrphanHeadingStub?: boolean;
  /** Raw un-sanitized scraper text showing HTML inline spacing corruption */
  rawScrapedText?: string;
  keywords: string[];
  ruleSummary: string;
}

export interface AtomicClause {
  id: string;
  text: string;
  start: number;
  end: number;
  matchedCategories: RiskCategory[];
}

export interface PolicyFinding {
  id: string;
  category: RiskCategory;
  severity: Severity;
  title: string;
  matchedText: string;
  start: number;
  end: number;
  explanation: string;
  suggestedAction: string;
  citations: PolicyChunk[];
  isPortalHardReject?: boolean;
  hasStaleIndexWarning?: boolean;
}

export interface BaselineResult {
  verdict: 'high_risk' | 'not_enough_evidence' | 'allowed_with_conditions' | 'low_risk';
  verdictLabel: string;
  summary: string;
  retrievedChunks: PolicyChunk[];
  caughtCategories: RiskCategory[];
  missedCategories: RiskCategory[];
  hitOrphanHeadingBug: boolean;
  hitCrowdOutBug: boolean;
}

export interface GuardResult {
  mode: AdvisorMode;
  verdict: 'block' | 'warn' | 'pass';
  verdictLabel: string;
  clauses: AtomicClause[];
  findings: PolicyFinding[];
  retrievedChunks: PolicyChunk[];
  caughtCategories: RiskCategory[];
  safeRewrite: string;
  charCount: number;
  rewriteCharCount: number;
  withinTargetCollabLimit: boolean;
  hasEmDash: boolean;
  hasPortalBlockedAmazon: boolean;
  staleCitationCount: number;
  orphanChunksRejected: number;
  baseline: BaselineResult;
}

export interface PolicyPreset {
  id: string;
  label: string;
  badge: string;
  mode: AdvisorMode;
  channel: 'target_collab' | 'policy_question' | 'creator_brief' | 'meta_ads';
  description: string;
  text: string;
  observedLiveNote?: string;
}

export interface ImageBriefHook {
  id: string;
  text: string;
  sourceVideoGmv: number;
  sourceViews: number;
  creatorHandle: string;
  decision?: 'pending' | 'approved' | 'rejected';
}

export interface ImageBriefPayload {
  id: string;
  theme: 'zine' | 'editorial-dark';
  accentColor: string;
  heroProduct: {
    name: string;
    brand: string;
    price: string;
    category: string;
    packFamily: string;
    commissionRate: number;
  };
  supportingProducts: string[];
  kicker: string;
  shopTagline: string;
  socialProof: string;
  benefits: string[];
  contentIdeas: string[];
  winningHooks: ImageBriefHook[];
  brandVoice: string[];
}

export interface TargetCollabPayload {
  automation_name: string;
  idempotency_key: string;
  is_evergreen: boolean;
  creators_to_include: {
    lists_selected?: string[];
    list_upload?: string[];
    filters?: Record<string, unknown>;
    crm_group_id?: string;
  };
  creators_to_exclude: {
    exclude_previously_messaged: boolean;
  };
  schedule: {
    timezone: string;
    start_time?: string;
    end_time?: string;
    Monday_maxCreators: number;
    Tuesday_maxCreators: number;
    Wednesday_maxCreators: number;
    Thursday_maxCreators: number;
    Friday_maxCreators: number;
    Saturday_maxCreators: number;
    Sunday_maxCreators: number;
  };
  target_collab: {
    invitation_name: string;
    message: string;
    content_type: string;
    products: Array<{ product_id: string; commission_rate: number }>;
    sample_policy: { offer_free_samples: boolean; auto_approve: boolean };
    support_contact?: { email?: string };
  };
  extra_unknown_fields?: Record<string, unknown>;
}

export interface ExistingAutomationContext {
  automation_id: string;
  name: string;
  current_source_type: 'lists' | 'filters' | 'crm_group';
  attached_lists: string[];
  uploaded_handles_count: number;
  pool_size: number;
  shop_has_default_support_contact: boolean;
}

export interface PreflightCheck {
  id: string;
  field: string;
  severity: 'error' | 'warning' | 'pass';
  code: string;
  title: string;
  detail: string;
  fixHint?: string;
}

export interface PreflightReport {
  canCreate: boolean;
  errorCount: number;
  warningCount: number;
  passCount: number;
  checks: PreflightCheck[];
  projectedDaysToDrain: number | null;
  policyResult: GuardResult;
}

export interface AutomationHealthRow {
  automation_id: string;
  name: string;
  type: 'Target Collab' | 'TC Cleanup' | 'CRM Drip' | 'Evergreen Filter';
  api_status: string;
  is_evergreen: boolean;
  status_message: string;
  created_at: string;
  creators_reached_window: number;
  creators_remaining: number;
  daily_cap: number;
}

export interface ClassifiedAutomationHealth {
  row: AutomationHealthRow;
  realState: 'live' | 'done' | 'stopped' | 'expired_cleanup';
  label: string;
  discrepancyNote: string | null;
  runwayDays: number | null;
  runwayWarning: boolean;
  cleanupStaleDays: number | null;
}

export interface PolicyFeedChange {
  id: number;
  title: string;
  detectedAt: string;
  breadcrumbRaw: string;
  beforeText: string;
  afterText: string;
  url: string;
}

export interface ClassifiedFeedChange {
  change: PolicyFeedChange;
  materiality: 'substantive' | 'minor_editorial' | 'noise';
  reason: string;
  charDelta: number;
  cleanBreadcrumb: string;
  hadBrokenBreadcrumb: boolean;
}

export interface OpenApiEndpoint {
  m: string;
  p: string;
  t: string;
  s: string;
  id: string;
  d: string;
  h: string[];
  q: string[];
  b: string;
}

export interface OpenApiIndex {
  title: string;
  version: string;
  server: string;
  sourceBytes: number;
  endpointCount: number;
  endpoints: OpenApiEndpoint[];
}

export interface EvalCase {
  id: string;
  category:
    | 'multi_violation_draft'
    | 'orphan_chunk_and_freshness'
    | 'target_collab_and_skills'
    | 'feed_materiality_and_hygiene'
    | 'clean_true_negative';
  title: string;
  inputSummary: string;
  expectedBehavior: string;
  run: () => {
    baselinePassed: boolean;
    guardPassed: boolean;
    baselineDetail: string;
    guardDetail: string;
  };
}

export interface EvalRunSummary {
  total: number;
  baselinePassed: number;
  guardPassed: number;
  results: Array<{
    id: string;
    category: EvalCase['category'];
    title: string;
    inputSummary: string;
    expectedBehavior: string;
    baselinePassed: boolean;
    guardPassed: boolean;
    baselineDetail: string;
    guardDetail: string;
  }>;
}

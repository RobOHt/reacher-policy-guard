import type {
  AutomationHealthRow,
  ClassifiedAutomationHealth,
  ExistingAutomationContext,
  PreflightCheck,
  PreflightReport,
  TargetCollabPayload,
} from '../types';
import { runPolicyGuard } from './policyEngine';

const DAY_CAP_FIELDS = [
  'Monday_maxCreators',
  'Tuesday_maxCreators',
  'Wednesday_maxCreators',
  'Thursday_maxCreators',
  'Friday_maxCreators',
  'Saturday_maxCreators',
  'Sunday_maxCreators',
] as const;

const MAX_DAILY_CAP = 10_000;
const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MS_PER_DAY = 86_400_000;

export interface AutomationHealthReport {
  items: ClassifiedAutomationHealth[];
  summedRowReached: number;
  aggregateDiscrepancy: boolean;
  aggregateNote: string | null;
}

export interface AiSearchCliffResult {
  surface: 'ai_search' | 'browse';
  startingPool: number;
  survivingCreators: number;
  dropPercent: number;
  warning: string | null;
  recommendation: string;
}

export interface RoutingSegment {
  name: string;
  list_id: string;
  community: string[];
}

export interface RankedSegmentMatch {
  automation_id: string;
  name: string;
  list_id: string;
  coverage: number;
  matched_tags: string[];
}

export interface RouteDecisionResult {
  verdict: 'PROPOSE' | 'ASK';
  reason: string;
  proposedAutomationId: string | null;
  proposedListId: string | null;
  margin: number | null;
  ranked: RankedSegmentMatch[];
}

export interface FinalizeListRow {
  handle: string;
  method: string;
}

export interface FinalizeListsResult {
  kept: FinalizeListRow[];
  removedExcluded: number;
  removedDupes: number;
  byMethod: Record<string, FinalizeListRow[]>;
}

const DEFAULT_METHOD_PRECEDENCE = [
  'keyword',
  'transcript',
  'lookalike',
  'video',
  'competitor',
];

/**
 * Validates a Reacher POST /automations/target-collab payload against every hard 422 validator,
 * silent-failure trap, destructive list-wipe guard, and TikTok Shop Policy Guard rule.
 */
export function validateTargetCollabPayload(
  payload: TargetCollabPayload,
  existing?: ExistingAutomationContext,
): PreflightReport {
  const checks: PreflightCheck[] = [];
  const tc = payload.target_collab;
  const rawMessage = tc.message ?? '';
  const policyResult = runPolicyGuard(rawMessage, 'review_draft');

  // 1. invitation_name: required, 1–30 chars
  const invName = tc.invitation_name ?? '';
  const invTrimmedLen = invName.trim().length;
  if (invTrimmedLen === 0 || invName.length > 30) {
    checks.push({
      id: 'chk-invitation-name',
      field: 'target_collab.invitation_name',
      severity: 'error',
      code: 'INVITATION_NAME_LENGTH',
      title: '422 invitation_name must be 1–30 characters',
      detail:
        invTrimmedLen === 0
          ? 'target_collab.invitation_name is empty. POST /automations/target-collab requires 1–30 characters.'
          : `target_collab.invitation_name is ${invName.length} characters (${invName.length - 30} over the 30-character limit).`,
      fixHint: 'Use a concise brand name between 1 and 30 characters.',
    });
  } else {
    checks.push({
      id: 'chk-invitation-name',
      field: 'target_collab.invitation_name',
      severity: 'pass',
      code: 'INVITATION_NAME_OK',
      title: 'Invitation name length valid (1–30 chars)',
      detail: `"${invName}" is ${invName.length}/30 characters.`,
    });
  }

  // 2a. message length: required, 1–500 chars
  const msgTrimmedLen = rawMessage.trim().length;
  if (msgTrimmedLen === 0 || rawMessage.length > 500) {
    checks.push({
      id: 'chk-message-length',
      field: 'target_collab.message',
      severity: 'error',
      code: 'MESSAGE_TOO_LONG',
      title:
        msgTrimmedLen === 0
          ? '422 target_collab.message is required'
          : '422 target_collab.message exceeds 500 characters',
      detail:
        msgTrimmedLen === 0
          ? 'Outreach message is empty. Target Collab requires 1–500 characters.'
          : `Outreach message is ${rawMessage.length} characters (${rawMessage.length - 500} over the 500-character Target Collab limit).`,
      fixHint: 'Trim outreach copy to 1–500 characters.',
    });
  } else {
    checks.push({
      id: 'chk-message-length',
      field: 'target_collab.message',
      severity: 'pass',
      code: 'MESSAGE_LENGTH_OK',
      title: 'Message length within 1–500 chars',
      detail: `${rawMessage.length}/500 characters.`,
    });
  }

  // 2b. portal-blocked keyword "amazon" (case-insensitive)
  if (/amazon/i.test(rawMessage)) {
    checks.push({
      id: 'chk-portal-amazon',
      field: 'target_collab.message',
      severity: 'error',
      code: 'PORTAL_BLOCKED_AMAZON',
      title: 'Portal-blocked keyword "amazon" detected',
      detail:
        'Reacher / TikTok Shop rejects Target Collab messages containing "amazon" (case-insensitive).',
      fixHint:
        'Remove all mentions of Amazon and cite product traction without naming competing marketplaces.',
    });
  } else {
    checks.push({
      id: 'chk-portal-amazon',
      field: 'target_collab.message',
      severity: 'pass',
      code: 'NO_PORTAL_BLOCKED_AMAZON',
      title: 'No portal-blocked "amazon" keyword',
      detail: 'Message contains no forbidden "amazon" reference.',
    });
  }

  // 2c. em dash check (message + automation_name + invitation_name)
  const emDashFields: string[] = [];
  if (rawMessage.includes('—')) emDashFields.push('target_collab.message');
  if ((payload.automation_name ?? '').includes('—')) {
    emDashFields.push('automation_name');
  }
  if (invName.includes('—')) emDashFields.push('target_collab.invitation_name');

  if (emDashFields.length > 0) {
    checks.push({
      id: 'chk-em-dash',
      field: emDashFields.join(', '),
      severity: 'warning',
      code: 'EM_DASH_IN_COPY',
      title: 'Em dash (—) detected in copy',
      detail: `Found em dash character (—) in ${emDashFields.join(', ')}. Reacher automation SOP prohibits em dashes in automation names and outreach messages.`,
      fixHint: 'Replace em dashes with commas, periods, or shorter clauses.',
    });
  } else {
    checks.push({
      id: 'chk-em-dash',
      field: 'target_collab.message',
      severity: 'pass',
      code: 'NO_EM_DASH',
      title: 'No em dashes in automation name or message copy',
      detail: 'Punctuation matches Reacher outreach SOP.',
    });
  }

  // 2d. TikTok Shop Policy Guard evaluation on message
  const blockingPolicyFindings = policyResult.findings.filter(
    (f) => f.severity === 'block',
  );
  const warningPolicyFindings = policyResult.findings.filter(
    (f) => f.severity === 'warn',
  );

  if (policyResult.verdict === 'block' || blockingPolicyFindings.length > 0) {
    const titles = blockingPolicyFindings.map((f) => f.title).join('; ');
    checks.push({
      id: 'chk-policy-guard',
      field: 'target_collab.message',
      severity: 'error',
      code: 'POLICY_VIOLATION',
      title: `TikTok Shop Policy Guard blocked ${blockingPolicyFindings.length} violation(s)`,
      detail: titles
        ? `Blocking TikTok Shop policy findings: ${titles}.`
        : 'Outreach message contains blocking TikTok Shop policy violations.',
      fixHint: `Replace with Policy Guard safe rewrite (${policyResult.rewriteCharCount} chars) before launching outreach.`,
    });
  } else if (
    policyResult.verdict === 'warn' ||
    warningPolicyFindings.length > 0
  ) {
    const titles = warningPolicyFindings.map((f) => f.title).join('; ');
    checks.push({
      id: 'chk-policy-guard',
      field: 'target_collab.message',
      severity: 'warning',
      code: 'POLICY_VIOLATION',
      title: `TikTok Shop Policy Guard flagged ${warningPolicyFindings.length} warning(s)`,
      detail: titles
        ? `Review policy warning(s): ${titles}.`
        : 'Outreach message triggered a TikTok Shop policy caution.',
      fixHint: 'Review flagged wording or apply the Policy Guard safe rewrite.',
    });
  } else {
    checks.push({
      id: 'chk-policy-guard',
      field: 'target_collab.message',
      severity: 'pass',
      code: 'POLICY_GUARD_PASS',
      title: 'TikTok Shop Policy Guard passed',
      detail: 'No blocking TikTok Shop policy violations detected in copy.',
    });
  }

  // 3. commission_rate: every product must satisfy 0 < commission_rate <= 1
  const products = tc.products ?? [];
  const invalidProducts = products.filter(
    (p) =>
      typeof p.commission_rate !== 'number' ||
      !Number.isFinite(p.commission_rate) ||
      p.commission_rate <= 0 ||
      p.commission_rate > 1,
  );

  if (products.length === 0) {
    checks.push({
      id: 'chk-commission-rate',
      field: 'target_collab.products',
      severity: 'error',
      code: 'COMMISSION_SCALE_422',
      title: '422 At least one product with commission_rate is required',
      detail: 'target_collab.products is empty.',
      fixHint: 'Add at least one hero product with commission_rate in (0, 1].',
    });
  } else if (invalidProducts.length > 0) {
    const details = invalidProducts
      .map((p) =>
        p.commission_rate > 1
          ? `${p.product_id}: passed ${p.commission_rate} (percent scale) instead of ${(p.commission_rate / 100).toFixed(2)}`
          : `${p.product_id}: invalid commission_rate ${p.commission_rate}`,
      )
      .join('; ');
    checks.push({
      id: 'chk-commission-rate',
      field: 'target_collab.products[].commission_rate',
      severity: 'error',
      code: 'COMMISSION_SCALE_422',
      title: '422 commission_rate must be on 0–1 decimal scale',
      detail: `${details}. Reacher rejects percentage values like 15 with HTTP 422.`,
      fixHint: 'Convert percentage commission rates to decimal (e.g. 0.15 for 15%).',
    });
  } else {
    const summary = products
      .map((p) => `${p.product_id} (${(p.commission_rate * 100).toFixed(0)}%)`)
      .join(', ');
    checks.push({
      id: 'chk-commission-rate',
      field: 'target_collab.products[].commission_rate',
      severity: 'pass',
      code: 'COMMISSION_SCALE_OK',
      title: 'Product commission rates valid (0–1 decimal scale)',
      detail: `Validated ${products.length} product(s): ${summary}.`,
    });
  }

  // 4. schedule.start_time & schedule.end_time: both set or both omitted
  const hasStart = Boolean(
    payload.schedule.start_time && payload.schedule.start_time.trim().length > 0,
  );
  const hasEnd = Boolean(
    payload.schedule.end_time && payload.schedule.end_time.trim().length > 0,
  );
  if (hasStart !== hasEnd) {
    checks.push({
      id: 'chk-schedule-pair',
      field: 'schedule.start_time / schedule.end_time',
      severity: 'error',
      code: 'SCHEDULE_PAIR_422',
      title: '422 schedule.start_time and end_time must both be set or both omitted',
      detail: hasStart
        ? 'schedule.start_time is set without schedule.end_time. Portal-created automations can show only a start_time, so copying their shape triggers a hard 422.'
        : 'schedule.end_time is set without schedule.start_time. Reacher requires both fields together or neither.',
      fixHint: 'Set both start_time and end_time (e.g. "09:00" and "21:00") or omit both.',
    });
  } else {
    checks.push({
      id: 'chk-schedule-pair',
      field: 'schedule.start_time / schedule.end_time',
      severity: 'pass',
      code: 'SCHEDULE_PAIR_OK',
      title: 'Schedule start_time and end_time properly paired',
      detail: hasStart
        ? `Window ${payload.schedule.start_time} to ${payload.schedule.end_time} (${payload.schedule.timezone}).`
        : `Both start_time and end_time omitted (${payload.schedule.timezone}).`,
    });
  }

  // 5. Daily caps (Monday_maxCreators..Sunday_maxCreators) & projectedDaysToDrain
  const dayCaps = DAY_CAP_FIELDS.map((day) => ({
    day,
    value: payload.schedule[day],
  }));
  const overLimitDays = dayCaps.filter(
    (d) => !Number.isFinite(d.value) || d.value > MAX_DAILY_CAP || d.value < 0,
  );
  const underLimitDays = dayCaps.filter(
    (d) => Number.isFinite(d.value) && d.value >= 0 && d.value < MAX_DAILY_CAP,
  );
  const avgDailyCap =
    dayCaps.reduce(
      (sum, d) => sum + (Number.isFinite(d.value) && d.value > 0 ? d.value : 0),
      0,
    ) / DAY_CAP_FIELDS.length;

  const listUploadCount = (payload.creators_to_include.list_upload ?? []).filter(
    (h) => h.trim().length > 0,
  ).length;
  const effectivePoolSize =
    existing && existing.pool_size > 0
      ? existing.pool_size
      : listUploadCount > 0
        ? listUploadCount
        : null;

  const projectedDaysToDrain =
    effectivePoolSize !== null && avgDailyCap > 0
      ? Math.round((effectivePoolSize / avgDailyCap) * 100) / 100
      : null;

  if (overLimitDays.length > 0) {
    const desc = overLimitDays.map((d) => `${d.day}=${d.value}`).join(', ');
    checks.push({
      id: 'chk-daily-cap-over',
      field: 'schedule.*_maxCreators',
      severity: 'error',
      code: 'DAILY_CAP_OVER_LIMIT',
      title: '422 Daily cap exceeds 10,000 maximum (or negative)',
      detail: `Invalid daily cap value(s): ${desc}. Maximum allowed per day is 10,000 creators.`,
      fixHint: 'Set Monday_maxCreators..Sunday_maxCreators to 10000.',
    });
  }

  if (underLimitDays.length > 0) {
    const minCap = Math.min(...underLimitDays.map((d) => d.value));
    const drainNote =
      projectedDaysToDrain !== null && effectivePoolSize !== null
        ? ` At ${Math.round(avgDailyCap).toLocaleString()}/day, draining ${effectivePoolSize.toLocaleString()} creators takes ${projectedDaysToDrain.toLocaleString()} days (${(projectedDaysToDrain / 365).toFixed(2)} years) vs ${Math.ceil(effectivePoolSize / MAX_DAILY_CAP)} day(s) at 10,000/day.`
        : '';
    checks.push({
      id: 'chk-daily-cap-throttle',
      field: 'schedule.*_maxCreators',
      severity: 'warning',
      code: 'DAILY_CAP_THROTTLE_BUG',
      title: `Daily cap throttled below 10,000 (${underLimitDays.length}/7 days, min ${minCap}/day)`,
      detail: `Setting caps below 10,000 causes severe outreach throttling in the one-automation model.${drainNote}`,
      fixHint:
        'Set Monday_maxCreators through Sunday_maxCreators to 10000 unless explicitly running a small deliberate test.',
    });
  }

  if (overLimitDays.length === 0 && underLimitDays.length === 0) {
    checks.push({
      id: 'chk-daily-cap-ok',
      field: 'schedule.*_maxCreators',
      severity: 'pass',
      code: 'DAILY_CAP_FULL_10K',
      title: 'Daily caps set to 10,000 across all 7 days',
      detail:
        projectedDaysToDrain !== null && effectivePoolSize !== null
          ? `Full 10,000/day allowance drains ${effectivePoolSize.toLocaleString()} creators in ~${projectedDaysToDrain} days.`
          : 'Full 10,000/day allowance configured on Monday–Sunday.',
    });
  }

  // 6. Creator selection mode: EXACTLY ONE populated
  const include = payload.creators_to_include;
  const hasListsSelected =
    Array.isArray(include.lists_selected) &&
    include.lists_selected.some((id) => id.trim().length > 0);
  const hasListUpload = listUploadCount > 0;
  const hasFilters = Boolean(
    include.filters && Object.keys(include.filters).length > 0,
  );
  const hasCrmGroup = Boolean(
    include.crm_group_id && include.crm_group_id.trim().length > 0,
  );

  const activeModes: string[] = [];
  if (hasListsSelected) activeModes.push('lists_selected');
  if (hasListUpload) activeModes.push('list_upload');
  if (hasFilters) activeModes.push('filters');
  if (hasCrmGroup) activeModes.push('crm_group_id');

  if (activeModes.length === 0) {
    checks.push({
      id: 'chk-selection-mode',
      field: 'creators_to_include',
      severity: 'error',
      code: 'EMPTY_CREATOR_POOL',
      title: 'Empty creator selection pool',
      detail:
        'None of lists_selected, list_upload, filters, or crm_group_id is populated. Creating an automation that reaches zero creators is a silent failure.',
      fixHint:
        'Populate exactly one non-empty selection mode (lists_selected or list_upload for Target Collab).',
    });
  } else if (activeModes.length > 1) {
    checks.push({
      id: 'chk-selection-mode',
      field: 'creators_to_include',
      severity: 'error',
      code: 'SELECTION_MODE_CONFLICT_422',
      title: '422 Multiple creator selection modes populated',
      detail: `Found ${activeModes.length} selection modes set together (${activeModes.join(', ')}). Reacher requires exactly one of lists_selected, list_upload, filters, or crm_group_id.`,
      fixHint: 'Keep only one creator selection mode and omit all others.',
    });
  } else {
    checks.push({
      id: 'chk-selection-mode',
      field: `creators_to_include.${activeModes[0]}`,
      severity: 'pass',
      code: 'SELECTION_MODE_VALID',
      title: `Single creator selection mode (${activeModes[0]})`,
      detail: `Exactly one non-empty selection mode populated: ${activeModes[0]}.`,
    });
  }

  // 7. Destructive silent-wipe guard: existing lists mode + payload sets filters
  if (
    existing &&
    existing.current_source_type === 'lists' &&
    (existing.attached_lists.length > 0 || existing.uploaded_handles_count > 0) &&
    hasFilters
  ) {
    checks.push({
      id: 'chk-filters-silent-wipe',
      field: 'creators_to_include.filters',
      severity: 'error',
      code: 'FILTERS_SILENT_WIPE_LISTS',
      title: 'DESTRUCTIVE: Setting filters silently wipes existing lists & uploads',
      detail: `Existing automation "${existing.name}" (${existing.automation_id}) uses lists mode with ${existing.attached_lists.length} attached list(s) and ${existing.uploaded_handles_count} uploaded handle(s). Setting creators_to_include.filters causes Reacher to silently wipe lists_selected: [] and list_upload: [] with NO API error and NO warning (and flips is_evergreen to true).`,
      fixHint:
        'Never convert a list-backed automation to filters. Create a separate new evergreen bulk automation instead.',
    });
  } else if (existing) {
    checks.push({
      id: 'chk-filters-silent-wipe',
      field: 'creators_to_include',
      severity: 'pass',
      code: 'NO_SILENT_LIST_WIPE',
      title: 'No destructive list-wipe conflict',
      detail:
        existing.current_source_type === 'lists'
          ? `Preserves existing list-backed targeting on "${existing.name}".`
          : `Existing automation "${existing.name}" is in ${existing.current_source_type} mode.`,
    });
  }

  // 8. support_contact.email required unless shop has default
  const supportEmail = tc.support_contact?.email?.trim() ?? '';
  if (!supportEmail && !existing?.shop_has_default_support_contact) {
    checks.push({
      id: 'chk-support-contact',
      field: 'target_collab.support_contact.email',
      severity: 'error',
      code: 'SUPPORT_CONTACT_REQUIRED_422',
      title: '422 SUPPORT_CONTACT_REQUIRED',
      detail:
        'target_collab.support_contact.email is omitted and no shop default support contact is configured. POST /automations/target-collab rejects with 422 SUPPORT_CONTACT_REQUIRED.',
      fixHint:
        'Provide the shop account email or set a shop default once via target_collab_set_support_contact_default.',
    });
  } else if (supportEmail && !SIMPLE_EMAIL_REGEX.test(supportEmail)) {
    checks.push({
      id: 'chk-support-contact',
      field: 'target_collab.support_contact.email',
      severity: 'error',
      code: 'SUPPORT_CONTACT_REQUIRED_422',
      title: '422 Invalid support_contact.email format',
      detail: `"${supportEmail}" is not a valid email address.`,
      fixHint: 'Provide a valid shop account support email.',
    });
  } else {
    checks.push({
      id: 'chk-support-contact',
      field: 'target_collab.support_contact.email',
      severity: 'pass',
      code: 'SUPPORT_CONTACT_OK',
      title: 'Support contact satisfied',
      detail: supportEmail
        ? `Explicit support_contact.email set to ${supportEmail}.`
        : 'Using shop default support contact on file.',
    });
  }

  // 9. idempotency_key: valid UUID v4
  const key = payload.idempotency_key?.trim() ?? '';
  if (!UUID_V4_REGEX.test(key)) {
    checks.push({
      id: 'chk-idempotency-key',
      field: 'idempotency_key',
      severity: 'error',
      code: 'IDEMPOTENCY_KEY_FORMAT',
      title: 'Invalid idempotency_key (UUID v4 required)',
      detail: `"${key}" is not a valid UUID v4. Derive a deterministic UUID v4 per shop + segment + week so retries are safe without 409 conflicts.`,
      fixHint: 'Provide a valid UUID v4 (xxxxxxxx-xxxx-4xxx-[89ab]xxx-xxxxxxxxxxxx).',
    });
  } else {
    checks.push({
      id: 'chk-idempotency-key',
      field: 'idempotency_key',
      severity: 'pass',
      code: 'IDEMPOTENCY_KEY_OK',
      title: 'Valid UUID v4 idempotency_key',
      detail: `Idempotency key ${key} is safe for retries.`,
    });
  }

  // 10. extra_unknown_fields: reject with extra="forbid"
  const extraKeys = payload.extra_unknown_fields
    ? Object.keys(payload.extra_unknown_fields)
    : [];
  if (extraKeys.length > 0) {
    checks.push({
      id: 'chk-extra-forbid',
      field: extraKeys.join(', '),
      severity: 'error',
      code: 'EXTRA_FORBID_422',
      title: '422 Unknown fields rejected (extra="forbid")',
      detail: `Unrecognized payload key(s): ${extraKeys.join(', ')}. Reacher enforces extra="forbid", returning a hard 422 instead of ignoring non-schema fields.`,
      fixHint: `Remove unrecognized field(s): ${extraKeys.join(', ')}.`,
    });
  } else {
    checks.push({
      id: 'chk-extra-forbid',
      field: 'payload',
      severity: 'pass',
      code: 'EXTRA_FORBID_OK',
      title: 'Strict schema clean (no extra fields)',
      detail: 'No unknown top-level keys that would trip extra="forbid".',
    });
  }

  const errorCount = checks.filter((c) => c.severity === 'error').length;
  const warningCount = checks.filter((c) => c.severity === 'warning').length;
  const passCount = checks.filter((c) => c.severity === 'pass').length;

  return {
    canCreate: errorCount === 0,
    errorCount,
    warningCount,
    passCount,
    checks,
    projectedDaysToDrain,
    policyResult,
  };
}

function diffDaysUtc(fromIso: string, toIso: string): number {
  const fromMs = Date.parse(fromIso);
  const toMs = Date.parse(toIso);
  if (Number.isNaN(fromMs) || Number.isNaN(toMs)) return 0;
  return Math.max(0, Math.floor((toMs - fromMs) / MS_PER_DAY));
}

/**
 * Classifies true automation health strictly from status_message (never trusting is_evergreen
 * or api_status: "Completed" alone), computes runway alerts (<= 3 days), flags stale one-shot
 * TC Cleanup (> 30 days), and detects the broken windowed automations_list.aggregate bug.
 */
export function classifyAutomationHealth(
  rows: AutomationHealthRow[],
  reportedAggregateReached?: number,
  referenceDateIso = '2026-12-20',
): AutomationHealthReport {
  const items: ClassifiedAutomationHealth[] = rows.map((row) => {
    const msg = (row.status_message ?? '').toLowerCase();
    let realState: ClassifiedAutomationHealth['realState'];
    let label: string;

    if (msg.includes('will restart when new creators enter the crm group')) {
      realState = 'live';
      label = 'Live (CRM-triggered drip, armed)';
    } else if (
      msg.includes('will re-check for new creators matching your filters')
    ) {
      realState = 'live';
      label = 'Live (Evergreen filter, armed)';
    } else if (msg.includes("today's outreach is complete")) {
      realState = 'live';
      label = 'Live (Daily cap hit, resumes 00:00 UTC)';
    } else if (msg.includes('automation is running')) {
      realState = 'live';
      label = 'Live (Mid-run)';
    } else if (
      msg.includes('automation has finished') ||
      msg.includes('edit automation end date')
    ) {
      if (row.type === 'TC Cleanup') {
        realState = 'expired_cleanup';
        label = 'Expired One-Shot TC Cleanup (Will Not Recur)';
      } else {
        realState = 'done';
        label = msg.includes('edit automation end date')
          ? 'Done (Expired end date)'
          : 'Done (Will not resume on its own)';
      }
    } else if (msg.includes('automation stopped')) {
      realState = 'stopped';
      label = 'Stopped (Manually paused)';
    } else if (row.creators_reached_window > 0) {
      realState = 'live';
      label = 'Live (Active in window)';
    } else {
      realState = row.type === 'TC Cleanup' ? 'expired_cleanup' : 'done';
      label = 'Inactive';
    }

    const cleanupStaleDays =
      row.type === 'TC Cleanup'
        ? diffDaysUtc(row.created_at, referenceDateIso)
        : null;

    if (
      row.type === 'TC Cleanup' &&
      cleanupStaleDays !== null &&
      cleanupStaleDays > 30 &&
      realState !== 'live'
    ) {
      realState = 'expired_cleanup';
      label = `Expired One-Shot TC Cleanup (${cleanupStaleDays}d stale, >30d cadence)`;
    }

    const statusLooksDead = row.api_status.trim().toLowerCase() === 'completed';
    const evergreenLooksDead = !row.is_evergreen;
    let discrepancyNote: string | null = null;

    if (realState === 'live' && (statusLooksDead || evergreenLooksDead)) {
      const misleadingFlags: string[] = [];
      if (statusLooksDead) misleadingFlags.push(`api_status: "${row.api_status}"`);
      if (evergreenLooksDead) misleadingFlags.push('is_evergreen: false');
      discrepancyNote = `API reports ${misleadingFlags.join(' and ')}, but status_message proves this automation is LIVE${
        row.creators_reached_window > 0
          ? ` (${row.creators_reached_window.toLocaleString()} reached in window)`
          : ''
      }. Never classify from is_evergreen or status: "Completed" alone.`;
    }

    const runwayDays =
      realState === 'live' && row.daily_cap > 0
        ? Math.round((row.creators_remaining / row.daily_cap) * 100) / 100
        : null;
    const runwayWarning = runwayDays !== null && runwayDays <= 3;

    return {
      row,
      realState,
      label,
      discrepancyNote,
      runwayDays,
      runwayWarning,
      cleanupStaleDays,
    };
  });

  const summedRowReached = rows.reduce(
    (sum, r) => sum + r.creators_reached_window,
    0,
  );
  const aggregateDiscrepancy =
    reportedAggregateReached !== undefined &&
    reportedAggregateReached !== summedRowReached;

  const aggregateNote =
    reportedAggregateReached !== undefined &&
    reportedAggregateReached !== summedRowReached
      ? `Broken windowed aggregate bug: automations_list.aggregate reported ${reportedAggregateReached.toLocaleString()} creators reached, while summing rows yields ${summedRowReached.toLocaleString()} (off by ${Math.abs(
          summedRowReached - reportedAggregateReached,
        ).toLocaleString()}). Always sum rows yourself and cross-check automation_outreach_capacity.daily_creators_used.`
      : null;

  return {
    items,
    summedRowReached,
    aggregateDiscrepancy,
    aggregateNote,
  };
}

/**
 * Models Jerry Qian's measured AI search vs Browse mode filter cliff on "fitness":
 * - ai_search: 10,781 total; 90.2% have gmv === 0 even with real post_rate;
 *   post_rate >= 10 -> 1,048; post_rate >= 60 -> 279; gmv >= 2000 only -> 83;
 *   gmv >= 2000 + post_rate >= 60 -> 37.
 * - browse: 17,378 total -> 9,573 at post_rate >= 60, GMV populated on ~99% of rows.
 */
export function simulateAiSearchCliff(
  surface: 'ai_search' | 'browse',
  minPostRate: number,
  minGmv: number,
): AiSearchCliffResult {
  const clampedPostRate = Math.max(0, Math.min(100, minPostRate));
  const clampedGmv = Math.max(0, minGmv);

  if (surface === 'ai_search') {
    const startingPool = 10_781;
    let survivingFloat: number;

    if (clampedGmv <= 0) {
      if (clampedPostRate <= 0) {
        survivingFloat = startingPool;
      } else if (clampedPostRate <= 10) {
        survivingFloat =
          startingPool * Math.pow(1048 / startingPool, clampedPostRate / 10);
      } else if (clampedPostRate <= 60) {
        survivingFloat =
          1048 * Math.pow(279 / 1048, (clampedPostRate - 10) / 50);
      } else {
        survivingFloat =
          279 * Math.pow(38 / 279, (clampedPostRate - 60) / 40);
      }
    } else {
      // Only 9.8% (1,056 / 10,781) of AI search rows even have populated non-zero GMV.
      const populatedPool = 1056;
      const gmvBase =
        clampedGmv <= 2000
          ? populatedPool * Math.pow(83 / populatedPool, clampedGmv / 2000)
          : 83 * Math.pow(2000 / clampedGmv, 0.85);

      const postRateRetention =
        clampedPostRate <= 0
          ? 1
          : clampedPostRate <= 60
            ? Math.pow(37 / 83, clampedPostRate / 60)
            : (37 / 83) * Math.pow(0.25, (clampedPostRate - 60) / 40);

      survivingFloat = gmvBase * postRateRetention;
    }

    const survivingCreators = Math.max(
      0,
      Math.min(startingPool, Math.round(survivingFloat)),
    );
    const dropPercent = Number(
      (((startingPool - survivingCreators) / startingPool) * 100).toFixed(1),
    );

    let warning: string | null = null;
    let recommendation: string;

    if (clampedGmv > 0) {
      warning = `GMV floor cliff on AI search: 90.2% of AI search rows have gmv = 0 even with a real post_rate. Applying gmv >= $${clampedGmv.toLocaleString()} collapses the pool by ${dropPercent}% (${startingPool.toLocaleString()} to ${survivingCreators.toLocaleString()}).`;
      recommendation =
        'Remove the GMV floor on AI search. Filter on post_rate (>= 10% default), follower_count, and engagement_rate instead, and use GMV only as a sort or post-hoc label.';
    } else if (clampedPostRate >= 60) {
      warning = `Severe post-rate drop on AI search: post_rate >= ${clampedPostRate}% cuts ${dropPercent}% of the pool (${startingPool.toLocaleString()} to ${survivingCreators.toLocaleString()}). Never apply a 60% floor silently on AI search.`;
      recommendation =
        'Quote the exact tradeoff upfront (279 vs 10,781 on "fitness") and default to post_rate >= 10% on AI search unless the client explicitly prioritizes strict fulfillment over reach.';
    } else if (clampedPostRate >= 10) {
      warning = `Moderate AI-search post-rate filter retains ${survivingCreators.toLocaleString()} of ${startingPool.toLocaleString()} creators (${dropPercent}% cut).`;
      recommendation =
        'Balanced precise-mode settings: keep GMV as a sort key rather than a floor and expand with 3–5 identity+occasion keyword variants.';
    } else {
      recommendation =
        'Maximum niche recall on AI search (60%+ fitness bio match). Pair with post_rate >= 10% if you want a light fulfillment floor without collapsing volume.';
    }

    return {
      surface,
      startingPool,
      survivingCreators,
      dropPercent,
      warning,
      recommendation,
    };
  }

  // Browse mode ("Sports & Outdoor + Health", GMV populated on ~99% of rows)
  const startingPool = 17_378;
  const gmvFactor =
    clampedGmv <= 2000 ? 1 : Math.pow(2000 / clampedGmv, 0.72);
  const postRateFactor =
    clampedPostRate <= 0
      ? 1
      : clampedPostRate <= 60
        ? Math.pow(9573 / startingPool, clampedPostRate / 60)
        : (9573 / startingPool) * Math.pow(0.35, (clampedPostRate - 60) / 40);

  const survivingCreators = Math.max(
    0,
    Math.min(startingPool, Math.round(startingPool * gmvFactor * postRateFactor)),
  );
  const dropPercent = Number(
    (((startingPool - survivingCreators) / startingPool) * 100).toFixed(1),
  );

  return {
    surface,
    startingPool,
    survivingCreators,
    dropPercent,
    warning:
      'Browse mode has GMV populated on ~99% of rows, but category filters have no topical targeting (~10% niche bio match vs ~60–72% on AI search).',
    recommendation:
      'Safe to use GMV >= $2,000 + post_rate >= 60% for bulk reach. Launch in a NEW evergreen filter automation so you never wipe an existing list-backed automation.',
  };
}

// ============================================================================
// Exact Before/After Reproductions of 3 Bugs in reacher-skills-public/scripts
// ============================================================================

/**
 * Bug 1 (Before): Reproduces process_export.py's seg_lower_bound regex `^\$?([\d.]+)(K|M)?`.
 * Because commas are not stripped, "$1,000-$5,000" stops matching at the comma and returns 1.
 */
export function segLowerBoundBuggy(seg: string): number {
  if (!seg) return 0;
  const cleaned = seg.replace(/</g, '0-').replace(/^[$<]+/, '');
  const m = /^\$?([\d.]+)(K|M)?/.exec(cleaned);
  if (!m) return 0;
  let v = Number.parseFloat(m[1]);
  if (Number.isNaN(v)) return 0;
  if (m[2] === 'K') v *= 1000;
  else if (m[2] === 'M') v *= 1_000_000;
  return v;
}

/**
 * Bug 1 (After): Strips commas cleanly and handles "<$100", "$1,000-$5,000", "$2.5K", "$1.9M".
 */
export function segLowerBoundFixed(seg: string): number {
  const trimmed = seg.trim();
  if (!trimmed) return 0;
  if (trimmed.startsWith('<')) return 0;
  const normalized = trimmed.replace(/,/g, '').replace(/^\$\s*/, '');
  const m = /^([\d.]+)\s*(K|M)?/i.exec(normalized);
  if (!m) return 0;
  let v = Number.parseFloat(m[1]);
  if (Number.isNaN(v)) return 0;
  const unit = m[2]?.toUpperCase();
  if (unit === 'K') v *= 1000;
  else if (unit === 'M') v *= 1_000_000;
  return v;
}

function evaluateRouteDecision(
  ranked: RankedSegmentMatch[],
  minCoverage: number,
  minMargin: number,
): RouteDecisionResult {
  if (ranked.length === 0) {
    return {
      verdict: 'ASK',
      reason: 'no candidate automations supplied',
      proposedAutomationId: null,
      proposedListId: null,
      margin: null,
      ranked,
    };
  }

  const top = ranked[0];
  const runner: Pick<RankedSegmentMatch, 'coverage' | 'name'> =
    ranked.length > 1 ? ranked[1] : { coverage: 0, name: '-' };

  if (top.coverage < minCoverage) {
    return {
      verdict: 'ASK',
      reason: `no segment explains >=${Math.round(minCoverage * 100)}% of the batch (best ${Math.round(top.coverage * 100)}%)`,
      proposedAutomationId: null,
      proposedListId: null,
      margin:
        top.coverage > 0
          ? (top.coverage - runner.coverage) / top.coverage
          : null,
      ranked,
    };
  }

  const margin =
    runner.coverage > 0 ? (top.coverage - runner.coverage) / top.coverage : 1;

  if (runner.coverage > 0 && margin < minMargin) {
    return {
      verdict: 'ASK',
      reason: `${top.name} ${Math.round(top.coverage * 100)}% vs ${runner.name} ${Math.round(runner.coverage * 100)}% (margin ${Math.round(margin * 100)}% < ${Math.round(minMargin * 100)}%)`,
      proposedAutomationId: null,
      proposedListId: null,
      margin,
      ranked,
    };
  }

  return {
    verdict: 'PROPOSE',
    reason: `${top.name} ${Math.round(top.coverage * 100)}% vs next ${Math.round(runner.coverage * 100)}%`,
    proposedAutomationId: top.automation_id,
    proposedListId: top.list_id,
    margin,
    ranked,
  };
}

/**
 * Bug 2 (Before): Reproduces route_to_automation.py's exact case- and `#`-sensitive set match.
 * Passing "#Fitness" or "Fitness" against segment tag "fitness" yields 0% coverage.
 */
export function routeToAutomationBuggy(
  batchTags: string[],
  segments: Record<string, RoutingSegment>,
  minCoverage = 0.3,
  minMargin = 0.5,
): RouteDecisionResult {
  const bt = new Set(batchTags.map((t) => t.trim()).filter(Boolean));
  const ranked: RankedSegmentMatch[] = Object.entries(segments).map(
    ([aid, seg]) => {
      const segSet = new Set(seg.community ?? []);
      const hits = Array.from(bt)
        .filter((t) => segSet.has(t))
        .sort();
      return {
        automation_id: aid,
        name: seg.name || aid,
        list_id: seg.list_id,
        coverage: bt.size > 0 ? hits.length / bt.size : 0,
        matched_tags: hits,
      };
    },
  );

  ranked.sort(
    (a, b) =>
      b.coverage - a.coverage || a.automation_id.localeCompare(b.automation_id),
  );
  return evaluateRouteDecision(ranked, minCoverage, minMargin);
}

function normalizeTag(tag: string): string {
  return tag.trim().toLowerCase().replace(/^#+/, '');
}

/**
 * Bug 2 (After): Normalizes trim + lowercase + leading `#` on both batch tags and segment tags
 * while preserving the exact Coverage >= 30% and relative Margin >= 50% safety gates.
 */
export function routeToAutomationFixed(
  batchTags: string[],
  segments: Record<string, RoutingSegment>,
  minCoverage = 0.3,
  minMargin = 0.5,
): RouteDecisionResult {
  const bt = new Set(batchTags.map(normalizeTag).filter(Boolean));
  const ranked: RankedSegmentMatch[] = Object.entries(segments).map(
    ([aid, seg]) => {
      const segSet = new Set(
        (seg.community ?? []).map(normalizeTag).filter(Boolean),
      );
      const hits = Array.from(bt)
        .filter((t) => segSet.has(t))
        .sort();
      return {
        automation_id: aid,
        name: seg.name || aid,
        list_id: seg.list_id,
        coverage: bt.size > 0 ? hits.length / bt.size : 0,
        matched_tags: hits,
      };
    },
  );

  ranked.sort(
    (a, b) =>
      b.coverage - a.coverage || a.automation_id.localeCompare(b.automation_id),
  );
  return evaluateRouteDecision(ranked, minCoverage, minMargin);
}

function runFinalizeLists(
  rows: FinalizeListRow[],
  exclusions: string[],
  normalizeHandle: (h: string) => string,
  precedence: string[] = DEFAULT_METHOD_PRECEDENCE,
): FinalizeListsResult {
  const exclSet = new Set(exclusions.map(normalizeHandle).filter(Boolean));
  const grouped = new Map<string, FinalizeListRow[]>();

  for (const row of rows) {
    const bucket = grouped.get(row.method) ?? [];
    bucket.push(row);
    grouped.set(row.method, bucket);
  }

  const presentMethods = Array.from(grouped.keys());
  const orderedMethods = [
    ...precedence.filter((m) => grouped.has(m)),
    ...presentMethods.filter((m) => !precedence.includes(m)).sort(),
  ];

  const seen = new Set<string>();
  const kept: FinalizeListRow[] = [];
  const byMethod: Record<string, FinalizeListRow[]> = {};
  let removedExcluded = 0;
  let removedDupes = 0;

  for (const method of orderedMethods) {
    const methodRows = grouped.get(method) ?? [];
    const methodKept: FinalizeListRow[] = [];
    for (const row of methodRows) {
      const normalized = normalizeHandle(row.handle ?? '');
      if (!normalized) continue;
      if (exclSet.has(normalized)) {
        removedExcluded += 1;
        continue;
      }
      if (seen.has(normalized)) {
        removedDupes += 1;
        continue;
      }
      seen.add(normalized);
      kept.push(row);
      methodKept.push(row);
    }
    if (methodKept.length > 0) {
      byMethod[method] = methodKept;
    }
  }

  return {
    kept,
    removedExcluded,
    removedDupes,
    byMethod,
  };
}

/**
 * Bug 3 (Before): Reproduces finalize_lists.py's missing `@` strip.
 * "@creator1" fails to match "creator1" in both exclusions and cross-method deduplication.
 */
export function finalizeListsBuggy(
  rows: FinalizeListRow[],
  exclusions: string[],
  precedence: string[] = DEFAULT_METHOD_PRECEDENCE,
): FinalizeListsResult {
  return runFinalizeLists(
    rows,
    exclusions,
    (h) => h.trim().toLowerCase(),
    precedence,
  );
}

/**
 * Bug 3 (After): Normalizes handles via trim().toLowerCase().replace(/^@+/, '')
 * for both exclusion matching and cross-method deduplication.
 */
export function finalizeListsFixed(
  rows: FinalizeListRow[],
  exclusions: string[],
  precedence: string[] = DEFAULT_METHOD_PRECEDENCE,
): FinalizeListsResult {
  return runFinalizeLists(
    rows,
    exclusions,
    (h) => h.trim().toLowerCase().replace(/^@+/, ''),
    precedence,
  );
}

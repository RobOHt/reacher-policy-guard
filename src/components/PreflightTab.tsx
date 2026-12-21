import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Filter,
  Layers,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Wrench,
  XCircle,
} from 'lucide-react';
import type {
  ExistingAutomationContext,
  PreflightCheck,
  TargetCollabPayload,
} from '../types';
import {
  SAMPLE_AUTOMATION_HEALTH,
  SAMPLE_FINALIZE_EXCLUSIONS,
  SAMPLE_FINALIZE_ROWS,
  SAMPLE_GMV_SEGMENTS,
  SAMPLE_HEALTH_REFERENCE_DATE,
  SAMPLE_REPORTED_AGGREGATE_REACHED,
  SAMPLE_ROUTING_SCENARIOS,
  SAMPLE_ROUTING_SEGMENTS,
  TARGET_COLLAB_PRESETS,
  type TargetCollabPreset,
} from '../data/preflightPresets';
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
  type FinalizeListRow,
} from '../engine/preflightEngine';

type SubView = 'validator' | 'health-cliff' | 'skills-bugs';

const DEFAULT_FILTER_PAYLOAD: Record<string, unknown> = {
  product_categories: ['Sports & Outdoor', 'Health'],
  gmv: { min: 2000 },
  post_rate: { min: 60 },
};

const QUICK_ROUTING_SCENARIOS = [
  {
    id: 'fitness-hashtag-prompt',
    label: '#Fitness, Protein, Gym, Workouts (Bug #2)',
    description:
      'Exact mixed-case + leading "#" batch: upstream route_to_automation.py gets 0% coverage (ASK), while normalized matching proposes Fitness Segment (50% vs 0%).',
    tagsText: '#Fitness, Protein, Gym, Workouts',
  },
  ...SAMPLE_ROUTING_SCENARIOS.map((s) => ({
    id: s.id,
    label: s.label,
    description: s.description,
    tagsText: s.batchTags.join(', '),
  })),
];

const FITMOM_DEMO_ROWS: FinalizeListRow[] = [
  { handle: '@fitmom_sarah', method: 'keyword' },
  { handle: 'fitmom_sarah', method: 'lookalike' },
  ...SAMPLE_FINALIZE_ROWS,
];

function clonePayload(payload: TargetCollabPayload): TargetCollabPayload {
  return {
    ...payload,
    creators_to_include: {
      lists_selected: payload.creators_to_include.lists_selected
        ? [...payload.creators_to_include.lists_selected]
        : undefined,
      list_upload: payload.creators_to_include.list_upload
        ? [...payload.creators_to_include.list_upload]
        : undefined,
      filters: payload.creators_to_include.filters
        ? { ...payload.creators_to_include.filters }
        : undefined,
      crm_group_id: payload.creators_to_include.crm_group_id,
    },
    creators_to_exclude: { ...payload.creators_to_exclude },
    schedule: { ...payload.schedule },
    target_collab: {
      ...payload.target_collab,
      products: payload.target_collab.products.map((p) => ({ ...p })),
      sample_policy: { ...payload.target_collab.sample_policy },
      support_contact: payload.target_collab.support_contact
        ? { ...payload.target_collab.support_contact }
        : undefined,
    },
    extra_unknown_fields: payload.extra_unknown_fields
      ? { ...payload.extra_unknown_fields }
      : undefined,
  };
}

function cloneExisting(
  existing?: ExistingAutomationContext,
): ExistingAutomationContext | undefined {
  if (!existing) return undefined;
  return {
    ...existing,
    attached_lists: [...existing.attached_lists],
  };
}

function formatDrainDuration(days: number): string {
  if (days > 365) {
    return `${days.toLocaleString()} days (${(days / 365).toFixed(2)} years)`;
  }
  return `${days.toLocaleString()} days`;
}

function hasActiveFilters(payload: TargetCollabPayload): boolean {
  return Boolean(
    payload.creators_to_include.filters &&
      Object.keys(payload.creators_to_include.filters).length > 0,
  );
}

function severityOrder(severity: PreflightCheck['severity']): number {
  if (severity === 'error') return 0;
  if (severity === 'warning') return 1;
  return 2;
}

export function PreflightTab() {
  const [subView, setSubView] = useState<SubView>('validator');

  // --- Sub-view A state: POST /automations/target-collab Payload Validator ---
  const initialPreset = TARGET_COLLAB_PRESETS[0];
  const [selectedPresetId, setSelectedPresetId] = useState<string>(initialPreset.id);
  const [payload, setPayload] = useState<TargetCollabPayload>(() =>
    clonePayload(initialPreset.payload),
  );
  const [existing, setExisting] = useState<ExistingAutomationContext | undefined>(() =>
    cloneExisting(initialPreset.existing),
  );
  const [commissionText, setCommissionText] = useState<string>(
    String(initialPreset.payload.target_collab.products[0]?.commission_rate ?? 0.2),
  );

  // --- Sub-view B state: AI Search vs Browse Cliff Simulator ---
  const [cliffSurface, setCliffSurface] = useState<'ai_search' | 'browse'>('ai_search');
  const [minPostRate, setMinPostRate] = useState<number>(60);
  const [minGmv, setMinGmv] = useState<number>(2000);

  // --- Sub-view C state: reacher-skills-public 3 Script Fixes ---
  const [gmvInput, setGmvInput] = useState<string>('$1,000-$5,000');
  const [activeRoutingScenarioId, setActiveRoutingScenarioId] = useState<string>(
    'fitness-hashtag-prompt',
  );
  const [routingTagsInput, setRoutingTagsInput] = useState<string>(
    '#Fitness, Protein, Gym, Workouts',
  );
  const [excludeFitmomSarah, setExcludeFitmomSarah] = useState<boolean>(true);

  const loadPreset = (preset: TargetCollabPreset) => {
    const cloned = clonePayload(preset.payload);
    setSelectedPresetId(preset.id);
    setPayload(cloned);
    setExisting(cloneExisting(preset.existing));
    setCommissionText(
      String(cloned.target_collab.products[0]?.commission_rate ?? 0.2),
    );
  };

  const preflightReport = useMemo(
    () => validateTargetCollabPayload(payload, existing),
    [payload, existing],
  );

  const sortedChecks = useMemo(
    () =>
      [...preflightReport.checks].sort(
        (a, b) => severityOrder(a.severity) - severityOrder(b.severity),
      ),
    [preflightReport.checks],
  );

  const healthReport = useMemo(
    () =>
      classifyAutomationHealth(
        SAMPLE_AUTOMATION_HEALTH,
        SAMPLE_REPORTED_AGGREGATE_REACHED,
        SAMPLE_HEALTH_REFERENCE_DATE,
      ),
    [],
  );

  const cliffResult = useMemo(
    () => simulateAiSearchCliff(cliffSurface, minPostRate, minGmv),
    [cliffSurface, minPostRate, minGmv],
  );

  const oppositeCliffResult = useMemo(
    () =>
      simulateAiSearchCliff(
        cliffSurface === 'ai_search' ? 'browse' : 'ai_search',
        minPostRate,
        minGmv,
      ),
    [cliffSurface, minPostRate, minGmv],
  );

  const gmvBuggyVal = useMemo(() => segLowerBoundBuggy(gmvInput), [gmvInput]);
  const gmvFixedVal = useMemo(() => segLowerBoundFixed(gmvInput), [gmvInput]);

  const parsedRoutingTags = useMemo(
    () =>
      routingTagsInput
        .split(/[,\n]+/)
        .map((t) => t.trim())
        .filter(Boolean),
    [routingTagsInput],
  );

  const routingBuggy = useMemo(
    () => routeToAutomationBuggy(parsedRoutingTags, SAMPLE_ROUTING_SEGMENTS),
    [parsedRoutingTags],
  );
  const routingFixed = useMemo(
    () => routeToAutomationFixed(parsedRoutingTags, SAMPLE_ROUTING_SEGMENTS),
    [parsedRoutingTags],
  );

  const finalizeExclusions = useMemo(
    () =>
      excludeFitmomSarah
        ? ['fitmom_sarah', ...SAMPLE_FINALIZE_EXCLUSIONS]
        : [...SAMPLE_FINALIZE_EXCLUSIONS],
    [excludeFitmomSarah],
  );

  const finalizeBuggy = useMemo(
    () => finalizeListsBuggy(FITMOM_DEMO_ROWS, finalizeExclusions),
    [finalizeExclusions],
  );
  const finalizeFixed = useMemo(
    () => finalizeListsFixed(FITMOM_DEMO_ROWS, finalizeExclusions),
    [finalizeExclusions],
  );

  const uniformDailyCap = payload.schedule.Monday_maxCreators;
  const avgDailyCap = Math.round(
    (payload.schedule.Monday_maxCreators +
      payload.schedule.Tuesday_maxCreators +
      payload.schedule.Wednesday_maxCreators +
      payload.schedule.Thursday_maxCreators +
      payload.schedule.Friday_maxCreators +
      payload.schedule.Saturday_maxCreators +
      payload.schedule.Sunday_maxCreators) /
      7,
  );
  const capsVaryAcrossDays =
    payload.schedule.Tuesday_maxCreators !== uniformDailyCap ||
    payload.schedule.Wednesday_maxCreators !== uniformDailyCap ||
    payload.schedule.Thursday_maxCreators !== uniformDailyCap ||
    payload.schedule.Friday_maxCreators !== uniformDailyCap ||
    payload.schedule.Saturday_maxCreators !== uniformDailyCap ||
    payload.schedule.Sunday_maxCreators !== uniformDailyCap;

  const hasInvalidUuid = preflightReport.checks.some(
    (c) => c.code === 'IDEMPOTENCY_KEY_FORMAT',
  );

  const filtersChecked = hasActiveFilters(payload);

  const updateUniformDailyCap = (value: number) => {
    const safeCap = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
    setPayload((prev) => ({
      ...prev,
      schedule: {
        ...prev.schedule,
        Monday_maxCreators: safeCap,
        Tuesday_maxCreators: safeCap,
        Wednesday_maxCreators: safeCap,
        Thursday_maxCreators: safeCap,
        Friday_maxCreators: safeCap,
        Saturday_maxCreators: safeCap,
        Sunday_maxCreators: safeCap,
      },
    }));
  };

  const updateCommissionRate = (raw: string) => {
    setCommissionText(raw);
    const parsed = Number.parseFloat(raw);
    setPayload((prev) => {
      const products =
        prev.target_collab.products.length > 0
          ? prev.target_collab.products.map((p, idx) =>
              idx === 0
                ? { ...p, commission_rate: Number.isFinite(parsed) ? parsed : Number.NaN }
                : p,
            )
          : [{ product_id: 'prod_default', commission_rate: Number.isFinite(parsed) ? parsed : Number.NaN }];
      return {
        ...prev,
        target_collab: {
          ...prev.target_collab,
          products,
        },
      };
    });
  };

  const toggleFiltersIncluded = (checked: boolean) => {
    setPayload((prev) => {
      if (checked) {
        return {
          ...prev,
          creators_to_include: {
            ...prev.creators_to_include,
            filters: { ...DEFAULT_FILTER_PAYLOAD },
          },
        };
      }
      const nextInclude = { ...prev.creators_to_include };
      delete nextInclude.filters;
      const hasOtherSource =
        (nextInclude.lists_selected && nextInclude.lists_selected.length > 0) ||
        (nextInclude.list_upload && nextInclude.list_upload.length > 0) ||
        Boolean(nextInclude.crm_group_id);
      if (!hasOtherSource && existing && existing.attached_lists.length > 0) {
        nextInclude.lists_selected = [...existing.attached_lists];
      }
      return {
        ...prev,
        creators_to_include: nextInclude,
      };
    });
  };

  const currentPreset =
    TARGET_COLLAB_PRESETS.find((p) => p.id === selectedPresetId) ?? initialPreset;

  const invNameLen = payload.target_collab.invitation_name.length;
  const msgLen = payload.target_collab.message.length;

  return (
    <div className="stack-16">
      <div className="subtabs" role="tablist" aria-label="Target Collab and Skills tools">
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'validator'}
          className={`subtab ${subView === 'validator' ? 'active' : ''}`}
          onClick={() => setSubView('validator')}
        >
          <ShieldCheck size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
          A. POST /automations/target-collab Validator
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'health-cliff'}
          className={`subtab ${subView === 'health-cliff' ? 'active' : ''}`}
          onClick={() => setSubView('health-cliff')}
        >
          <AlertTriangle size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
          B. Health Lie Decoder &amp; AI Search Cliff
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'skills-bugs'}
          className={`subtab ${subView === 'skills-bugs' ? 'active' : ''}`}
          onClick={() => setSubView('skills-bugs')}
        >
          <Wrench size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
          C. reacher-skills-public 3 Script Fixes
        </button>
      </div>

      {/* =================================================================== */}
      {/* SUB-VIEW A: POST /automations/target-collab Payload Validator       */}
      {/* =================================================================== */}
      {subView === 'validator' && (
        <div className="stack-16">
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">
                  <SlidersHorizontal size={16} color="var(--primary)" />
                  Target Collab Preflight Scenarios
                </h2>
                <p className="card-subtitle">
                  Load any of the 5 production scenarios from{' '}
                  <code>automation-creation/SKILL.md</code>, then edit fields live to test
                  hard 422 traps, silent list wipes, 30/day throttling, and Policy Guard blocks.
                </p>
              </div>
              <button
                type="button"
                className="btn sm"
                onClick={() => loadPreset(currentPreset)}
              >
                <RotateCcw size={13} />
                Reset preset
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: 10,
              }}
            >
              {TARGET_COLLAB_PRESETS.map((preset) => {
                const isActive = preset.id === selectedPresetId;
                const badgeTone = preset.badge.startsWith('PASS')
                  ? 'success'
                  : preset.badge.startsWith('WARN')
                    ? 'warn'
                    : 'danger';
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`preset-btn ${isActive ? 'active' : ''}`}
                    onClick={() => loadPreset(preset)}
                  >
                    <div
                      className="row-wrap"
                      style={{ justifyContent: 'space-between', width: '100%' }}
                    >
                      <span style={{ fontWeight: 700, fontSize: 12.5, color: 'var(--ink)' }}>
                        {preset.label}
                      </span>
                    </div>
                    <span className={`pill ${badgeTone}`} style={{ width: 'fit-content', marginTop: 2 }}>
                      {preset.badge}
                    </span>
                    <span style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 3 }}>
                      {preset.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid-asymmetric">
            {/* Left column: Live editable payload form */}
            <div className="card stack-12">
              <div className="card-header" style={{ marginBottom: 4 }}>
                <div>
                  <h3 className="card-title">Live Payload Editor</h3>
                  <p className="card-subtitle">
                    Endpoint: <code>POST /automations/target-collab</code> (creates STOPPED first)
                  </p>
                </div>
                {existing && (
                  <span className="pill primary tabular">
                    Pool: {existing.pool_size.toLocaleString()}
                  </span>
                )}
              </div>

              {existing && (
                <div
                  style={{
                    background: 'var(--surface-subtle)',
                    border: '1px solid var(--border)',
                    borderRadius: 9,
                    padding: '9px 12px',
                    fontSize: 12,
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <strong>Existing automation context:</strong>{' '}
                  <span className="mono">{existing.automation_id}</span> · mode{' '}
                  <span className="pill" style={{ padding: '1px 7px', fontSize: 11 }}>
                    {existing.current_source_type}
                  </span>{' '}
                  · {existing.attached_lists.length} list(s) ·{' '}
                  {existing.uploaded_handles_count} uploaded handle(s) · default support email:{' '}
                  <strong>{existing.shop_has_default_support_contact ? 'yes' : 'no'}</strong>
                </div>
              )}

              {/* invitation_name */}
              <div className="stack-8" style={{ gap: 4 }}>
                <div
                  className="row-wrap"
                  style={{ justifyContent: 'space-between', fontSize: 12.5 }}
                >
                  <label htmlFor="tc-inv-name" style={{ fontWeight: 600 }}>
                    <code>target_collab.invitation_name</code>
                  </label>
                  <span
                    className={`pill tabular ${
                      invNameLen === 0 || invNameLen > 30 ? 'danger' : 'success'
                    }`}
                  >
                    {invNameLen}/30 chars
                  </span>
                </div>
                <input
                  id="tc-inv-name"
                  type="text"
                  className="input"
                  value={payload.target_collab.invitation_name}
                  onChange={(e) =>
                    setPayload((prev) => ({
                      ...prev,
                      target_collab: {
                        ...prev.target_collab,
                        invitation_name: e.target.value,
                      },
                    }))
                  }
                  placeholder="Brand name (1–30 chars)"
                />
              </div>

              {/* commission_rate */}
              <div className="stack-8" style={{ gap: 4 }}>
                <div
                  className="row-wrap"
                  style={{ justifyContent: 'space-between', fontSize: 12.5 }}
                >
                  <label htmlFor="tc-commission" style={{ fontWeight: 600 }}>
                    <code>products[0].commission_rate</code> (0–1 decimal scale)
                  </label>
                  <div className="row-wrap" style={{ gap: 4 }}>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() => updateCommissionRate('0.2')}
                    >
                      Try 0.2 (20%)
                    </button>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() => updateCommissionRate('15')}
                    >
                      Try 15 (422 bug)
                    </button>
                  </div>
                </div>
                <input
                  id="tc-commission"
                  type="number"
                  step="0.01"
                  className="input tabular"
                  value={commissionText}
                  onChange={(e) => updateCommissionRate(e.target.value)}
                  placeholder="e.g. 0.20 (NOT 20)"
                />
              </div>

              {/* Monday..Sunday_maxCreators uniform daily cap */}
              <div className="stack-8" style={{ gap: 6 }}>
                <div
                  className="row-wrap"
                  style={{ justifyContent: 'space-between', fontSize: 12.5 }}
                >
                  <label htmlFor="tc-daily-cap" style={{ fontWeight: 600 }}>
                    <code>Monday..Sunday_maxCreators</code>
                  </label>
                  <div className="row-wrap" style={{ gap: 4 }}>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() => updateUniformDailyCap(30)}
                    >
                      30 (Throttle)
                    </button>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() => updateUniformDailyCap(10000)}
                    >
                      10,000 (SOP)
                    </button>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() => updateUniformDailyCap(12000)}
                    >
                      12,000 (422)
                    </button>
                  </div>
                </div>
                <div className="row-wrap" style={{ gap: 10 }}>
                  <input
                    id="tc-daily-cap-slider"
                    type="range"
                    min={0}
                    max={15000}
                    step={10}
                    value={Math.min(15000, Math.max(0, uniformDailyCap))}
                    onChange={(e) => updateUniformDailyCap(Number(e.target.value))}
                    style={{ flex: 1, minWidth: 160 }}
                    aria-label="Uniform daily creator cap slider"
                  />
                  <input
                    id="tc-daily-cap"
                    type="number"
                    min={0}
                    max={50000}
                    className="input tabular"
                    style={{ width: 112 }}
                    value={uniformDailyCap}
                    onChange={(e) => updateUniformDailyCap(Number(e.target.value))}
                  />
                </div>
                {capsVaryAcrossDays && (
                  <span style={{ fontSize: 11.5, color: 'var(--warn)' }}>
                    Note: Preset starts with Monday={payload.schedule.Monday_maxCreators} and
                    Tue–Sun={payload.schedule.Tuesday_maxCreators}; moving slider sets all 7 days uniformly.
                  </span>
                )}
              </div>

              {/* start_time & end_time */}
              <div className="grid-2" style={{ gap: 10 }}>
                <div className="stack-8" style={{ gap: 4 }}>
                  <label htmlFor="tc-start-time" style={{ fontWeight: 600, fontSize: 12.5 }}>
                    <code>schedule.start_time</code>
                  </label>
                  <input
                    id="tc-start-time"
                    type="text"
                    className="input mono"
                    value={payload.schedule.start_time ?? ''}
                    placeholder="e.g. 09:00 or blank"
                    onChange={(e) =>
                      setPayload((prev) => ({
                        ...prev,
                        schedule: {
                          ...prev.schedule,
                          start_time: e.target.value || undefined,
                        },
                      }))
                    }
                  />
                </div>
                <div className="stack-8" style={{ gap: 4 }}>
                  <label htmlFor="tc-end-time" style={{ fontWeight: 600, fontSize: 12.5 }}>
                    <code>schedule.end_time</code>
                  </label>
                  <input
                    id="tc-end-time"
                    type="text"
                    className="input mono"
                    value={payload.schedule.end_time ?? ''}
                    placeholder="e.g. 21:00 or blank"
                    onChange={(e) =>
                      setPayload((prev) => ({
                        ...prev,
                        schedule: {
                          ...prev.schedule,
                          end_time: e.target.value || undefined,
                        },
                      }))
                    }
                  />
                </div>
              </div>

              {/* support_contact.email */}
              <div className="stack-8" style={{ gap: 4 }}>
                <label htmlFor="tc-support-email" style={{ fontWeight: 600, fontSize: 12.5 }}>
                  <code>target_collab.support_contact.email</code>
                </label>
                <input
                  id="tc-support-email"
                  type="email"
                  className="input"
                  value={payload.target_collab.support_contact?.email ?? ''}
                  placeholder="affiliates@brand.com (required unless shop default is set)"
                  onChange={(e) =>
                    setPayload((prev) => ({
                      ...prev,
                      target_collab: {
                        ...prev.target_collab,
                        support_contact: e.target.value
                          ? { email: e.target.value }
                          : {},
                      },
                    }))
                  }
                />
              </div>

              {/* Destructive filters checkbox */}
              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 9,
                  border: `1px solid ${filtersChecked ? 'var(--danger-border)' : 'var(--border)'}`,
                  background: filtersChecked ? 'var(--danger-soft)' : 'var(--surface-subtle)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={filtersChecked}
                  onChange={(e) => toggleFiltersIncluded(e.target.checked)}
                  style={{ marginTop: 3 }}
                />
                <span style={{ fontSize: 12.5 }}>
                  <strong>Include filters alongside/over existing lists</strong>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 2 }}>
                    Attaches <code>creators_to_include.filters</code> (Sports &amp; Outdoor, GMV
                    &ge;$2k, PR &ge;60%). On list-backed automations, Reacher silently wipes{' '}
                    <code>lists_selected: []</code> and <code>list_upload: []</code> with zero error.
                  </div>
                </span>
              </label>

              {/* message textarea */}
              <div className="stack-8" style={{ gap: 4 }}>
                <div
                  className="row-wrap"
                  style={{ justifyContent: 'space-between', fontSize: 12.5 }}
                >
                  <label htmlFor="tc-message" style={{ fontWeight: 600 }}>
                    <code>target_collab.message</code>
                  </label>
                  <div className="row-wrap" style={{ gap: 6 }}>
                    {preflightReport.policyResult.findings.length > 0 && (
                      <button
                        type="button"
                        className="btn sm primary"
                        onClick={() =>
                          setPayload((prev) => ({
                            ...prev,
                            target_collab: {
                              ...prev.target_collab,
                              message: preflightReport.policyResult.safeRewrite,
                            },
                          }))
                        }
                      >
                        <Sparkles size={12} />
                        Apply Policy Guard rewrite
                      </button>
                    )}
                    <span
                      className={`pill tabular ${
                        msgLen === 0 || msgLen > 500 ? 'danger' : 'success'
                      }`}
                    >
                      {msgLen}/500 chars
                    </span>
                  </div>
                </div>
                <textarea
                  id="tc-message"
                  className="textarea"
                  value={payload.target_collab.message}
                  onChange={(e) =>
                    setPayload((prev) => ({
                      ...prev,
                      target_collab: {
                        ...prev.target_collab,
                        message: e.target.value,
                      },
                    }))
                  }
                />
              </div>

              {hasInvalidUuid && (
                <div
                  className="row-wrap"
                  style={{
                    justifyContent: 'space-between',
                    padding: '8px 11px',
                    borderRadius: 8,
                    background: 'var(--danger-soft)',
                    border: '1px solid var(--danger-border)',
                    fontSize: 12,
                  }}
                >
                  <span>
                    Invalid <code>idempotency_key</code>:{' '}
                    <code>{payload.idempotency_key || '(empty)'}</code>
                  </span>
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() =>
                      setPayload((prev) => ({
                        ...prev,
                        idempotency_key: '550e8400-e29b-41d4-a716-446655440099',
                      }))
                    }
                  >
                    Set valid UUID v4
                  </button>
                </div>
              )}

              {payload.extra_unknown_fields &&
                Object.keys(payload.extra_unknown_fields).length > 0 && (
                  <div
                    className="row-wrap"
                    style={{
                      justifyContent: 'space-between',
                      padding: '8px 11px',
                      borderRadius: 8,
                      background: 'var(--danger-soft)',
                      border: '1px solid var(--danger-border)',
                      fontSize: 12,
                    }}
                  >
                    <span>
                      Preset includes unknown top-level keys:{' '}
                      <code>{Object.keys(payload.extra_unknown_fields).join(', ')}</code>{' '}
                      (<code>extra=&quot;forbid&quot;</code> 422)
                    </span>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() =>
                        setPayload((prev) => ({
                          ...prev,
                          extra_unknown_fields: undefined,
                        }))
                      }
                    >
                      Strip unknown keys
                    </button>
                  </div>
                )}
            </div>

            {/* Right column: Live Verdict & Preflight Checks */}
            <div className="card stack-12">
              <div
                className={`compare-box ${preflightReport.canCreate ? 'guard' : 'baseline'}`}
              >
                <div
                  className="row-wrap"
                  style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}
                >
                  <div>
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        fontSize: 16,
                        fontWeight: 800,
                        color: preflightReport.canCreate ? 'var(--success)' : 'var(--danger)',
                      }}
                    >
                      {preflightReport.canCreate ? (
                        <CheckCircle2 size={20} />
                      ) : (
                        <ShieldAlert size={20} />
                      )}
                      {preflightReport.canCreate
                        ? 'READY TO CREATE (STOPPED)'
                        : 'BLOCKED'}
                    </div>
                    <p
                      style={{
                        margin: '4px 0 0',
                        fontSize: 12.5,
                        color: 'var(--ink-secondary)',
                      }}
                    >
                      {preflightReport.canCreate
                        ? preflightReport.warningCount > 0
                          ? 'Passes all hard 422 and destructive guards, but review warning(s) below before starting outreach.'
                          : 'All 10 API, silent-wipe, schedule, and TikTok Shop Policy Guard checks passed. Safe to POST in STOPPED state.'
                        : `Blocked by ${preflightReport.errorCount} hard error(s). Submitting this payload would fail with 422, wipe creator lists, or breach policy.`}
                    </p>
                  </div>
                  <div className="row-wrap" style={{ gap: 6 }}>
                    <span className="pill danger tabular">
                      {preflightReport.errorCount} errors
                    </span>
                    <span className="pill warn tabular">
                      {preflightReport.warningCount} warnings
                    </span>
                    <span className="pill success tabular">
                      {preflightReport.passCount} passed
                    </span>
                  </div>
                </div>

                {/* Projected drain time telemetry */}
                <div
                  className="row-wrap"
                  style={{
                    marginTop: 12,
                    paddingTop: 10,
                    borderTop: '1px solid rgba(15,23,42,0.08)',
                    justifyContent: 'space-between',
                  }}
                >
                  <div className="row-wrap" style={{ gap: 6, fontSize: 12.5 }}>
                    <Clock size={14} color="var(--ink-muted)" />
                    <span style={{ color: 'var(--ink-secondary)' }}>
                      Projected pool drain time:
                    </span>
                    <strong
                      className="tabular"
                      style={{
                        color:
                          preflightReport.projectedDaysToDrain !== null &&
                          preflightReport.projectedDaysToDrain > 30
                            ? 'var(--danger)'
                            : 'var(--ink)',
                      }}
                    >
                      {preflightReport.projectedDaysToDrain !== null
                        ? formatDrainDuration(preflightReport.projectedDaysToDrain)
                        : 'N/A (cap = 0 or unknown pool)'}
                    </strong>
                  </div>
                  {existing && (
                    <span style={{ fontSize: 12, color: 'var(--ink-muted)' }} className="tabular">
                      {existing.pool_size.toLocaleString()} creators ÷{' '}
                      {avgDailyCap.toLocaleString()}/day
                    </span>
                  )}
                </div>
              </div>

              <div className="stack-8">
                {sortedChecks.map((check) => {
                  const tone =
                    check.severity === 'error'
                      ? 'danger'
                      : check.severity === 'warning'
                        ? 'warn'
                        : 'success';
                  const borderColor =
                    check.severity === 'error'
                      ? 'var(--danger-border)'
                      : check.severity === 'warning'
                        ? 'var(--warn-border)'
                        : 'var(--border)';
                  const bg =
                    check.severity === 'error'
                      ? '#fffafa'
                      : check.severity === 'warning'
                        ? '#fffdf5'
                        : 'var(--surface)';

                  return (
                    <div
                      key={check.id}
                      style={{
                        border: `1px solid ${borderColor}`,
                        background: bg,
                        borderRadius: 10,
                        padding: '10px 12px',
                      }}
                    >
                      <div
                        className="row-wrap"
                        style={{ justifyContent: 'space-between', marginBottom: 4 }}
                      >
                        <div className="row-wrap" style={{ gap: 6 }}>
                          {check.severity === 'error' ? (
                            <XCircle size={15} color="var(--danger)" />
                          ) : check.severity === 'warning' ? (
                            <AlertTriangle size={15} color="var(--warn)" />
                          ) : (
                            <CheckCircle2 size={15} color="var(--success)" />
                          )}
                          <strong style={{ fontSize: 13 }}>{check.title}</strong>
                        </div>
                        <span className={`pill ${tone} mono`} style={{ fontSize: 10.5 }}>
                          {check.code}
                        </span>
                      </div>

                      <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginBottom: 4 }}>
                        Field: <code>{check.field}</code>
                      </div>

                      <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                        {check.detail}
                      </div>

                      {check.fixHint && (
                        <div
                          style={{
                            marginTop: 6,
                            fontSize: 12,
                            color: 'var(--primary)',
                            background: 'var(--primary-soft)',
                            border: '1px solid var(--primary-border)',
                            borderRadius: 6,
                            padding: '5px 8px',
                          }}
                        >
                          <strong>Fix hint:</strong> {check.fixHint}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-VIEW B: Automation Health Lie Decoder & AI Search GMV Cliff     */}
      {/* =================================================================== */}
      {subView === 'health-cliff' && (
        <div className="stack-16">
          {/* Part 1: Health Lie Decoder */}
          <div className="card stack-12">
            <div className="card-header" style={{ marginBottom: 0 }}>
              <div>
                <h2 className="card-title">
                  <ShieldAlert size={16} color="var(--danger)" />
                  Automation Health Lie Decoder
                </h2>
                <p className="card-subtitle">
                  Decodes real automation state strictly from <code>status_message</code>{' '}
                  (reference date <code>{SAMPLE_HEALTH_REFERENCE_DATE}</code>), never trusting{' '}
                  <code>api_status: &quot;Completed&quot;</code> or <code>is_evergreen: false</code> alone.
                </p>
              </div>
              <span className="pill primary tabular">
                Row sum: {healthReport.summedRowReached.toLocaleString()} reached
              </span>
            </div>

            {healthReport.aggregateDiscrepancy && (
              <div
                style={{
                  background: 'var(--danger-soft)',
                  border: '1px solid var(--danger-border)',
                  borderRadius: 10,
                  padding: '12px 14px',
                  color: '#991b1b',
                }}
              >
                <div className="row-wrap" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <AlertTriangle size={16} />
                    BROKEN WINDOWED AGGREGATE DETECTED
                  </strong>
                  <span className="pill danger tabular">
                    API aggregate: {SAMPLE_REPORTED_AGGREGATE_REACHED.toLocaleString()} vs Row sum:{' '}
                    {healthReport.summedRowReached.toLocaleString()}
                  </span>
                </div>
                <div style={{ fontSize: 12.5 }}>{healthReport.aggregateNote}</div>
              </div>
            )}

            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Automation</th>
                    <th>Raw API Fields</th>
                    <th>Ground-Truth Status (from status_message)</th>
                    <th>Window Reached</th>
                    <th>Runway / Cadence</th>
                  </tr>
                </thead>
                <tbody>
                  {healthReport.items.map((item) => {
                    const statePillClass =
                      item.realState === 'live'
                        ? 'success'
                        : item.realState === 'expired_cleanup'
                          ? 'danger'
                          : 'warn';

                    return (
                      <tr key={item.row.automation_id}>
                        <td>
                          <div style={{ fontWeight: 700, color: 'var(--ink)' }}>
                            {item.row.name}
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                            <code>{item.row.automation_id}</code> · {item.row.type} · created{' '}
                            <span className="tabular">{item.row.created_at}</span>
                          </div>
                        </td>
                        <td>
                          <div className="stack-8" style={{ gap: 4 }}>
                            <span
                              className={`pill mono ${item.discrepancyNote ? 'danger' : ''}`}
                              style={{ width: 'fit-content', fontSize: 11 }}
                            >
                              status: &quot;{item.row.api_status}&quot;
                            </span>
                            <span
                              className={`pill mono ${item.discrepancyNote ? 'warn' : ''}`}
                              style={{ width: 'fit-content', fontSize: 11 }}
                            >
                              is_evergreen: {String(item.row.is_evergreen)}
                            </span>
                            {item.discrepancyNote && (
                              <span
                                className="pill danger"
                                style={{ width: 'fit-content', fontSize: 10.5 }}
                              >
                                API LIED ABOUT LIVE STATE
                              </span>
                            )}
                          </div>
                        </td>
                        <td style={{ maxWidth: 360 }}>
                          <div className="stack-8" style={{ gap: 5 }}>
                            <span
                              className={`pill ${statePillClass}`}
                              style={{ width: 'fit-content' }}
                            >
                              {item.label}
                            </span>
                            <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                              &ldquo;{item.row.status_message}&rdquo;
                            </div>
                            {item.discrepancyNote && (
                              <div
                                style={{
                                  fontSize: 11.5,
                                  color: '#991b1b',
                                  background: 'var(--danger-soft)',
                                  border: '1px solid var(--danger-border)',
                                  borderRadius: 6,
                                  padding: '5px 8px',
                                }}
                              >
                                {item.discrepancyNote}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="tabular" style={{ fontWeight: 700 }}>
                          {item.row.creators_reached_window.toLocaleString()}
                        </td>
                        <td>
                          <div className="stack-8" style={{ gap: 4 }}>
                            {item.runwayDays !== null ? (
                              <>
                                <span
                                  className={`pill tabular ${
                                    item.runwayWarning ? 'danger' : 'success'
                                  }`}
                                  style={{ width: 'fit-content' }}
                                >
                                  {item.runwayWarning ? '⚠ ' : ''}
                                  {item.runwayDays}d runway
                                  {item.runwayWarning ? ' (<=3d alert)' : ''}
                                </span>
                                <span
                                  className="tabular"
                                  style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}
                                >
                                  {item.row.creators_remaining.toLocaleString()} left @{' '}
                                  {item.row.daily_cap.toLocaleString()}/day
                                </span>
                              </>
                            ) : item.cleanupStaleDays !== null ? (
                              <>
                                <span
                                  className={`pill tabular ${
                                    item.cleanupStaleDays > 30 ? 'danger' : 'warn'
                                  }`}
                                  style={{ width: 'fit-content' }}
                                >
                                  {item.cleanupStaleDays}d stale (&gt;30d one-shot)
                                </span>
                                <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                                  One-shot TC Cleanup never recurs; create a fresh cleanup run.
                                </span>
                              </>
                            ) : (
                              <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                                Paused ({item.row.creators_remaining.toLocaleString()} remaining)
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Part 2: AI Search vs Browse GMV-Floor Cliff Simulator */}
          <div className="card stack-12">
            <div className="card-header" style={{ marginBottom: 0 }}>
              <div>
                <h2 className="card-title">
                  <Filter size={16} color="var(--primary)" />
                  AI Search vs Browse GMV-Floor Cliff Simulator
                </h2>
                <p className="card-subtitle">
                  Reproduces Jerry Qian&apos;s measured &ldquo;fitness&rdquo; pool collapse: 90.2%
                  of AI Search rows have <code>gmv === 0</code> despite real post rates, collapsing{' '}
                  <strong>10,781 &rarr; 37 creators</strong> when Browse filters are blindly copied.
                </p>
              </div>
              <div className="row-wrap">
                <button
                  type="button"
                  className={`btn sm ${cliffSurface === 'ai_search' ? 'primary' : ''}`}
                  onClick={() => setCliffSurface('ai_search')}
                >
                  AI Search (10,781 pool)
                </button>
                <button
                  type="button"
                  className={`btn sm ${cliffSurface === 'browse' ? 'primary' : ''}`}
                  onClick={() => setCliffSurface('browse')}
                >
                  Browse Mode (17,378 pool)
                </button>
              </div>
            </div>

            <div className="row-wrap">
              <span style={{ fontSize: 12, color: 'var(--ink-muted)', fontWeight: 600 }}>
                Quick scenarios:
              </span>
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  setCliffSurface('ai_search');
                  setMinPostRate(60);
                  setMinGmv(2000);
                }}
              >
                Jerry&apos;s Collapse (10,781 &rarr; 37)
              </button>
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  setCliffSurface('ai_search');
                  setMinPostRate(10);
                  setMinGmv(0);
                }}
              >
                Safe AI Search (PR 10%, $0 GMV)
              </button>
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  setCliffSurface('browse');
                  setMinPostRate(60);
                  setMinGmv(2000);
                }}
              >
                Safe Browse Bulk (PR 60%, $2k GMV)
              </button>
            </div>

            <div className="grid-2">
              <div className="stack-12">
                <div
                  style={{
                    background: 'var(--surface-subtle)',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    padding: 14,
                  }}
                  className="stack-12"
                >
                  <div className="stack-8" style={{ gap: 4 }}>
                    <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                      <label htmlFor="cliff-pr" style={{ fontWeight: 600, fontSize: 13 }}>
                        Minimum Post Rate (<code>minPostRate</code>)
                      </label>
                      <span className="pill primary tabular">{minPostRate}%</span>
                    </div>
                    <input
                      id="cliff-pr"
                      type="range"
                      min={0}
                      max={80}
                      step={1}
                      value={minPostRate}
                      onChange={(e) => setMinPostRate(Number(e.target.value))}
                    />
                    <div
                      className="row-wrap"
                      style={{ justifyContent: 'space-between', fontSize: 11, color: 'var(--ink-muted)' }}
                    >
                      <span>0%</span>
                      <span>10% (AI Search SOP)</span>
                      <span>60% (Browse SOP)</span>
                      <span>80%</span>
                    </div>
                  </div>

                  <div className="stack-8" style={{ gap: 4 }}>
                    <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                      <label htmlFor="cliff-gmv" style={{ fontWeight: 600, fontSize: 13 }}>
                        Minimum 30d GMV Floor (<code>minGmv</code>)
                      </label>
                      <span
                        className={`pill tabular ${
                          cliffSurface === 'ai_search' && minGmv > 0 ? 'danger' : 'primary'
                        }`}
                      >
                        ${minGmv.toLocaleString()}
                      </span>
                    </div>
                    <input
                      id="cliff-gmv"
                      type="range"
                      min={0}
                      max={5000}
                      step={100}
                      value={minGmv}
                      onChange={(e) => setMinGmv(Number(e.target.value))}
                    />
                    <div
                      className="row-wrap"
                      style={{ justifyContent: 'space-between', fontSize: 11, color: 'var(--ink-muted)' }}
                    >
                      <span>$0 (No GMV floor)</span>
                      <span>$2,000 (Cliff point)</span>
                      <span>$5,000</span>
                    </div>
                  </div>
                </div>

                {/* Comparison reference against opposite surface */}
                <div
                  style={{
                    fontSize: 12.5,
                    color: 'var(--ink-secondary)',
                    background: 'var(--surface-subtle)',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    padding: '10px 12px',
                  }}
                >
                  <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                    <span>
                      Same filters on{' '}
                      <strong>
                        {cliffSurface === 'ai_search' ? 'Browse Mode' : 'AI Search'}
                      </strong>
                      :
                    </span>
                    <span className="pill tabular">
                      {oppositeCliffResult.survivingCreators.toLocaleString()} /{' '}
                      {oppositeCliffResult.startingPool.toLocaleString()} (
                      {oppositeCliffResult.dropPercent}% drop)
                    </span>
                  </div>
                </div>
              </div>

              <div
                className={`compare-box ${
                  cliffSurface === 'ai_search' && (minGmv > 0 || minPostRate >= 60)
                    ? 'baseline'
                    : 'guard'
                } stack-12`}
              >
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--ink-muted)', fontWeight: 600 }}>
                      STARTING POOL
                    </div>
                    <div className="tabular" style={{ fontSize: 20, fontWeight: 800 }}>
                      {cliffResult.startingPool.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--ink-muted)', fontWeight: 600 }}>
                      SURVIVING
                    </div>
                    <div
                      className="tabular"
                      style={{
                        fontSize: 20,
                        fontWeight: 800,
                        color:
                          cliffResult.dropPercent >= 90
                            ? 'var(--danger)'
                            : cliffResult.dropPercent >= 70
                              ? 'var(--warn)'
                              : 'var(--success)',
                      }}
                    >
                      {cliffResult.survivingCreators.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--ink-muted)', fontWeight: 600 }}>
                      POOL DROP
                    </div>
                    <div
                      className="tabular"
                      style={{
                        fontSize: 20,
                        fontWeight: 800,
                        color: cliffResult.dropPercent >= 90 ? 'var(--danger)' : 'var(--ink)',
                      }}
                    >
                      -{cliffResult.dropPercent}%
                    </div>
                  </div>
                </div>

                {/* Survival bar */}
                <div>
                  <div
                    style={{
                      height: 10,
                      borderRadius: 999,
                      background: 'rgba(15,23,42,0.08)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        height: '100%',
                        width: `${Math.max(
                          1,
                          (cliffResult.survivingCreators / cliffResult.startingPool) * 100,
                        )}%`,
                        background:
                          cliffResult.dropPercent >= 90
                            ? 'var(--danger)'
                            : cliffResult.dropPercent >= 70
                              ? 'var(--warn)'
                              : 'var(--success)',
                        transition: 'width 0.16s ease',
                      }}
                    />
                  </div>
                  <div
                    className="tabular"
                    style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 4 }}
                  >
                    Retained {(100 - cliffResult.dropPercent).toFixed(1)}% of{' '}
                    {cliffSurface === 'ai_search' ? 'AI Search' : 'Browse'} creator pool
                  </div>
                </div>

                {cliffResult.warning && (
                  <div style={{ fontSize: 12.5, color: 'var(--ink)' }}>
                    <strong>Warning:</strong> {cliffResult.warning}
                  </div>
                )}

                <div
                  style={{
                    fontSize: 12.5,
                    color: 'var(--primary)',
                    background: 'var(--primary-soft)',
                    border: '1px solid var(--primary-border)',
                    borderRadius: 8,
                    padding: '8px 10px',
                  }}
                >
                  <strong>SOP Recommendation:</strong> {cliffResult.recommendation}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-VIEW C: reacher-skills-public 3 Live Script Bug Fixes           */}
      {/* =================================================================== */}
      {subView === 'skills-bugs' && (
        <div className="stack-16">
          {/* Script Fix 1: process_export.py */}
          <div className="card stack-12">
            <div className="card-header" style={{ marginBottom: 0 }}>
              <div>
                <h2 className="card-title">
                  <Wrench size={16} color="var(--primary)" />
                  1. <code>process_export.py</code> — <code>seg_lower_bound()</code> Comma Truncation
                </h2>
                <p className="card-subtitle">
                  Upstream regex <code>^\$?([\d.]+)(K|M)?</code> does not strip commas, so{' '}
                  <code>&quot;$1,000-$5,000&quot;</code> parses as <strong>$1</strong> instead of{' '}
                  <strong>$1,000</strong> and silently corrupts GMV sorting.
                </p>
              </div>
              <span className="pill danger">Bug #1 · CSV Sort Corruption</span>
            </div>

            <div className="row-wrap">
              <label htmlFor="gmv-seg-input" style={{ fontWeight: 600, fontSize: 12.5 }}>
                GMV segment string:
              </label>
              <input
                id="gmv-seg-input"
                type="text"
                className="input mono"
                style={{ width: 220 }}
                value={gmvInput}
                onChange={(e) => setGmvInput(e.target.value)}
              />
              <div className="row-wrap" style={{ gap: 6 }}>
                {SAMPLE_GMV_SEGMENTS.map((seg) => (
                  <button
                    key={seg}
                    type="button"
                    className={`btn sm mono ${gmvInput === seg ? 'primary' : ''}`}
                    onClick={() => setGmvInput(seg)}
                  >
                    {seg}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid-2">
              <div className="compare-box baseline stack-8">
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <strong style={{ color: 'var(--danger)' }}>
                    Upstream Buggy (<code>segLowerBoundBuggy</code>)
                  </strong>
                  <span
                    className={`pill tabular ${
                      gmvBuggyVal !== gmvFixedVal ? 'danger' : 'success'
                    }`}
                  >
                    {gmvBuggyVal !== gmvFixedVal ? 'WRONG' : 'MATCHES'}
                  </span>
                </div>
                <div className="tabular mono" style={{ fontSize: 24, fontWeight: 800 }}>
                  ${gmvBuggyVal.toLocaleString()}
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                  Regex stops at first comma in <code>{gmvInput || '(empty)'}</code>.
                </div>
              </div>

              <div className="compare-box guard stack-8">
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <strong style={{ color: 'var(--success)' }}>
                    Fixed (<code>segLowerBoundFixed</code>)
                  </strong>
                  <span className="pill success">CORRECT</span>
                </div>
                <div className="tabular mono" style={{ fontSize: 24, fontWeight: 800 }}>
                  ${gmvFixedVal.toLocaleString()}
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                  Strips commas cleanly and handles <code>&lt;$100</code>, <code>K</code>, and{' '}
                  <code>M</code> suffixes.
                </div>
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Segment Token</th>
                    <th>Buggy Output</th>
                    <th>Fixed Output</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {SAMPLE_GMV_SEGMENTS.map((seg) => {
                    const b = segLowerBoundBuggy(seg);
                    const f = segLowerBoundFixed(seg);
                    const broken = b !== f;
                    return (
                      <tr key={seg}>
                        <td className="mono">{seg}</td>
                        <td className="tabular mono" style={{ color: broken ? 'var(--danger)' : undefined }}>
                          ${b.toLocaleString()}
                        </td>
                        <td className="tabular mono" style={{ fontWeight: 700 }}>
                          ${f.toLocaleString()}
                        </td>
                        <td>
                          <span className={`pill ${broken ? 'danger' : 'success'}`}>
                            {broken ? 'Truncated at comma' : 'OK'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Script Fix 2: route_to_automation.py */}
          <div className="card stack-12">
            <div className="card-header" style={{ marginBottom: 0 }}>
              <div>
                <h2 className="card-title">
                  <Layers size={16} color="var(--primary)" />
                  2. <code>route_to_automation.py</code> — Case / <code>#</code> Normalization &amp; Margin Gate
                </h2>
                <p className="card-subtitle">
                  Fixes exact-case / leading-<code>#</code> mismatches (0% false <code>ASK</code>)
                  while preserving Jerry&apos;s exact <code>&ge;30%</code> coverage and{' '}
                  <code>&ge;50%</code> relative margin safety gate (Family 63% vs Food 50% &rarr;{' '}
                  <code>ASK</code>).
                </p>
              </div>
              <span className="pill danger">Bug #2 · Routing Miss</span>
            </div>

            <div className="row-wrap">
              {QUICK_ROUTING_SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  className={`btn sm ${activeRoutingScenarioId === sc.id ? 'primary' : ''}`}
                  onClick={() => {
                    setActiveRoutingScenarioId(sc.id);
                    setRoutingTagsInput(sc.tagsText);
                  }}
                >
                  {sc.label}
                </button>
              ))}
            </div>

            <div className="stack-8" style={{ gap: 4 }}>
              <label htmlFor="routing-tags-input" style={{ fontWeight: 600, fontSize: 12.5 }}>
                Batch tags (comma-separated):
              </label>
              <input
                id="routing-tags-input"
                type="text"
                className="input mono"
                value={routingTagsInput}
                onChange={(e) => {
                  setActiveRoutingScenarioId('custom');
                  setRoutingTagsInput(e.target.value);
                }}
              />
              {QUICK_ROUTING_SCENARIOS.find((s) => s.id === activeRoutingScenarioId) && (
                <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  {
                    QUICK_ROUTING_SCENARIOS.find((s) => s.id === activeRoutingScenarioId)
                      ?.description
                  }
                </div>
              )}
            </div>

            <div className="grid-2">
              {[
                {
                  label: 'Upstream Buggy (routeToAutomationBuggy)',
                  res: routingBuggy,
                  boxClass: 'baseline',
                },
                {
                  label: 'Fixed (routeToAutomationFixed)',
                  res: routingFixed,
                  boxClass: 'guard',
                },
              ].map((col) => (
                <div key={col.label} className={`compare-box ${col.boxClass} stack-8`}>
                  <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                    <strong style={{ fontSize: 13 }}>{col.label}</strong>
                    <span
                      className={`pill ${col.res.verdict === 'PROPOSE' ? 'success' : 'warn'}`}
                    >
                      {col.res.verdict}
                    </span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                    <strong>Reason:</strong> {col.res.reason}
                  </div>
                  {col.res.proposedListId && (
                    <div style={{ fontSize: 12 }}>
                      Target list: <code>{col.res.proposedListId}</code>{' '}
                      <ArrowRight size={12} style={{ verticalAlign: '-2px' }} />{' '}
                      <code>{col.res.proposedAutomationId}</code>
                    </div>
                  )}
                  <div className="stack-8" style={{ gap: 4, marginTop: 4 }}>
                    {col.res.ranked.map((r) => (
                      <div
                        key={r.automation_id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          fontSize: 12,
                          background: 'rgba(255,255,255,0.75)',
                          border: '1px solid var(--border)',
                          borderRadius: 6,
                          padding: '5px 8px',
                        }}
                      >
                        <span>
                          <strong>{r.name}</strong>{' '}
                          <span style={{ color: 'var(--ink-muted)' }}>
                            ({r.matched_tags.length > 0 ? r.matched_tags.join(', ') : 'no matches'})
                          </span>
                        </span>
                        <span className="pill tabular">{Math.round(r.coverage * 100)}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Script Fix 3: finalize_lists.py */}
          <div className="card stack-12">
            <div className="card-header" style={{ marginBottom: 0 }}>
              <div>
                <h2 className="card-title">
                  <ShieldCheck size={16} color="var(--primary)" />
                  3. <code>finalize_lists.py</code> — Missing <code>@</code> Strip Bypass
                </h2>
                <p className="card-subtitle">
                  Upstream <code>finalize_lists.py</code> lowercases handles without stripping
                  leading <code>@</code>, so <code>@fitmom_sarah</code> bypasses both exclusions
                  and cross-method deduplication.
                </p>
              </div>
              <span className="pill danger">Bug #3 · Exclusion &amp; Dedupe Leak</span>
            </div>

            <div
              className="row-wrap"
              style={{
                justifyContent: 'space-between',
                background: 'var(--surface-subtle)',
                border: '1px solid var(--border)',
                borderRadius: 9,
                padding: '9px 12px',
                fontSize: 12.5,
              }}
            >
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={excludeFitmomSarah}
                  onChange={(e) => setExcludeFitmomSarah(e.target.checked)}
                />
                <span>
                  Include <code>fitmom_sarah</code> (without <code>@</code>) in exclusions — uncheck
                  to see <code>@fitmom_sarah</code> vs <code>fitmom_sarah</code> also bypass dedupe
                </span>
              </label>
              <span className="mono" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                Exclusions: [{finalizeExclusions.join(', ')}]
              </span>
            </div>

            <div className="grid-2">
              <div className="compare-box baseline stack-8">
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <strong style={{ color: 'var(--danger)' }}>
                    Upstream Buggy (<code>finalizeListsBuggy</code>)
                  </strong>
                  <div className="row-wrap" style={{ gap: 4 }}>
                    <span className="pill danger tabular">Kept {finalizeBuggy.kept.length}</span>
                    <span className="pill tabular">Excl {finalizeBuggy.removedExcluded}</span>
                    <span className="pill tabular">Dupes {finalizeBuggy.removedDupes}</span>
                  </div>
                </div>
                <div style={{ fontSize: 12, color: '#991b1b' }}>
                  {excludeFitmomSarah
                    ? 'Leak: @fitmom_sarah and @already_partnered bypassed exclusion, and @fit_maya/@coach_derek bypassed cross-method dedupe!'
                    : 'Leak: Both @fitmom_sarah (keyword) and fitmom_sarah (lookalike) survived dedupe — same creator gets messaged twice!'}
                </div>
                <div className="row-wrap" style={{ gap: 6 }}>
                  {finalizeBuggy.kept.map((row, idx) => {
                    const norm = row.handle.replace(/^@+/, '').toLowerCase();
                    const isFitmom = norm === 'fitmom_sarah';
                    const isLeaked =
                      isFitmom ||
                      norm === 'already_partnered' ||
                      finalizeBuggy.kept.filter(
                        (other) => other.handle.replace(/^@+/, '').toLowerCase() === norm,
                      ).length > 1;
                    return (
                      <span
                        key={`${row.method}-${row.handle}-${idx}`}
                        className={`pill mono ${isLeaked ? 'danger' : ''}`}
                      >
                        {row.handle} ({row.method})
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="compare-box guard stack-8">
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <strong style={{ color: 'var(--success)' }}>
                    Fixed (<code>finalizeListsFixed</code>)
                  </strong>
                  <div className="row-wrap" style={{ gap: 4 }}>
                    <span className="pill success tabular">Kept {finalizeFixed.kept.length}</span>
                    <span className="pill tabular">Excl {finalizeFixed.removedExcluded}</span>
                    <span className="pill tabular">Dupes {finalizeFixed.removedDupes}</span>
                  </div>
                </div>
                <div style={{ fontSize: 12, color: '#065f46' }}>
                  {excludeFitmomSarah
                    ? 'Clean: Both @fitmom_sarah and fitmom_sarah were caught by exclusion; cross-method duplicates collapsed cleanly.'
                    : 'Clean: @fitmom_sarah kept once under keyword precedence and fitmom_sarah (lookalike) deduped.'}
                </div>
                <div className="row-wrap" style={{ gap: 6 }}>
                  {finalizeFixed.kept.map((row, idx) => (
                    <span
                      key={`${row.method}-${row.handle}-${idx}`}
                      className="pill success mono"
                    >
                      {row.handle} ({row.method})
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

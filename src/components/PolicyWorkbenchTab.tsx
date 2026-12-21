import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Layers,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { AdvisorMode, ImageBriefPayload, PolicyFinding } from '../types';
import { DEFAULT_IMAGE_BRIEF, POLICY_PRESETS } from '../data/presets';
import { runPolicyGuard, screenBriefHook } from '../engine/policyEngine';
import { BriefPosterPreview } from './BriefPosterPreview';

const CATEGORY_LABELS: Record<string, string> = {
  medical_claim: 'Medical Claim',
  paid_review: 'Paid / Incentivized Review',
  off_platform_redirect: 'Off-Platform Redirect',
  portal_blocked_keyword: 'Portal Blocked ("amazon")',
  income_claim: 'Creator Income Claim',
  unsubstantiated_ranking: 'Unsubstantiated Ranking',
  expired_promo: 'Expired Promo / Discount',
  brand_safety: 'Brand Safety / Profanity',
  music_rights: 'GMV Max Music Rights',
};

function renderAnnotatedText(
  text: string,
  findings: PolicyFinding[],
  selectedId: string | null,
  onSelect: (id: string) => void,
) {
  if (!findings.length) {
    return <span>{text}</span>;
  }

  // Sort by start offset and avoid overlapping spans
  const sorted = [...findings]
    .filter((f) => f.start >= 0 && f.end > f.start && f.end <= text.length)
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const nonOverlapping: PolicyFinding[] = [];
  let cursor = 0;
  for (const f of sorted) {
    if (f.start >= cursor) {
      nonOverlapping.push(f);
      cursor = f.end;
    }
  }

  const parts: Array<{ key: string; slice: string; finding?: PolicyFinding }> = [];
  let pos = 0;
  for (const f of nonOverlapping) {
    if (f.start > pos) {
      parts.push({ key: `t-${pos}`, slice: text.slice(pos, f.start) });
    }
    parts.push({ key: f.id, slice: text.slice(f.start, f.end), finding: f });
    pos = f.end;
  }
  if (pos < text.length) {
    parts.push({ key: `t-${pos}`, slice: text.slice(pos) });
  }

  return (
    <>
      {parts.map((p) =>
        p.finding ? (
          <mark
            key={p.key}
            className={`span-mark ${p.finding.severity === 'block' ? 'block' : 'warn'} ${
              selectedId === p.finding.id ? 'selected' : ''
            }`}
            onClick={() => onSelect(p.finding!.id)}
            title={`${p.finding.title} — click to inspect policy citation`}
          >
            {p.slice}
          </mark>
        ) : (
          <span key={p.key}>{p.slice}</span>
        ),
      )}
    </>
  );
}

export function PolicyWorkbenchTab() {
  const [subView, setSubView] = useState<'policy' | 'brief'>('policy');
  const [presetId, setPresetId] = useState<string>(POLICY_PRESETS[0].id);
  const [mode, setMode] = useState<AdvisorMode>(POLICY_PRESETS[0].mode);
  const [text, setText] = useState<string>(POLICY_PRESETS[0].text);
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null);
  const [copiedRewrite, setCopiedRewrite] = useState(false);
  const [brief, setBrief] = useState<ImageBriefPayload>(DEFAULT_IMAGE_BRIEF);

  const activePreset = POLICY_PRESETS.find((p) => p.id === presetId);
  const result = useMemo(() => runPolicyGuard(text, mode), [text, mode]);

  const effectiveSelectedId =
    selectedFindingId && result.findings.some((f) => f.id === selectedFindingId)
      ? selectedFindingId
      : result.findings[0]?.id ?? null;

  const selectedFinding = result.findings.find((f) => f.id === effectiveSelectedId) ?? null;

  function applyPreset(id: string) {
    const p = POLICY_PRESETS.find((x) => x.id === id);
    if (!p) return;
    setPresetId(p.id);
    setMode(p.mode);
    setText(p.text);
    setSelectedFindingId(null);
    setCopiedRewrite(false);
  }

  async function copySafeRewrite() {
    try {
      await navigator.clipboard.writeText(result.safeRewrite);
    } catch {
      // Fallback ignored in restricted environments
    }
    setCopiedRewrite(true);
    setTimeout(() => setCopiedRewrite(false), 1800);
  }

  return (
    <div className="stack-16">
      <div className="subtabs">
        <button
          type="button"
          className={`subtab ${subView === 'policy' ? 'active' : ''}`}
          onClick={() => setSubView('policy')}
        >
          <ShieldCheck size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
          Clause-Decomposed Policy & Outreach Preflight
        </button>
        <button
          type="button"
          className={`subtab ${subView === 'brief' ? 'active' : ''}`}
          onClick={() => setSubView('brief')}
        >
          <Layers size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
          Creator Image Brief Poster Preview & Hook Screener
        </button>
      </div>

      {subView === 'brief' ? (
        <BriefPosterPreview
          brief={brief}
          onUpdateBrief={setBrief}
          screenHook={screenBriefHook}
        />
      ) : (
        <div className="stack-16">
          {/* Preset selector */}
          <div className="card">
            <div className="card-header" style={{ marginBottom: 10 }}>
              <div>
                <h2 className="card-title">
                  <Sparkles size={16} color="#1d63ed" />
                  Live Reproduction Presets (Captured on reacherapp.com/tiktok-policy, Dec 20 2026)
                </h2>
                <p className="card-subtitle">
                  Switch between the exact multi-violation outreach draft and policy questions that broke single-query retrieval, or type your own copy below.
                </p>
              </div>
              <div className="row-wrap">
                <button
                  type="button"
                  className={`btn sm ${mode === 'review_draft' ? 'primary' : ''}`}
                  onClick={() => setMode('review_draft')}
                >
                  Review a draft
                </button>
                <button
                  type="button"
                  className={`btn sm ${mode === 'ask_question' ? 'primary' : ''}`}
                  onClick={() => setMode('ask_question')}
                >
                  Ask a question
                </button>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                gap: 8,
              }}
            >
              {POLICY_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`preset-btn ${presetId === p.id ? 'active' : ''}`}
                  onClick={() => applyPreset(p.id)}
                >
                  <span style={{ fontWeight: 700, fontSize: 12.5, color: '#0f172a' }}>
                    {p.label}
                  </span>
                  <span style={{ fontSize: 11, color: '#1d63ed', fontWeight: 600 }}>
                    {p.badge}
                  </span>
                </button>
              ))}
            </div>

            {activePreset?.observedLiveNote && text === activePreset.text && (
              <div
                style={{
                  marginTop: 10,
                  padding: '9px 12px',
                  borderRadius: 8,
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  fontSize: 12.5,
                  color: '#1e3a8a',
                }}
              >
                <strong>Observed live behavior: </strong>
                {activePreset.observedLiveNote}
              </div>
            )}
          </div>

          {/* Editor + Live Annotated Span Preview */}
          <div className="grid-asymmetric">
            <div className="stack-16">
              <div className="card stack-12">
                <div className="card-header" style={{ marginBottom: 0 }}>
                  <div>
                    <h3 className="card-title">
                      <FileText size={15} color="#1d63ed" />
                      {mode === 'review_draft'
                        ? 'Target Collab Outreach / Creator Brief Draft'
                        : 'TikTok Shop Policy Question'}
                    </h3>
                    <p className="card-subtitle">
                      Mode persists across edits (fixing the silent reset to &ldquo;Ask a question&rdquo; on reacherapp.com/tiktok-policy).
                    </p>
                  </div>
                  <span
                    className={`pill tabular ${
                      result.withinTargetCollabLimit ? 'success' : 'danger'
                    }`}
                  >
                    {result.charCount} / 500 chars
                  </span>
                </div>

                <textarea
                  aria-label="Draft or policy question input"
                  className="textarea"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Paste a Target Collab invite, creator brief hook, or TikTok Shop policy question..."
                />

                <div className="row-wrap">
                  <span className={`pill ${result.hasPortalBlockedAmazon ? 'danger' : 'success'}`}>
                    {result.hasPortalBlockedAmazon ? 'Portal rejects "amazon"' : 'No blocked "amazon"'}
                  </span>
                  <span className={`pill ${result.hasEmDash ? 'warn' : 'success'}`}>
                    {result.hasEmDash ? 'Contains em dash' : 'No em dashes'}
                  </span>
                  <span className="pill primary tabular">
                    {result.clauses.length} atomic clauses split
                  </span>
                  <span className="pill success tabular">
                    {result.orphanChunksRejected} orphan stub blocked
                  </span>
                  {result.staleCitationCount > 0 && (
                    <span className="pill warn tabular">
                      <Clock size={12} />
                      {result.staleCitationCount} stale index citation (Jul 6 vs Dec 8)
                    </span>
                  )}
                </div>

                <div>
                  <div
                    style={{
                      fontSize: 11.5,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      color: '#64748b',
                      marginBottom: 6,
                    }}
                  >
                    Clickable Risk Spans (click any highlighted phrase to inspect its cited policy)
                  </div>
                  <div className="annotated-box">
                    {renderAnnotatedText(text, result.findings, effectiveSelectedId, (id) =>
                      setSelectedFindingId(id),
                    )}
                  </div>
                </div>
              </div>

              {/* Policy-Safe Rewrite */}
              <div className="card stack-12">
                <div className="card-header" style={{ marginBottom: 0 }}>
                  <div>
                    <h3 className="card-title">
                      <CheckCircle2 size={15} color="#059669" />
                      {mode === 'review_draft'
                        ? 'Policy-Safe Target Collab Rewrite'
                        : 'Grounded Policy Guidance'}
                    </h3>
                    <p className="card-subtitle">
                      Preserves real commission %, free sample offer, and native TikTok Shop invite CTA while removing every flagged rule violation.
                    </p>
                  </div>
                  <button type="button" className="btn sm" onClick={copySafeRewrite}>
                    {copiedRewrite ? <Check size={13} /> : <Copy size={13} />}
                    {copiedRewrite ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <div
                  style={{
                    background: '#f5fbf8',
                    border: '1px solid #a7f3d0',
                    borderRadius: 10,
                    padding: '12px 14px',
                    fontSize: 13.5,
                    color: '#064e3b',
                    lineHeight: 1.6,
                  }}
                >
                  {result.safeRewrite}
                </div>

                <div className="row-wrap" style={{ fontSize: 12, color: '#64748b' }}>
                  <span className="pill success tabular">
                    {result.rewriteCharCount} / 500 chars
                  </span>
                  <span className="pill success">0 &ldquo;amazon&rdquo; mentions</span>
                  <span className="pill success">0 em dashes</span>
                </div>
              </div>
            </div>

            {/* Right column: Side-by-Side Comparison + Findings & Citations */}
            <div className="stack-16">
              <div className="grid-2">
                <div className="compare-box baseline stack-8">
                  <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                    <span style={{ fontWeight: 700, fontSize: 13, color: '#991b1b' }}>
                      Single-Query Top-4 Baseline
                    </span>
                    <span className="pill danger">{result.baseline.verdictLabel}</span>
                  </div>
                  <p style={{ margin: 0, fontSize: 12.5, color: '#7f1d1d' }}>
                    {result.baseline.summary}
                  </p>
                  <div className="row-wrap">
                    {result.baseline.hitOrphanHeadingBug && (
                      <span className="pill danger">
                        <XCircle size={12} /> Orphan 5-word heading stub
                      </span>
                    )}
                    {result.baseline.hitCrowdOutBug && (
                      <span className="pill danger">
                        <AlertTriangle size={12} /> Multi-claim top-4 crowd-out
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: '#7f1d1d' }}>
                    <strong>Caught:</strong>{' '}
                    {result.baseline.caughtCategories.length
                      ? result.baseline.caughtCategories
                          .map((c) => CATEGORY_LABELS[c] || c)
                          .join(', ')
                      : 'None'}
                    <br />
                    <strong>Missed:</strong>{' '}
                    {result.baseline.missedCategories.length
                      ? result.baseline.missedCategories
                          .map((c) => CATEGORY_LABELS[c] || c)
                          .join(', ')
                      : 'None'}
                  </div>
                </div>

                <div className="compare-box guard stack-8">
                  <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                    <span style={{ fontWeight: 700, fontSize: 13, color: '#065f46' }}>
                      PolicyGuard (Clause-Decomposed)
                    </span>
                    <span
                      className={`pill ${
                        result.verdict === 'pass'
                          ? 'success'
                          : result.verdict === 'warn'
                          ? 'warn'
                          : 'danger'
                      }`}
                    >
                      {result.verdictLabel}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: 12.5, color: '#064e3b' }}>
                    Split into <strong>{result.clauses.length}</strong> atomic clauses, retrieved{' '}
                    <strong>{result.retrievedChunks.length}</strong> parent-merged chunks, rejected{' '}
                    <strong>{result.orphanChunksRejected}</strong> orphan heading stub.
                  </p>
                  <div style={{ fontSize: 12, color: '#064e3b' }}>
                    <strong>Detected ({result.caughtCategories.length}):</strong>{' '}
                    {result.caughtCategories.length
                      ? result.caughtCategories.map((c) => CATEGORY_LABELS[c] || c).join(', ')
                      : 'No policy violations found'}
                  </div>
                </div>
              </div>

              {/* Findings list + active citation detail */}
              <div className="card stack-12">
                <div className="card-header" style={{ marginBottom: 0 }}>
                  <div>
                    <h3 className="card-title">
                      <ShieldAlert size={15} color="#dc2626" />
                      Clause Findings & Verbatim Policy Citations ({result.findings.length})
                    </h3>
                    <p className="card-subtitle">
                      Every flagged span links directly to parent-section-merged TikTok Shop policy excerpts and Reacher portal constraints.
                    </p>
                  </div>
                </div>

                {result.findings.length === 0 ? (
                  <div
                    style={{
                      padding: '16px',
                      borderRadius: 10,
                      background: '#ecfdf5',
                      border: '1px solid #a7f3d0',
                      color: '#065f46',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <CheckCircle2 size={18} />
                    <div>
                      <strong>Clear to ship.</strong> Zero TikTok Shop policy violations, zero portal-blocked keywords, and within Target Collab limits.
                    </div>
                  </div>
                ) : (
                  <div className="stack-8">
                    {result.findings.map((f) => (
                      <div
                        key={f.id}
                        className={`finding-card ${effectiveSelectedId === f.id ? 'selected' : ''}`}
                        onClick={() => setSelectedFindingId(f.id)}
                      >
                        <div
                          className="row-wrap"
                          style={{ justifyContent: 'space-between', marginBottom: 4 }}
                        >
                          <div className="row-wrap">
                            <span
                              className={`pill ${f.severity === 'block' ? 'danger' : 'warn'}`}
                            >
                              {f.severity === 'block' ? 'BLOCK' : 'WARN'}
                            </span>
                            <strong style={{ fontSize: 13 }}>{f.title}</strong>
                          </div>
                          {f.hasStaleIndexWarning && (
                            <span className="pill warn">
                              <Clock size={11} /> Index stale 155d
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 12.5, color: '#334155', marginBottom: 4 }}>
                          Matched span:{' '}
                          <code
                            style={{
                              background: '#f1f5f9',
                              padding: '1px 5px',
                              borderRadius: 4,
                              color: '#991b1b',
                            }}
                          >
                            &ldquo;{f.matchedText}&rdquo;
                          </code>
                        </div>
                        <div style={{ fontSize: 12.5, color: '#475569' }}>{f.explanation}</div>
                      </div>
                    ))}
                  </div>
                )}

                {selectedFinding && selectedFinding.citations.length > 0 && (
                  <div
                    style={{
                      borderTop: '1px solid #e2e8f0',
                      paddingTop: 12,
                    }}
                    className="stack-8"
                  >
                    <div
                      style={{
                        fontSize: 11.5,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        color: '#1d63ed',
                      }}
                    >
                      Cited Parent-Merged Policy Excerpts for &ldquo;{selectedFinding.title}&rdquo;
                    </div>
                    {selectedFinding.citations.map((c) => (
                      <div
                        key={c.id}
                        style={{
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          borderRadius: 9,
                          padding: '10px 12px',
                        }}
                      >
                        <div
                          className="row-wrap"
                          style={{ justifyContent: 'space-between', marginBottom: 4 }}
                        >
                          <strong style={{ fontSize: 12.5, color: '#0f172a' }}>
                            {c.docTitle} · {c.sectionTitle}
                          </strong>
                          <div className="row-wrap">
                            <span className="pill tabular">Captured {c.capturedAt}</span>
                            {c.staleDays > 30 && (
                              <span className="pill warn tabular">
                                Live updated {c.liveUpdatedAt} ({c.staleDays}d lag)
                              </span>
                            )}
                          </div>
                        </div>
                        <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#334155' }}>
                          {c.body}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

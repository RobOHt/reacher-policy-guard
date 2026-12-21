import { useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, FlaskConical, XCircle } from 'lucide-react';
import type { EvalCase } from '../types';
import { runEvalHarness } from '../engine/evalHarness';

const CATEGORY_META: Record<
  EvalCase['category'],
  { label: string; description: string }
> = {
  multi_violation_draft: {
    label: 'Multi-Violation Drafts & Briefs',
    description: 'Outreach DMs and creator hooks with 2 to 6 simultaneous policy violations',
  },
  orphan_chunk_and_freshness: {
    label: 'Orphan Chunk & Freshness RAG',
    description: 'Heading-only stub rejection, two-topic recall, stale index warnings, and exact spans',
  },
  target_collab_and_skills: {
    label: 'Target Collab & Skills Scripts',
    description: '422 traps, 30/day throttle, silent list wipe, is_evergreen lie, and 3 Python script bug fixes',
  },
  feed_materiality_and_hygiene: {
    label: 'Policy Feed Materiality & Hygiene',
    description: 'Change #394 noise filter, raw article-link slug, library dedupe, and HTML spacing repair',
  },
  clean_true_negative: {
    label: 'Clean True-Negative Controls',
    description: 'Compliant affiliate invites, honest review follow-ups, and healthy Target Collab payloads',
  },
};

export function EvalHarnessTab() {
  const summary = useMemo(() => runEvalHarness(), []);
  const [filterCategory, setFilterCategory] = useState<'all' | EvalCase['category']>('all');
  const [expandedId, setExpandedId] = useState<string | null>(summary.results[0]?.id ?? null);

  const filtered =
    filterCategory === 'all'
      ? summary.results
      : summary.results.filter((r) => r.category === filterCategory);

  const baselinePct = Math.round((summary.baselinePassed / summary.total) * 100);
  const guardPct = Math.round((summary.guardPassed / summary.total) * 100);

  const categoryBreakdown = (
    Object.keys(CATEGORY_META) as Array<EvalCase['category']>
  ).map((cat) => {
    const items = summary.results.filter((r) => r.category === cat);
    return {
      cat,
      meta: CATEGORY_META[cat],
      total: items.length,
      base: items.filter((i) => i.baselinePassed).length,
      guard: items.filter((i) => i.guardPassed).length,
    };
  });

  return (
    <div className="stack-16">
      {/* Scoreboard */}
      <div className="grid-2">
        <div className="compare-box baseline stack-8">
          <div className="stat-label" style={{ color: '#991b1b' }}>
            Unpatched Single-Query Baseline
          </div>
          <div className="row-wrap" style={{ alignItems: 'baseline' }}>
            <span className="tabular" style={{ fontSize: 32, fontWeight: 800, color: '#991b1b' }}>
              {summary.baselinePassed}/{summary.total}
            </span>
            <span className="pill danger tabular">{baselinePct}% pass rate</span>
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: '#7f1d1d' }}>
            Fails multi-violation crowd-out, orphan 5-word heading stub, silent Target Collab list wipes, 30/day throttle, and all 3 reacher-skills-public script edge cases.
          </p>
        </div>

        <div className="compare-box guard stack-8">
          <div className="stat-label" style={{ color: '#065f46' }}>
            PolicyGuard Pipeline (Browser + CI Vitest)
          </div>
          <div className="row-wrap" style={{ alignItems: 'baseline' }}>
            <span className="tabular" style={{ fontSize: 32, fontWeight: 800, color: '#065f46' }}>
              {summary.guardPassed}/{summary.total}
            </span>
            <span className="pill success tabular">{guardPct}% pass rate</span>
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: '#064e3b' }}>
            Deterministic clause decomposition, parent-merged corpus verification, full POST /automations/target-collab preflight, and zero false positives on clean controls.
          </p>
        </div>
      </div>

      {/* Category breakdown */}
      <div className="card stack-12">
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="card-title">
              <FlaskConical size={16} color="#1d63ed" />
              Suite Breakdown Across 5 Categories ({summary.total} Cases)
            </h2>
            <p className="card-subtitle">
              Runs the exact same assertion suite executed in CI via <code>npm test</code>. Click any category to filter the table below.
            </p>
          </div>
          <button
            type="button"
            className={`btn sm ${filterCategory === 'all' ? 'primary' : ''}`}
            onClick={() => setFilterCategory('all')}
          >
            All ({summary.total})
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 10,
          }}
        >
          {categoryBreakdown.map((b) => (
            <button
              key={b.cat}
              type="button"
              className={`preset-btn ${filterCategory === b.cat ? 'active' : ''}`}
              onClick={() => setFilterCategory(filterCategory === b.cat ? 'all' : b.cat)}
            >
              <span style={{ fontWeight: 700, fontSize: 12.5, color: '#0f172a' }}>
                {b.meta.label}
              </span>
              <span style={{ fontSize: 11.5, color: '#64748b' }}>{b.meta.description}</span>
              <div className="row-wrap" style={{ marginTop: 4 }}>
                <span className="pill danger tabular">
                  Baseline {b.base}/{b.total}
                </span>
                <span className="pill success tabular">
                  Guard {b.guard}/{b.total}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Case table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 72 }}>ID</th>
              <th>Case & Expected Assertion</th>
              <th style={{ width: 130 }}>Baseline</th>
              <th style={{ width: 130 }}>PolicyGuard</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => {
              const isOpen = expandedId === r.id;
              return (
                <tr
                  key={r.id}
                  onClick={() => setExpandedId(isOpen ? null : r.id)}
                  style={{ cursor: 'pointer', background: isOpen ? '#f8fafc' : undefined }}
                >
                  <td className="mono" style={{ fontWeight: 700, color: '#1d63ed' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                      {r.id}
                    </span>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600, color: '#0f172a' }}>{r.title}</div>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                      {r.expectedBehavior}
                    </div>
                    {isOpen && (
                      <div
                        style={{
                          marginTop: 8,
                          padding: '10px 12px',
                          background: '#ffffff',
                          border: '1px solid #e2e8f0',
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                        className="stack-8"
                      >
                        <div>
                          <strong>Input:</strong> {r.inputSummary}
                        </div>
                        <div style={{ color: '#991b1b' }}>
                          <strong>Baseline trace:</strong> {r.baselineDetail}
                        </div>
                        <div style={{ color: '#065f46' }}>
                          <strong>PolicyGuard trace:</strong> {r.guardDetail}
                        </div>
                      </div>
                    )}
                  </td>
                  <td>
                    {r.baselinePassed ? (
                      <span className="pill success">
                        <CheckCircle2 size={12} /> PASS
                      </span>
                    ) : (
                      <span className="pill danger">
                        <XCircle size={12} /> FAIL
                      </span>
                    )}
                  </td>
                  <td>
                    {r.guardPassed ? (
                      <span className="pill success">
                        <CheckCircle2 size={12} /> PASS
                      </span>
                    ) : (
                      <span className="pill danger">
                        <XCircle size={12} /> FAIL
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

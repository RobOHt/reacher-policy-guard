/// <reference types="vite/client" />
import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bug,
  CheckCircle2,
  Clock,
  Filter,
  Layers,
  Maximize2,
  Sparkles,
  Terminal,
  Wrench,
  X,
} from 'lucide-react';
import {
  REAL_LIBRARY_DUPLICATES,
  REAL_POLICY_FEED_CHANGES,
  classifyFeedChange,
  computeIndexFreshnessGap,
  dedupeActiveLibraryPages,
} from '../engine/feedAuditEngine';
import { sanitizeScrapedHtmlText } from '../engine/policyEngine';
import { OpenApiExplorer } from './OpenApiExplorer';

type AuditSubView = 'bugs' | 'feed-hygiene' | 'openapi';

const evidenceUrl = (filename: string): string =>
  `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}evidence/${filename}`;

const OBSERVED_SCRAPER_TOKENS = [
  'AvoidReview Services:',
  'AvoidManipulating Reviews:',
  'AvoidAbusive Behavior:',
  'FAQsto',
];

const DEFAULT_SCRAPER_SAMPLE =
  'AvoidReview Services: Never pay creators or shoppers for ratings. AvoidManipulating Reviews: Do not ask buyers to alter negative feedback. AvoidAbusive Behavior: Keep replies professional. Read TikTok Shop FAQsto verify PayPal and WhatsApp messaging rules.';

interface LightboxImage {
  src: string;
  caption: string;
}

export function LiveAuditTab() {
  const [subView, setSubView] = useState<AuditSubView>('bugs');
  const [lightbox, setLightbox] = useState<LightboxImage | null>(null);

  // Sub-view B controls
  const [hideNoise, setHideNoise] = useState<boolean>(false);
  const [dedupeEnabled, setDedupeEnabled] = useState<boolean>(true);
  const [scraperInput, setScraperInput] = useState<string>(DEFAULT_SCRAPER_SAMPLE);

  const classifiedFeed = useMemo(
    () => REAL_POLICY_FEED_CHANGES.map((change) => classifyFeedChange(change)),
    [],
  );

  const visibleFeed = useMemo(
    () =>
      hideNoise
        ? classifiedFeed.filter((item) => item.materiality !== 'noise')
        : classifiedFeed,
    [classifiedFeed, hideNoise],
  );

  const noiseCount = useMemo(
    () => classifiedFeed.filter((item) => item.materiality === 'noise').length,
    [classifiedFeed],
  );

  const dedupeResult = useMemo(
    () => dedupeActiveLibraryPages(REAL_LIBRARY_DUPLICATES),
    [],
  );

  const freshnessGap = useMemo(
    () => computeIndexFreshnessGap('2026-07-06', '2026-12-08'),
    [],
  );

  const sanitizedPreview = useMemo(
    () => sanitizeScrapedHtmlText(scraperInput),
    [scraperInput],
  );

  return (
    <div className="stack-16">
      <div className="subtabs" role="tablist" aria-label="Live audit and OpenAPI sections">
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'bugs'}
          className={`subtab ${subView === 'bugs' ? 'active' : ''}`}
          onClick={() => setSubView('bugs')}
        >
          <Bug size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
          A. 6 Observed Live Bugs &amp; Evidence
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'feed-hygiene'}
          className={`subtab ${subView === 'feed-hygiene' ? 'active' : ''}`}
          onClick={() => setSubView('feed-hygiene')}
        >
          <Filter size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
          B. Feed Filter, Dedupe &amp; HTML Sanitizer
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'openapi'}
          className={`subtab ${subView === 'openapi' ? 'active' : ''}`}
          onClick={() => setSubView('openapi')}
        >
          <Terminal size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
          C. Virtualized 473-Op OpenAPI Explorer
        </button>
      </div>

      {/* =================================================================== */}
      {/* SUB-VIEW A: 6 Observed Live Bugs & Captured Evidence (Dec 20, 2026) */}
      {/* =================================================================== */}
      {subView === 'bugs' && (
        <div className="stack-16">
          <div className="card">
            <div className="card-header" style={{ marginBottom: 0 }}>
              <div>
                <h2 className="card-title">
                  <Bug size={16} color="var(--danger)" />
                  6 Production Issues Observed Live (Dec 20, 2026)
                </h2>
                <p className="card-subtitle">
                  Captured firsthand while testing <code>reacherapp.com/tiktok-policy</code>,{' '}
                  <code>docs.reacherapp.com</code>, <code>reacher-affiliate-intelligence.vercel.app</code>,{' '}
                  <code>portal.reacherapp.com/signup</code>, and{' '}
                  <code>ReacherApp/reacher-skills-public</code>. Click any screenshot to inspect full-size.
                </p>
              </div>
              <span className="pill danger tabular">6/6 Verified Live</span>
            </div>
          </div>

          <div className="grid-2">
            {/* Bug 1 */}
            <article className="card stack-12">
              <div className="card-header" style={{ marginBottom: 0 }}>
                <div>
                  <h3 className="card-title">
                    1. Orphan 5-Word Heading-Only RAG Chunk
                  </h3>
                  <p className="card-subtitle">
                    <code>reacherapp.com/tiktok-policy</code> · Policy Advisor
                  </p>
                </div>
                <span className="pill danger">RAG False Negative</span>
              </div>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)' }}>
                Asking whether paying creators <strong>&ldquo;$50 for a 5-star review&rdquo;</strong>{' '}
                is allowed returned <strong>Not enough policy evidence</strong> because the #1
                retrieved chunk was an orphan 5-word heading stub (
                <code>Prohibited / Non-Compliant Review Practices</code>) split away from its
                actual rule body.
              </p>
              <button
                type="button"
                onClick={() =>
                  setLightbox({
                    src: evidenceUrl('06-policy-advisor-heading-only-chunk-bug.png'),
                    caption:
                      'Live capture: Orphan 5-word heading stub causing "Not enough policy evidence" on "$50 for a 5-star review".',
                  })
                }
                style={{
                  padding: 0,
                  border: 'none',
                  background: 'transparent',
                  cursor: 'zoom-in',
                  textAlign: 'left',
                  position: 'relative',
                }}
              >
                <img
                  src={evidenceUrl('06-policy-advisor-heading-only-chunk-bug.png')}
                  alt="Live capture of orphan 5-word heading chunk bug on reacherapp.com/tiktok-policy"
                  className="evidence-img"
                  loading="lazy"
                />
                <span
                  className="pill"
                  style={{
                    position: 'absolute',
                    right: 8,
                    bottom: 8,
                    background: 'rgba(255,255,255,0.92)',
                  }}
                >
                  <Maximize2 size={11} /> Zoom
                </span>
              </button>
              <div className="compare-box guard" style={{ fontSize: 12.5 }}>
                <strong>PolicyGuard Fix:</strong> <code>validateChunkQuality()</code> rejects
                chunks &lt;15 words or duplicating <code>sectionTitle</code> at ingest so heading
                stubs can never enter retrieval.
              </div>
            </article>

            {/* Bug 2 */}
            <article className="card stack-12">
              <div className="card-header" style={{ marginBottom: 0 }}>
                <div>
                  <h3 className="card-title">
                    2. Multi-Violation Draft Top-4 Crowd-Out
                  </h3>
                  <p className="card-subtitle">
                    <code>reacherapp.com/tiktok-policy</code> · Review a draft
                  </p>
                </div>
                <span className="pill danger">4 Missed Violations</span>
              </div>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)' }}>
                A realistic creator pitch with 5 stacked violations filled all 4 single-query RAG
                slots with medical-claim excerpts, completely missing the{' '}
                <strong>paid 5-star review</strong>, <strong>Instagram DM redirect</strong>,{' '}
                <strong>$500/day earnings claim</strong>, and portal-blocked{' '}
                <code>&quot;amazon&quot;</code> keyword.
              </p>
              <button
                type="button"
                onClick={() =>
                  setLightbox({
                    src: evidenceUrl('03-policy-advisor-draft-crowdout.png'),
                    caption:
                      'Live capture: Multi-violation draft crowded out paid reviews, Instagram redirect, earnings claim, and "amazon".',
                  })
                }
                style={{
                  padding: 0,
                  border: 'none',
                  background: 'transparent',
                  cursor: 'zoom-in',
                  textAlign: 'left',
                  position: 'relative',
                }}
              >
                <img
                  src={evidenceUrl('03-policy-advisor-draft-crowdout.png')}
                  alt="Live capture of multi-violation draft top-4 retrieval crowd-out"
                  className="evidence-img"
                  loading="lazy"
                />
                <span
                  className="pill"
                  style={{
                    position: 'absolute',
                    right: 8,
                    bottom: 8,
                    background: 'rgba(255,255,255,0.92)',
                  }}
                >
                  <Maximize2 size={11} /> Zoom
                </span>
              </button>
              <div className="compare-box guard" style={{ fontSize: 12.5 }}>
                <strong>PolicyGuard Fix:</strong> Atomic clause decomposition retrieves citations
                per clause + enforces Reacher&apos;s portal <code>&quot;amazon&quot;</code> hard
                blocklist before launch.
              </div>
            </article>

            {/* Bug 3 */}
            <article className="card stack-12">
              <div className="card-header" style={{ marginBottom: 0 }}>
                <div>
                  <h3 className="card-title">
                    3. Two-Topic Crowd-Out + {freshnessGap.staleDays}-Day Stale Index
                  </h3>
                  <p className="card-subtitle">
                    <code>reacherapp.com/tiktok-policy</code> · Ask a question
                  </p>
                </div>
                <span className="pill warn tabular">{freshnessGap.staleDays}d Index Lag</span>
              </div>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)' }}>
                Two-topic questions drop the second policy topic via top-4 crowd-out, AND the
                cited vector chunk shows <strong>Captured 2026-07-06 UTC</strong> while the Policy
                Library right underneath on the exact same page shows{' '}
                <strong>Dec 8, 2026 UTC</strong> ({freshnessGap.staleDays} days behind).
              </p>
              <button
                type="button"
                onClick={() =>
                  setLightbox({
                    src: evidenceUrl('05-policy-advisor-twotopic-miss.png'),
                    caption:
                      'Live capture: Two-topic question crowd-out plus 155-day stale vector index (Captured 2026-07-06 vs Dec 8, 2026 library date).',
                  })
                }
                style={{
                  padding: 0,
                  border: 'none',
                  background: 'transparent',
                  cursor: 'zoom-in',
                  textAlign: 'left',
                  position: 'relative',
                }}
              >
                <img
                  src={evidenceUrl('05-policy-advisor-twotopic-miss.png')}
                  alt="Live capture of two-topic crowd-out and 155-day stale index timestamp"
                  className="evidence-img"
                  loading="lazy"
                />
                <span
                  className="pill"
                  style={{
                    position: 'absolute',
                    right: 8,
                    bottom: 8,
                    background: 'rgba(255,255,255,0.92)',
                  }}
                >
                  <Maximize2 size={11} /> Zoom
                </span>
              </button>
              <div className="compare-box guard" style={{ fontSize: 12.5 }}>
                <strong>PolicyGuard Fix:</strong> Splits compound questions into per-topic clauses
                and flags every citation whose <code>capturedAt</code> lags{' '}
                <code>liveUpdatedAt</code> by &gt;30 days.
              </div>
            </article>

            {/* Bug 4 */}
            <article className="card stack-12">
              <div className="card-header" style={{ marginBottom: 0 }}>
                <div>
                  <h3 className="card-title">
                    4. Feed Noise, Raw <code>article-link</code> Slug, Duplicate Rows &amp; Mode Reset
                  </h3>
                  <p className="card-subtitle">
                    <code>reacherapp.com/tiktok-policy</code> · Change Feed &amp; Library
                  </p>
                </div>
                <span className="pill warn">4 UX / Data Bugs</span>
              </div>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)' }}>
                Change <strong>#394</strong> (1-char <code>excel &rarr; Excel</code> diff) sits at
                #1 of the feed; <strong>#390 Content Policy</strong> leaks raw{' '}
                <code>article-link</code> as its breadcrumb; active library search returns
                duplicate rows; and <code>Review a draft</code> silently resets mode.
              </p>
              <button
                type="button"
                onClick={() =>
                  setLightbox({
                    src: evidenceUrl('02-tiktok-policy-home.png'),
                    caption:
                      'Live capture: Change #394 excel -> Excel noise at #1, raw article-link slug on Content Policy, and duplicate library rows.',
                  })
                }
                style={{
                  padding: 0,
                  border: 'none',
                  background: 'transparent',
                  cursor: 'zoom-in',
                  textAlign: 'left',
                  position: 'relative',
                }}
              >
                <img
                  src={evidenceUrl('02-tiktok-policy-home.png')}
                  alt="Live capture of TikTok Policy change feed noise and raw article-link slug"
                  className="evidence-img"
                  loading="lazy"
                />
                <span
                  className="pill"
                  style={{
                    position: 'absolute',
                    right: 8,
                    bottom: 8,
                    background: 'rgba(255,255,255,0.92)',
                  }}
                >
                  <Maximize2 size={11} /> Zoom
                </span>
              </button>
              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <span style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                  Test all 3 fixes interactively on the captured live rows:
                </span>
                <button
                  type="button"
                  className="btn sm primary"
                  onClick={() => setSubView('feed-hygiene')}
                >
                  Open Feed &amp; Dedupe Fix <ArrowRight size={13} />
                </button>
              </div>
            </article>
          </div>

          {/* Bug 5: Full-width highlight card with CTA into Sub-view C */}
          <article className="card stack-12">
            <div className="card-header" style={{ marginBottom: 0 }}>
              <div>
                <h3 className="card-title">
                  <Terminal size={16} color="var(--danger)" />
                  5. <code>docs.reacherapp.com</code> 6.78 MB Flat HTML Main-Thread Freeze
                </h3>
                <p className="card-subtitle">
                  Unvirtualized single-document render across 417 paths / 473 operations causes
                  &gt;30s Chromium timeout
                </p>
              </div>
              <button
                type="button"
                className="btn primary"
                onClick={() => setSubView('openapi')}
              >
                Open Virtualized 473-Op OpenAPI Explorer <ArrowRight size={14} />
              </button>
            </div>

            <div className="grid-2">
              <div className="compare-box baseline stack-8">
                <strong style={{ color: 'var(--danger)' }}>
                  Observed Live on <code>docs.reacherapp.com</code>
                </strong>
                <div className="row-wrap" style={{ gap: 6 }}>
                  <span className="pill danger tabular">6.78 MB HTML DOM</span>
                  <span className="pill danger tabular">&gt;30s Chromium Freeze</span>
                  <span className="pill tabular">417 paths / 473 ops unvirtualized</span>
                </div>
                <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                  Every operation, parameter table, and response schema renders eagerly in one flat
                  DOM tree, locking browser main-thread layout and failing automated page load
                  timeouts above 30 seconds.
                </p>
              </div>

              <div className="compare-box guard stack-8">
                <strong style={{ color: 'var(--success)' }}>
                  PolicyGuard Compiled Explorer (Sub-view C)
                </strong>
                <div className="row-wrap" style={{ gap: 6 }}>
                  <span className="pill success tabular">193 KB Compact Index (35&times; smaller)</span>
                  <span className="pill success tabular">&lt;5 ms Filter Latency</span>
                  <span className="pill success">Windowed 25-row Pagination</span>
                </div>
                <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                  Compiles the full OpenAPI spec into a typed JSON index with instant search, HTTP
                  method/tag/idempotency filters, and copyable cURL snippets with{' '}
                  <code>X-Dry-Run: true</code> and <code>Idempotency-Key</code>.
                </p>
              </div>
            </div>
          </article>

          {/* Bug 6: Two embedded screenshots side by side */}
          <article className="card stack-12">
            <div className="card-header" style={{ marginBottom: 0 }}>
              <div>
                <h3 className="card-title">
                  6. Hosted Key Gate, Broken <code>reacher.com</code> SSL Link &amp; Stale Signup Copy
                </h3>
                <p className="card-subtitle">
                  <code>reacher-affiliate-intelligence.vercel.app</code> ·{' '}
                  <code>reacher-skills-public/README.md</code> ·{' '}
                  <code>portal.reacherapp.com/signup</code>
                </p>
              </div>
              <span className="pill warn">Onboarding &amp; Trust Friction</span>
            </div>

            <ul
              style={{
                margin: 0,
                paddingLeft: 18,
                fontSize: 13,
                color: 'var(--ink-secondary)',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <li>
                <strong>Hard API-key gate with no sample mode:</strong> Hosted{' '}
                <code>reacher-affiliate-intelligence.vercel.app</code> blocks prospects and
                reviewers behind a live API key wall with zero demo dataset.
              </li>
              <li>
                <strong>Broken SSL link in open-source README:</strong>{' '}
                <code>reacher-skills-public/README.md</code> points to{' '}
                <code>https://reacher.com</code> (broken SSL / unrelated host) instead of{' '}
                <code>https://www.reacherapp.com</code>.
              </li>
              <li>
                <strong>Stale signup social proof:</strong>{' '}
                <code>portal.reacherapp.com/signup</code> still advertises{' '}
                <strong>&ldquo;1000+ brands&rdquo;</strong> while the main marketing site
                advertises <strong>&ldquo;3,000+ brands&rdquo;</strong>.
              </li>
            </ul>

            <div className="grid-2">
              <div className="stack-8">
                <button
                  type="button"
                  onClick={() =>
                    setLightbox({
                      src: evidenceUrl('04-affiliate-intelligence-key-gate.png'),
                      caption:
                        'Live capture: reacher-affiliate-intelligence.vercel.app hard-gated behind an API key with no sample mode.',
                    })
                  }
                  style={{
                    padding: 0,
                    border: 'none',
                    background: 'transparent',
                    cursor: 'zoom-in',
                    textAlign: 'left',
                    position: 'relative',
                  }}
                >
                  <img
                    src={evidenceUrl('04-affiliate-intelligence-key-gate.png')}
                    alt="Live capture of reacher-affiliate-intelligence.vercel.app API key gate"
                    className="evidence-img"
                    loading="lazy"
                  />
                  <span
                    className="pill"
                    style={{
                      position: 'absolute',
                      right: 8,
                      bottom: 8,
                      background: 'rgba(255,255,255,0.92)',
                    }}
                  >
                    <Maximize2 size={11} /> Zoom
                  </span>
                </button>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  <code>reacher-affiliate-intelligence.vercel.app</code> — hard key gate, zero
                  interactive sample mode.
                </div>
              </div>

              <div className="stack-8">
                <button
                  type="button"
                  onClick={() =>
                    setLightbox({
                      src: evidenceUrl('01-portal-signup.png'),
                      caption:
                        'Live capture: portal.reacherapp.com/signup displaying stale "1000+ brands" copy vs "3,000+" on reacherapp.com.',
                    })
                  }
                  style={{
                    padding: 0,
                    border: 'none',
                    background: 'transparent',
                    cursor: 'zoom-in',
                    textAlign: 'left',
                    position: 'relative',
                  }}
                >
                  <img
                    src={evidenceUrl('01-portal-signup.png')}
                    alt="Live capture of portal.reacherapp.com/signup stale 1000+ brands copy"
                    className="evidence-img"
                    loading="lazy"
                  />
                  <span
                    className="pill"
                    style={{
                      position: 'absolute',
                      right: 8,
                      bottom: 8,
                      background: 'rgba(255,255,255,0.92)',
                    }}
                  >
                    <Maximize2 size={11} /> Zoom
                  </span>
                </button>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  <code>portal.reacherapp.com/signup</code> — stale <code>1000+</code> brands copy
                  vs <code>3,000+</code> on main site.
                </div>
              </div>
            </div>
          </article>
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-VIEW B: Policy Feed Filter, Library Dedupe & HTML Sanitizer     */}
      {/* =================================================================== */}
      {subView === 'feed-hygiene' && (
        <div className="stack-16">
          {/* Section 1: Policy Feed Materiality Filter */}
          <div className="card stack-12">
            <div className="card-header" style={{ marginBottom: 0 }}>
              <div>
                <h2 className="card-title">
                  <Filter size={16} color="var(--primary)" />
                  Policy Feed Materiality Filter &amp; Breadcrumb Repair
                </h2>
                <p className="card-subtitle">
                  Runs <code>classifyFeedChange()</code> over the 6 live{' '}
                  <code>reacherapp.com/tiktok-policy</code> feed edits captured Dec 20, 2026.
                </p>
              </div>
              <div className="row-wrap">
                <span className="pill tabular">
                  Showing {visibleFeed.length} / {classifiedFeed.length}
                </span>
                <span className="pill warn tabular">
                  <Clock size={12} /> Index gap demo: {freshnessGap.staleDays}d stale
                </span>
              </div>
            </div>

            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 9,
                padding: '9px 12px',
                borderRadius: 9,
                border: `1px solid ${hideNoise ? 'var(--primary)' : 'var(--border)'}`,
                background: hideNoise ? 'var(--primary-soft)' : 'var(--surface-subtle)',
                cursor: 'pointer',
                width: 'fit-content',
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              <input
                type="checkbox"
                checked={hideNoise}
                onChange={(e) => setHideNoise(e.target.checked)}
              />
              <span>
                Hide 1-char capitalization noise (like #394 excel &rarr; Excel)
              </span>
              <span className="pill tabular">{noiseCount} noise</span>
            </label>

            <div className="stack-12">
              {visibleFeed.map((item) => {
                const badgeClass =
                  item.materiality === 'substantive'
                    ? 'danger'
                    : item.materiality === 'minor_editorial'
                      ? 'warn'
                      : '';
                return (
                  <div
                    key={item.change.id}
                    style={{
                      border: '1px solid var(--border)',
                      borderRadius: 10,
                      padding: '12px 14px',
                      background:
                        item.materiality === 'noise'
                          ? 'var(--surface-subtle)'
                          : 'var(--surface)',
                    }}
                    className="stack-8"
                  >
                    <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                      <div className="row-wrap" style={{ gap: 8 }}>
                        <span className="pill mono tabular">#{item.change.id}</span>
                        <strong style={{ fontSize: 14 }}>{item.change.title}</strong>
                        <span className={`pill ${badgeClass}`}>{item.materiality}</span>
                        <span className="pill tabular">{item.charDelta} char diff</span>
                      </div>
                      <span className="tabular" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                        {item.change.detectedAt.slice(0, 10)}
                      </span>
                    </div>

                    {/* Breadcrumb repair indicator */}
                    <div className="row-wrap" style={{ fontSize: 12, gap: 6 }}>
                      <span style={{ color: 'var(--ink-muted)' }}>Breadcrumb:</span>
                      {item.hadBrokenBreadcrumb ? (
                        <>
                          <span
                            className="pill danger mono"
                            style={{ textDecoration: 'line-through' }}
                          >
                            {item.change.breadcrumbRaw}
                          </span>
                          <ArrowRight size={12} color="var(--ink-muted)" />
                          <span className="pill success">{item.cleanBreadcrumb}</span>
                        </>
                      ) : (
                        <span style={{ color: 'var(--ink-secondary)' }}>
                          {item.cleanBreadcrumb}
                        </span>
                      )}
                    </div>

                    <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                      <strong>Classifier note:</strong> {item.reason}
                    </div>

                    <div className="grid-2" style={{ gap: 10 }}>
                      <div
                        className="compare-box baseline"
                        style={{ padding: '9px 11px', fontSize: 12.5 }}
                      >
                        <div
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            color: 'var(--danger)',
                            marginBottom: 3,
                          }}
                        >
                          BEFORE
                        </div>
                        {item.change.beforeText}
                      </div>
                      <div
                        className="compare-box guard"
                        style={{ padding: '9px 11px', fontSize: 12.5 }}
                      >
                        <div
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            color: 'var(--success)',
                            marginBottom: 3,
                          }}
                        >
                          AFTER
                        </div>
                        {item.change.afterText}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 2: Active Policy Library Deduplicator */}
          <div className="card stack-12">
            <div className="card-header" style={{ marginBottom: 0 }}>
              <div>
                <h2 className="card-title">
                  <Layers size={16} color="var(--primary)" />
                  Active Policy Library Deduplicator (<code>?view=library&amp;q=review</code>)
                </h2>
                <p className="card-subtitle">
                  Runs <code>dedupeActiveLibraryPages(REAL_LIBRARY_DUPLICATES)</code> to collapse
                  duplicate active rows by normalized title, retaining the latest{' '}
                  <code>updatedAt</code> edition ({dedupeResult.originalCount} &rarr;{' '}
                  {dedupeResult.dedupedCount} rows).
                </p>
              </div>
              <div className="row-wrap">
                <button
                  type="button"
                  className={`btn sm ${dedupeEnabled ? 'primary' : ''}`}
                  onClick={() => setDedupeEnabled((prev) => !prev)}
                >
                  {dedupeEnabled ? 'Dedupe ON (6 rows)' : 'Raw Live Response (7 rows)'}
                </button>
              </div>
            </div>

            {dedupeResult.removedDuplicates.map((dup) => (
              <div
                key={dup.removed.url}
                className={`compare-box ${dedupeEnabled ? 'guard' : 'baseline'}`}
                style={{ fontSize: 12.5 }}
              >
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    {dedupeEnabled ? (
                      <CheckCircle2 size={15} color="var(--success)" />
                    ) : (
                      <AlertTriangle size={15} color="var(--danger)" />
                    )}
                    <strong>
                      {dedupeEnabled
                        ? 'Collapsed duplicate active page:'
                        : 'Duplicate active page present in raw live response:'}
                    </strong>{' '}
                    {dup.removed.title}
                  </span>
                  <div className="row-wrap" style={{ gap: 6 }}>
                    <span className="pill danger tabular">
                      Stale duplicate: {dup.removed.updatedAt}
                    </span>
                    <span className="pill success tabular">
                      Kept newest: {dup.kept.updatedAt}
                    </span>
                  </div>
                </div>
              </div>
            ))}

            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Document Title</th>
                    <th>Category</th>
                    <th>Updated At</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(dedupeEnabled ? dedupeResult.deduped : REAL_LIBRARY_DUPLICATES).map(
                    (row, idx) => {
                      const isRemovedDuplicate = dedupeResult.removedDuplicates.some(
                        (d) => d.removed.url === row.url,
                      );
                      const isKeptWinner = dedupeResult.removedDuplicates.some(
                        (d) => d.kept.url === row.url,
                      );
                      return (
                        <tr key={row.url}>
                          <td className="tabular">{idx + 1}</td>
                          <td style={{ fontWeight: 600 }}>{row.title}</td>
                          <td>{row.category ?? 'Policy Library'}</td>
                          <td className="tabular mono">{row.updatedAt}</td>
                          <td>
                            {isRemovedDuplicate ? (
                              <span className="pill danger">Duplicate stale row</span>
                            ) : isKeptWinner ? (
                              <span className="pill success">Newest edition kept</span>
                            ) : (
                              <span className="pill">Unique</span>
                            )}
                          </td>
                        </tr>
                      );
                    },
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 3: HTML Scraper Whitespace Sanitizer */}
          <div className="card stack-12">
            <div className="card-header" style={{ marginBottom: 0 }}>
              <div>
                <h2 className="card-title">
                  <Wrench size={16} color="var(--primary)" />
                  HTML Scraper Whitespace Sanitizer (<code>sanitizeScrapedHtmlText</code>)
                </h2>
                <p className="card-subtitle">
                  Repairs inline HTML tag boundary jams captured live on{' '}
                  <code>reacherapp.com/tiktok-policy</code> while preserving brand CamelCase tokens
                  (<code>TikTok</code>, <code>PayPal</code>, <code>WhatsApp</code>).
                </p>
              </div>
              <button
                type="button"
                className="btn sm"
                onClick={() => setScraperInput(DEFAULT_SCRAPER_SAMPLE)}
              >
                <Sparkles size={12} />
                Reset live sample
              </button>
            </div>

            <div className="row-wrap">
              <span style={{ fontSize: 12, color: 'var(--ink-muted)', fontWeight: 600 }}>
                Observed live strings:
              </span>
              {OBSERVED_SCRAPER_TOKENS.map((tok) => (
                <button
                  key={tok}
                  type="button"
                  className="btn sm mono"
                  onClick={() => setScraperInput(tok)}
                >
                  {tok}
                </button>
              ))}
            </div>

            <div className="grid-2">
              <div className="stack-8">
                <label htmlFor="html-sanitizer-input" style={{ fontWeight: 600, fontSize: 12.5 }}>
                  Raw scraped HTML text (editable):
                </label>
                <textarea
                  id="html-sanitizer-input"
                  className="textarea mono"
                  style={{ fontSize: 12.5 }}
                  value={scraperInput}
                  onChange={(e) => setScraperInput(e.target.value)}
                />
              </div>
              <div className="stack-8">
                <div style={{ fontWeight: 600, fontSize: 12.5 }}>
                  Sanitized output (<code>sanitizeScrapedHtmlText</code>):
                </div>
                <div
                  className="compare-box guard"
                  style={{ minHeight: 112, fontSize: 13, lineHeight: 1.6 }}
                >
                  {sanitizedPreview}
                </div>
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Observed Live Scraped Token</th>
                    <th>Sanitized Result</th>
                  </tr>
                </thead>
                <tbody>
                  {OBSERVED_SCRAPER_TOKENS.map((tok) => (
                    <tr key={tok}>
                      <td className="mono" style={{ color: 'var(--danger)' }}>
                        {tok}
                      </td>
                      <td className="mono" style={{ color: 'var(--success)', fontWeight: 700 }}>
                        {sanitizeScrapedHtmlText(tok)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-VIEW C: Virtualized 473-Op Reacher OpenAPI Explorer             */}
      {/* =================================================================== */}
      {subView === 'openapi' && <OpenApiExplorer />}

      {/* Lightweight Full-Size Screenshot Lightbox */}
      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Captured evidence preview"
          onClick={() => setLightbox(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            background: 'rgba(15, 23, 42, 0.78)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="card stack-12"
            style={{
              maxWidth: 1120,
              width: '100%',
              maxHeight: '92vh',
              overflow: 'auto',
            }}
          >
            <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
              <strong style={{ fontSize: 13.5 }}>{lightbox.caption}</strong>
              <button
                type="button"
                className="btn sm"
                onClick={() => setLightbox(null)}
                aria-label="Close screenshot preview"
              >
                <X size={14} /> Close
              </button>
            </div>
            <img src={lightbox.src} alt={lightbox.caption} className="evidence-img" />
          </div>
        </div>
      )}
    </div>
  );
}

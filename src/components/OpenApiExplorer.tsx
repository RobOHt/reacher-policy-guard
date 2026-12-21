import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Filter,
  Layers,
  Search,
  ShieldCheck,
  Terminal,
  X,
  Zap,
} from 'lucide-react';
import rawOpenApiData from '../data/openapi-index.json';
import type { OpenApiEndpoint, OpenApiIndex } from '../types';

const openapiData = rawOpenApiData as OpenApiIndex;

const METHODS = ['ALL', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;
type MethodFilter = (typeof METHODS)[number];

const PAGE_SIZE = 25;

const QUICK_SEARCH_CHIPS = [
  'target-collab',
  'image-briefs',
  'message-check',
  'samples',
  'shop-health',
  'workflows',
];

const METHOD_COLORS: Record<string, { bg: string; fg: string; border: string }> = {
  GET: { bg: '#EFF6FF', fg: '#1D63ED', border: '#BFDBFE' },
  POST: { bg: '#ECFDF5', fg: '#047857', border: '#A7F3D0' },
  PUT: { bg: '#FFFBEB', fg: '#B45309', border: '#FDE68A' },
  PATCH: { bg: '#F5F3FF', fg: '#6D28D9', border: '#DDD6FE' },
  DELETE: { bg: '#FEF2F2', fg: '#B91C1C', border: '#FECACA' },
};

const HEADER_HINTS: Record<string, string> = {
  'Idempotency-Key': 'UUID to safely retry writes without duplicates',
  'X-Dry-Run': 'Set "true" to validate payload without persisting',
  'X-Created-Via': 'Optional caller source attribution tag',
};

function getEndpointKey(ep: OpenApiEndpoint): string {
  return `${ep.m}:${ep.p}:${ep.id}`;
}

function isWriteOrIdempotent(ep: OpenApiEndpoint): boolean {
  return ep.h.includes('Idempotency-Key') || ep.h.includes('X-Dry-Run');
}

function extractPathParams(path: string): string[] {
  const matches = path.matchAll(/\{([^}]+)\}/g);
  const params: string[] = [];
  for (const m of matches) {
    if (m[1]) params.push(m[1]);
  }
  return params;
}

function renderFormattedPath(path: string): ReactNode[] {
  return path.split(/(\{[^}]+\})/g).map((segment, idx) => {
    if (segment.startsWith('{') && segment.endsWith('}')) {
      return (
        <span
          key={idx}
          style={{
            color: '#1D63ED',
            backgroundColor: '#EFF6FF',
            padding: '1px 4px',
            borderRadius: 4,
            fontWeight: 600,
          }}
        >
          {segment}
        </span>
      );
    }
    return <span key={idx}>{segment}</span>;
  });
}

function renderFormattedDescription(text: string): ReactNode[] {
  const tokens = text.split(/(``[^`]+``|`[^`]+`|\*\*[^*]+\*\*)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('``') && token.endsWith('``') && token.length > 4) {
      return (
        <code key={idx} style={styles.inlineCode}>
          {token.slice(2, -2)}
        </code>
      );
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code key={idx} style={styles.inlineCode}>
          {token.slice(1, -1)}
        </code>
      );
    }
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} style={{ color: '#0F172A', fontWeight: 600 }}>
          {token.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{token}</span>;
  });
}

function buildCurlSnippet(ep: OpenApiEndpoint, server: string, includeDryRun: boolean): string {
  const pathParams = new Set(extractPathParams(ep.p));
  const queryParams = ep.q.filter((param) => !pathParams.has(param));

  let urlPath = ep.p;
  for (const param of pathParams) {
    urlPath = urlPath.replace(`{${param}}`, `<${param}>`);
  }

  const querySuffix =
    queryParams.length > 0
      ? `?${queryParams
          .slice(0, 4)
          .map((q) => {
            if (q === 'page') return 'page=1';
            if (q === 'page_size' || q === 'limit') return `${q}=25`;
            if (q.endsWith('_only') || q.startsWith('include_')) return `${q}=true`;
            return `${q}=<${q}>`;
          })
          .join('&')}`
      : '';

  const lines: string[] = [
    `curl -X ${ep.m} "${server}${urlPath}${querySuffix}" \\`,
    `  -H "x-api-key: $REACHER_API_KEY" \\`,
    `  -H "x-shop-id: $REACHER_SHOP_ID"`,
  ];

  if (ep.h.includes('Idempotency-Key')) {
    lines[lines.length - 1] += ' \\';
    lines.push('  -H "Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000"');
  }

  if (ep.h.includes('X-Dry-Run') && includeDryRun) {
    lines[lines.length - 1] += ' \\';
    lines.push('  -H "X-Dry-Run: true"');
  }

  if (ep.h.includes('X-Created-Via')) {
    lines[lines.length - 1] += ' \\';
    lines.push('  -H "X-Created-Via: reacher-policy-guard"');
  }

  if (ep.m === 'POST' || ep.m === 'PUT' || ep.m === 'PATCH') {
    lines[lines.length - 1] += ' \\';
    lines.push('  -H "Content-Type: application/json" \\');
    const bodyExample = ep.b
      ? `{ /* ${ep.b} */ }`
      : ep.p.includes('message-check')
        ? '{"channel":"tc_invite","message":"Hey! Love your videos..."}'
        : ep.p.includes('image-briefs')
          ? '{"theme":"zine","accent_color":"#1D63ED","product_ids":["<product_id>"]}'
          : '{}';
    lines.push(`  -d '${bodyExample}'`);
  }

  return lines.join('\n');
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function OpenApiExplorer() {
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState<MethodFilter>('ALL');
  const [tagFilter, setTagFilter] = useState<string>('ALL');
  const [writeOnly, setWriteOnly] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [dryRunEnabled, setDryRunEnabled] = useState(true);

  const { tagStats, uniquePathCount, writeCapableTotal } = useMemo(() => {
    const tagMap = new Map<string, number>();
    const pathSet = new Set<string>();
    let writeCount = 0;

    for (const ep of openapiData.endpoints) {
      tagMap.set(ep.t, (tagMap.get(ep.t) ?? 0) + 1);
      pathSet.add(ep.p);
      if (isWriteOrIdempotent(ep)) {
        writeCount += 1;
      }
    }

    const sortedTags = Array.from(tagMap.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));

    return {
      tagStats: sortedTags,
      uniquePathCount: pathSet.size,
      writeCapableTotal: writeCount,
    };
  }, []);

  const { filtered, methodCounts, elapsedMs } = useMemo(() => {
    const t0 = performance.now();
    const terms = search
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter((term) => term.length > 0);

    const counts: Record<MethodFilter, number> = {
      ALL: 0,
      GET: 0,
      POST: 0,
      PUT: 0,
      PATCH: 0,
      DELETE: 0,
    };

    const matches: OpenApiEndpoint[] = [];

    for (const ep of openapiData.endpoints) {
      if (tagFilter !== 'ALL' && ep.t !== tagFilter) continue;
      if (writeOnly && !isWriteOrIdempotent(ep)) continue;

      if (terms.length > 0) {
        const haystack = `${ep.p} ${ep.s} ${ep.id} ${ep.t} ${ep.d}`.toLowerCase();
        let allMatched = true;
        for (const term of terms) {
          if (!haystack.includes(term)) {
            allMatched = false;
            break;
          }
        }
        if (!allMatched) continue;
      }

      counts.ALL += 1;
      const m = ep.m as MethodFilter;
      if (m in counts) {
        counts[m] += 1;
      }

      if (methodFilter === 'ALL' || ep.m === methodFilter) {
        matches.push(ep);
      }
    }

    const elapsed = Math.max(0.01, performance.now() - t0);
    return { filtered: matches, methodCounts: counts, elapsedMs: elapsed };
  }, [search, methodFilter, tagFilter, writeOnly]);

  const visibleEndpoints = filtered.slice(0, visibleCount);
  const remainingCount = Math.max(0, filtered.length - visibleEndpoints.length);
  const hasActiveFilters =
    search.trim().length > 0 || methodFilter !== 'ALL' || tagFilter !== 'ALL' || writeOnly;

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setVisibleCount(PAGE_SIZE);
  };

  const handleMethodChange = (method: MethodFilter) => {
    setMethodFilter(method);
    setVisibleCount(PAGE_SIZE);
  };

  const handleTagChange = (tag: string) => {
    setTagFilter(tag);
    setVisibleCount(PAGE_SIZE);
  };

  const handleWriteOnlyToggle = () => {
    setWriteOnly((prev) => !prev);
    setVisibleCount(PAGE_SIZE);
  };

  const handleResetFilters = () => {
    setSearch('');
    setMethodFilter('ALL');
    setTagFilter('ALL');
    setWriteOnly(false);
    setVisibleCount(PAGE_SIZE);
  };

  const handleCopyCurl = async (ep: OpenApiEndpoint) => {
    const key = getEndpointKey(ep);
    const snippet = buildCurlSnippet(ep, openapiData.server, dryRunEnabled);
    const ok = await copyToClipboard(snippet);
    if (ok) {
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 2000);
    }
  };

  const sourceMb = (openapiData.sourceBytes / (1024 * 1024)).toFixed(2);

  return (
    <section className="pg-openapi-explorer" style={styles.container}>
      {/* Top Telemetry Strip */}
      <div className="pg-telemetry-strip" style={styles.telemetryStrip}>
        <div style={styles.telemetryTopRow}>
          <div style={styles.telemetryTitleBlock}>
            <div style={styles.telemetryEyebrow}>
              <Zap size={13} color="#1D63ED" />
              <span>INDEXED OPENAPI EXPLORER · {openapiData.title.toUpperCase()} v{openapiData.version}</span>
            </div>
            <p style={styles.telemetrySummary}>
              Live <code style={styles.inlineCode}>docs.reacherapp.com</code> serves a{' '}
              <strong style={{ color: '#B91C1C' }}>6.78 MB single flat HTML DOM</strong> (all{' '}
              <strong>{uniquePathCount} paths / {openapiData.endpointCount} operations</strong> unvirtualized)
              that froze Chromium for <strong>&gt;30s</strong> during testing. This explorer compiles the{' '}
              {sourceMb} MB OpenAPI spec into a <strong>193 KB</strong> index across{' '}
              <strong>{tagStats.length} tags</strong> with windowed rendering and instant client-side filtering.
            </p>
          </div>
          <div style={styles.latencyBadge}>
            <Clock size={14} color="#047857" />
            <span style={{ fontWeight: 700, color: '#047857', fontVariantNumeric: 'tabular-nums' }}>
              {elapsedMs < 5 ? `${elapsedMs.toFixed(2)} ms` : `${elapsedMs.toFixed(1)} ms`}
            </span>
            <span style={{ color: '#065F46', fontSize: 11 }}>filter time (&lt;5 ms)</span>
          </div>
        </div>

        <div className="pg-telemetry-metrics" style={styles.metricsRow}>
          <div style={styles.metricPill}>
            <AlertTriangle size={13} color="#DC2626" />
            <span style={styles.metricLabel}>Live docs DOM:</span>
            <strong style={{ color: '#991B1B' }}>6.78 MB · &gt;30s freeze</strong>
          </div>
          <div style={styles.metricPill}>
            <Zap size={13} color="#1D63ED" />
            <span style={styles.metricLabel}>Compact index:</span>
            <strong style={{ color: '#0F172A' }}>193 KB (35× smaller)</strong>
          </div>
          <div style={styles.metricPill}>
            <Layers size={13} color="#475569" />
            <span style={styles.metricLabel}>Coverage:</span>
            <strong style={{ color: '#0F172A' }}>
              {openapiData.endpointCount} ops · {uniquePathCount} paths · {tagStats.length} tags
            </strong>
          </div>
          <div style={styles.metricPill}>
            <Terminal size={13} color="#475569" />
            <span style={styles.metricLabel}>Base URL:</span>
            <code style={{ ...styles.inlineCode, fontSize: 11 }}>{openapiData.server}</code>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="pg-explorer-controls" style={styles.controlsCard}>
        <div style={styles.searchRow}>
          <div style={styles.searchInputWrap}>
            <Search size={16} color="#64748B" style={styles.searchIcon} />
            <input
              type="text"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search path, summary, operationId, tag, or description (e.g. target-collab, image-briefs, dry-run)..."
              aria-label="Search Reacher API operations"
              className="pg-search-input"
              style={styles.searchInput}
            />
            {search.length > 0 && (
              <button
                type="button"
                onClick={() => handleSearchChange('')}
                aria-label="Clear search"
                style={styles.clearBtn}
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div style={styles.tagSelectWrap}>
            <Filter size={14} color="#64748B" style={styles.selectIcon} />
            <select
              value={tagFilter}
              onChange={(e) => handleTagChange(e.target.value)}
              aria-label="Filter by API tag"
              className="pg-tag-select"
              style={styles.tagSelect}
            >
              <option value="ALL">All tags ({tagStats.length})</option>
              {tagStats.map(({ tag, count }) => (
                <option key={tag} value={tag}>
                  {tag} ({count})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleWriteOnlyToggle}
            aria-pressed={writeOnly}
            className="pg-write-toggle"
            style={{
              ...styles.writeToggle,
              backgroundColor: writeOnly ? '#1D63ED' : '#FFFFFF',
              color: writeOnly ? '#FFFFFF' : '#0F172A',
              borderColor: writeOnly ? '#1D63ED' : '#CBD5E1',
            }}
          >
            <ShieldCheck size={14} color={writeOnly ? '#FFFFFF' : '#1D63ED'} />
            <span>Write / Idempotent only</span>
            <span
              style={{
                ...styles.toggleCount,
                backgroundColor: writeOnly ? 'rgba(255,255,255,0.2)' : '#F1F5F9',
                color: writeOnly ? '#FFFFFF' : '#475569',
              }}
            >
              {writeCapableTotal}
            </span>
          </button>
        </div>

        <div style={styles.filterSubRow}>
          <div style={styles.methodPillsRow} role="group" aria-label="Filter by HTTP method">
            {METHODS.map((method) => {
              const active = methodFilter === method;
              const palette = METHOD_COLORS[method] ?? {
                bg: '#F8FAFC',
                fg: '#0F172A',
                border: '#CBD5E1',
              };
              return (
                <button
                  key={method}
                  type="button"
                  onClick={() => handleMethodChange(method)}
                  style={{
                    ...styles.methodPill,
                    backgroundColor: active
                      ? method === 'ALL'
                        ? '#0F172A'
                        : palette.fg
                      : '#FFFFFF',
                    color: active ? '#FFFFFF' : method === 'ALL' ? '#334155' : palette.fg,
                    borderColor: active
                      ? method === 'ALL'
                        ? '#0F172A'
                        : palette.fg
                      : method === 'ALL'
                        ? '#CBD5E1'
                        : palette.border,
                  }}
                >
                  <span>{method}</span>
                  <span
                    style={{
                      fontSize: 11,
                      opacity: active ? 0.9 : 0.75,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {methodCounts[method]}
                  </span>
                </button>
              );
            })}
          </div>

          <div style={styles.quickChipsRow}>
            <span style={{ fontSize: 11, color: '#64748B', fontWeight: 500 }}>Try:</span>
            {QUICK_SEARCH_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => handleSearchChange(chip)}
                style={{
                  ...styles.quickChip,
                  backgroundColor: search === chip ? '#EFF6FF' : '#F8FAFC',
                  borderColor: search === chip ? '#93C5FD' : '#E2E8F0',
                  color: search === chip ? '#1D63ED' : '#475569',
                }}
              >
                {chip}
              </button>
            ))}
            {hasActiveFilters && (
              <button type="button" onClick={handleResetFilters} style={styles.resetLink}>
                Reset filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Results Header */}
      <div style={styles.resultsMeta}>
        <span>
          Showing <strong style={{ color: '#0F172A' }}>{visibleEndpoints.length}</strong> of{' '}
          <strong style={{ color: '#0F172A' }}>{filtered.length}</strong> matching operations
          {filtered.length !== openapiData.endpointCount && (
            <span style={{ color: '#64748B' }}> (filtered from {openapiData.endpointCount})</span>
          )}
        </span>
        <span style={{ fontSize: 12, color: '#64748B' }}>
          Windowed slice ({PAGE_SIZE} rows/page) · Click any row for headers, params &amp; curl
        </span>
      </div>

      {/* Endpoint Rows */}
      <div className="pg-endpoint-list" style={styles.listCard}>
        {visibleEndpoints.length === 0 ? (
          <div style={styles.emptyState}>
            <Search size={24} color="#94A3B8" />
            <div style={{ fontWeight: 600, color: '#0F172A', marginTop: 8 }}>
              No operations match your filters
            </div>
            <p style={{ margin: '4px 0 12px', fontSize: 13, color: '#64748B' }}>
              Try broadening your search query, switching HTTP method to ALL, or turning off the
              Write / Idempotent filter.
            </p>
            <button type="button" onClick={handleResetFilters} style={styles.primaryBtn}>
              Reset all filters
            </button>
          </div>
        ) : (
          visibleEndpoints.map((ep, idx) => {
            const key = getEndpointKey(ep);
            const isExpanded = expandedKey === key;
            const badgeStyle = METHOD_COLORS[ep.m] ?? {
              bg: '#F1F5F9',
              fg: '#334155',
              border: '#CBD5E1',
            };
            const pathParams = extractPathParams(ep.p);
            const pathParamSet = new Set(pathParams);
            const queryParams = ep.q.filter((q) => !pathParamSet.has(q));
            const supportsDryRun = ep.h.includes('X-Dry-Run');
            const supportsIdempotency = ep.h.includes('Idempotency-Key');
            const isMutation = ep.m === 'POST' || ep.m === 'PUT' || ep.m === 'PATCH';
            const curlSnippet = isExpanded
              ? buildCurlSnippet(ep, openapiData.server, dryRunEnabled)
              : '';

            return (
              <div
                key={key}
                style={{
                  borderTop: idx === 0 ? 'none' : '1px solid #E2E8F0',
                  backgroundColor: isExpanded ? '#FAFCFF' : '#FFFFFF',
                }}
              >
                <button
                  type="button"
                  onClick={() => setExpandedKey(isExpanded ? null : key)}
                  aria-expanded={isExpanded}
                  className="pg-endpoint-row"
                  style={styles.endpointRowBtn}
                >
                  <div style={styles.rowLeft}>
                    <span style={{ color: '#64748B', display: 'flex', alignItems: 'center' }}>
                      {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                    </span>
                    <span
                      style={{
                        ...styles.methodBadge,
                        backgroundColor: badgeStyle.bg,
                        color: badgeStyle.fg,
                        borderColor: badgeStyle.border,
                      }}
                    >
                      {ep.m}
                    </span>
                    <div style={styles.pathSummaryBlock}>
                      <div style={styles.endpointPath}>{renderFormattedPath(ep.p)}</div>
                      <div style={styles.endpointSummary}>{ep.s}</div>
                    </div>
                  </div>

                  <div style={styles.rowRight}>
                    {supportsIdempotency && (
                      <span style={styles.capBadgeBlue} title="Supports Idempotency-Key header">
                        Idempotent
                      </span>
                    )}
                    {supportsDryRun && (
                      <span style={styles.capBadgeAmber} title="Supports X-Dry-Run validation">
                        Dry-Run
                      </span>
                    )}
                    <span style={styles.tagBadge}>{ep.t}</span>
                  </div>
                </button>

                {isExpanded && (
                  <div className="pg-endpoint-drawer" style={styles.drawer}>
                    <div style={styles.drawerTopMeta}>
                      <span style={styles.metaChip}>
                        operationId: <code style={styles.inlineCode}>{ep.id}</code>
                      </span>
                      <span style={styles.metaChip}>
                        Tag: <strong style={{ color: '#0F172A' }}>{ep.t}</strong>
                      </span>
                      <span style={styles.metaChip}>
                        URL: <code style={styles.inlineCode}>{`${openapiData.server}${ep.p}`}</code>
                      </span>
                    </div>

                    <div style={styles.drawerDescription}>
                      {ep.d.trim().length > 0 ? (
                        renderFormattedDescription(ep.d)
                      ) : (
                        <span style={{ color: '#64748B', fontStyle: 'italic' }}>
                          No extended description in OpenAPI spec — see operation summary and
                          parameters below.
                        </span>
                      )}
                    </div>

                    <div style={styles.drawerGrid}>
                      {/* Headers Panel */}
                      <div style={styles.drawerPanel}>
                        <div style={styles.panelHeading}>Required &amp; Supported Headers</div>
                        <div style={styles.headerList}>
                          <div style={styles.headerItem}>
                            <code style={styles.headerName}>x-api-key</code>
                            <span style={styles.requiredTag}>Required</span>
                            <span style={styles.headerDesc}>Public API key (read / read_write)</span>
                          </div>
                          <div style={styles.headerItem}>
                            <code style={styles.headerName}>x-shop-id</code>
                            <span style={styles.requiredTag}>Required</span>
                            <span style={styles.headerDesc}>Target TikTok Shop ID</span>
                          </div>
                          {isMutation && (
                            <div style={styles.headerItem}>
                              <code style={styles.headerName}>Content-Type</code>
                              <span style={styles.optionalTag}>application/json</span>
                              <span style={styles.headerDesc}>JSON request payload</span>
                            </div>
                          )}
                          {ep.h.map((header) => (
                            <div key={header} style={styles.headerItem}>
                              <code style={styles.headerName}>{header}</code>
                              <span style={styles.specialHeaderTag}>Supported</span>
                              <span style={styles.headerDesc}>
                                {HEADER_HINTS[header] ?? 'Operation-specific control header'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Params & Body Schema Panel */}
                      <div style={styles.drawerPanel}>
                        <div style={styles.panelHeading}>Parameters &amp; Request Body Schema</div>
                        <div style={styles.paramGroup}>
                          <span style={styles.paramLabel}>Path parameters</span>
                          {pathParams.length > 0 ? (
                            <div style={styles.chipWrap}>
                              {pathParams.map((p) => (
                                <code key={p} style={styles.pathParamChip}>
                                  {`{${p}}`}
                                </code>
                              ))}
                            </div>
                          ) : (
                            <span style={styles.mutedValue}>None</span>
                          )}
                        </div>

                        <div style={styles.paramGroup}>
                          <span style={styles.paramLabel}>Query parameters ({queryParams.length})</span>
                          {queryParams.length > 0 ? (
                            <div style={styles.chipWrap}>
                              {queryParams.map((q) => (
                                <code key={q} style={styles.queryParamChip}>
                                  {q}
                                </code>
                              ))}
                            </div>
                          ) : (
                            <span style={styles.mutedValue}>None</span>
                          )}
                        </div>

                        <div style={styles.paramGroup}>
                          <span style={styles.paramLabel}>Request body schema</span>
                          {ep.b ? (
                            <code style={styles.schemaChip}>{ep.b}</code>
                          ) : isMutation ? (
                            <span style={styles.mutedValue}>
                              JSON object (<code style={styles.inlineCode}>application/json</code>)
                            </span>
                          ) : (
                            <span style={styles.mutedValue}>None (no request body)</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Curl Snippet */}
                    <div style={styles.curlBox}>
                      <div style={styles.curlHeader}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <Terminal size={14} color="#93C5FD" />
                          <span style={{ fontSize: 12, fontWeight: 600, color: '#E2E8F0' }}>
                            cURL Request Snippet
                          </span>
                          {supportsDryRun && (
                            <label style={styles.dryRunCheckbox}>
                              <input
                                type="checkbox"
                                checked={dryRunEnabled}
                                onChange={(e) => setDryRunEnabled(e.target.checked)}
                              />
                              <span>Include X-Dry-Run: true</span>
                            </label>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleCopyCurl(ep)}
                          style={{
                            ...styles.copyBtn,
                            backgroundColor:
                              copiedKey === key ? '#059669' : 'rgba(255,255,255,0.1)',
                            borderColor:
                              copiedKey === key ? '#059669' : 'rgba(255,255,255,0.2)',
                          }}
                        >
                          {copiedKey === key ? (
                            <>
                              <Check size={13} />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy size={13} />
                              <span>Copy curl</span>
                            </>
                          )}
                        </button>
                      </div>
                      <pre style={styles.curlPre}>
                        <code>{curlSnippet}</code>
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Windowed Pagination Footer */}
      {remainingCount > 0 && (
        <div style={styles.paginationFooter}>
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
            className="pg-show-more-btn"
            style={styles.showMoreBtn}
          >
            Show {Math.min(PAGE_SIZE, remainingCount)} more ({remainingCount} remaining)
          </button>
        </div>
      )}
    </section>
  );
}

const styles: Record<string, CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
    color: '#0F172A',
    fontFamily:
      'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  },
  telemetryStrip: {
    backgroundColor: '#FFFFFF',
    border: '1px solid #E2E8F0',
    borderRadius: 12,
    padding: '14px 16px',
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
  },
  telemetryTopRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 14,
    flexWrap: 'wrap',
  },
  telemetryTitleBlock: {
    flex: '1 1 480px',
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  telemetryEyebrow: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: '0.06em',
    color: '#1D63ED',
  },
  telemetrySummary: {
    margin: 0,
    fontSize: 13,
    lineHeight: 1.5,
    color: '#334155',
  },
  latencyBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '6px 12px',
    borderRadius: 999,
    backgroundColor: '#ECFDF5',
    border: '1px solid #A7F3D0',
    fontSize: 12,
    whiteSpace: 'nowrap',
  },
  metricsRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 8,
    borderTop: '1px solid #F1F5F9',
  },
  metricPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '4px 10px',
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    border: '1px solid #E2E8F0',
    fontSize: 12,
  },
  metricLabel: {
    color: '#64748B',
  },
  controlsCard: {
    backgroundColor: '#FFFFFF',
    border: '1px solid #E2E8F0',
    borderRadius: 12,
    padding: 14,
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
  },
  searchRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 10,
    alignItems: 'center',
  },
  searchInputWrap: {
    position: 'relative',
    flex: '1 1 320px',
    display: 'flex',
    alignItems: 'center',
  },
  searchIcon: {
    position: 'absolute',
    left: 12,
    pointerEvents: 'none',
  },
  searchInput: {
    width: '100%',
    height: 38,
    padding: '0 34px 0 36px',
    borderRadius: 8,
    border: '1px solid #CBD5E1',
    backgroundColor: '#FFFFFF',
    color: '#0F172A',
    fontSize: 13,
    outline: 'none',
    boxSizing: 'border-box',
  },
  clearBtn: {
    position: 'absolute',
    right: 8,
    border: 'none',
    background: '#F1F5F9',
    color: '#475569',
    borderRadius: 6,
    width: 22,
    height: 22,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  },
  tagSelectWrap: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    flex: '0 1 230px',
    minWidth: 190,
  },
  selectIcon: {
    position: 'absolute',
    left: 10,
    pointerEvents: 'none',
  },
  tagSelect: {
    width: '100%',
    height: 38,
    padding: '0 12px 0 30px',
    borderRadius: 8,
    border: '1px solid #CBD5E1',
    backgroundColor: '#FFFFFF',
    color: '#0F172A',
    fontSize: 13,
    cursor: 'pointer',
  },
  writeToggle: {
    height: 38,
    padding: '0 12px',
    borderRadius: 8,
    border: '1px solid #CBD5E1',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  toggleCount: {
    fontSize: 11,
    fontWeight: 700,
    padding: '1px 6px',
    borderRadius: 999,
    fontVariantNumeric: 'tabular-nums',
  },
  filterSubRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  methodPillsRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 6,
  },
  methodPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '5px 10px',
    borderRadius: 999,
    border: '1px solid #CBD5E1',
    fontSize: 12,
    fontWeight: 700,
    cursor: 'pointer',
    letterSpacing: '0.02em',
  },
  quickChipsRow: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  quickChip: {
    padding: '3px 8px',
    borderRadius: 6,
    border: '1px solid #E2E8F0',
    fontSize: 11,
    fontWeight: 500,
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    cursor: 'pointer',
  },
  resetLink: {
    border: 'none',
    background: 'none',
    color: '#1D63ED',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    padding: '2px 4px',
    textDecoration: 'underline',
  },
  resultsMeta: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    fontSize: 13,
    color: '#475569',
    padding: '0 2px',
  },
  listCard: {
    backgroundColor: '#FFFFFF',
    border: '1px solid #E2E8F0',
    borderRadius: 12,
    overflow: 'hidden',
    boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
  },
  emptyState: {
    padding: '40px 20px',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  primaryBtn: {
    padding: '8px 14px',
    borderRadius: 8,
    border: 'none',
    backgroundColor: '#1D63ED',
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  endpointRowBtn: {
    width: '100%',
    border: 'none',
    background: 'transparent',
    padding: '11px 14px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    textAlign: 'left',
    cursor: 'pointer',
    flexWrap: 'wrap',
  },
  rowLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
    flex: '1 1 360px',
  },
  methodBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 56,
    padding: '3px 7px',
    borderRadius: 6,
    border: '1px solid',
    fontSize: 11,
    fontWeight: 700,
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    flexShrink: 0,
  },
  pathSummaryBlock: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    minWidth: 0,
  },
  endpointPath: {
    fontSize: 13,
    fontWeight: 600,
    color: '#0F172A',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    wordBreak: 'break-word',
  },
  endpointSummary: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 1.35,
  },
  rowRight: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
  },
  capBadgeBlue: {
    fontSize: 11,
    fontWeight: 600,
    color: '#1D63ED',
    backgroundColor: '#EFF6FF',
    border: '1px solid #BFDBFE',
    padding: '2px 7px',
    borderRadius: 999,
  },
  capBadgeAmber: {
    fontSize: 11,
    fontWeight: 600,
    color: '#B45309',
    backgroundColor: '#FFFBEB',
    border: '1px solid #FDE68A',
    padding: '2px 7px',
    borderRadius: 999,
  },
  tagBadge: {
    fontSize: 11,
    fontWeight: 600,
    color: '#475569',
    backgroundColor: '#F1F5F9',
    border: '1px solid #E2E8F0',
    padding: '2px 8px',
    borderRadius: 999,
  },
  drawer: {
    padding: '0 16px 16px 40px',
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  drawerTopMeta: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 4,
  },
  metaChip: {
    fontSize: 12,
    color: '#64748B',
    backgroundColor: '#FFFFFF',
    border: '1px solid #E2E8F0',
    borderRadius: 6,
    padding: '3px 8px',
  },
  drawerDescription: {
    fontSize: 13,
    lineHeight: 1.55,
    color: '#334155',
    backgroundColor: '#FFFFFF',
    border: '1px solid #E2E8F0',
    borderRadius: 8,
    padding: '10px 12px',
  },
  inlineCode: {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    fontSize: '0.9em',
    backgroundColor: '#F1F5F9',
    color: '#0F172A',
    padding: '1px 5px',
    borderRadius: 4,
  },
  drawerGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
    gap: 12,
  },
  drawerPanel: {
    backgroundColor: '#FFFFFF',
    border: '1px solid #E2E8F0',
    borderRadius: 8,
    padding: 12,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  panelHeading: {
    fontSize: 11,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    color: '#64748B',
  },
  headerList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  headerItem: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    fontSize: 12,
  },
  headerName: {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    fontSize: 12,
    fontWeight: 600,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
    border: '1px solid #E2E8F0',
    padding: '1px 6px',
    borderRadius: 4,
  },
  requiredTag: {
    fontSize: 10,
    fontWeight: 700,
    color: '#B91C1C',
    backgroundColor: '#FEF2F2',
    padding: '1px 6px',
    borderRadius: 999,
  },
  optionalTag: {
    fontSize: 10,
    fontWeight: 700,
    color: '#475569',
    backgroundColor: '#F1F5F9',
    padding: '1px 6px',
    borderRadius: 999,
  },
  specialHeaderTag: {
    fontSize: 10,
    fontWeight: 700,
    color: '#1D63ED',
    backgroundColor: '#EFF6FF',
    padding: '1px 6px',
    borderRadius: 999,
  },
  headerDesc: {
    color: '#64748B',
    fontSize: 12,
  },
  paramGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  paramLabel: {
    fontSize: 11,
    fontWeight: 600,
    color: '#475569',
  },
  chipWrap: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 5,
  },
  pathParamChip: {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    fontSize: 11,
    fontWeight: 600,
    color: '#1D63ED',
    backgroundColor: '#EFF6FF',
    border: '1px solid #BFDBFE',
    padding: '2px 6px',
    borderRadius: 5,
  },
  queryParamChip: {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    fontSize: 11,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
    border: '1px solid #CBD5E1',
    padding: '2px 6px',
    borderRadius: 5,
  },
  schemaChip: {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    fontSize: 12,
    fontWeight: 600,
    color: '#6D28D9',
    backgroundColor: '#F5F3FF',
    border: '1px solid #DDD6FE',
    padding: '3px 8px',
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  mutedValue: {
    fontSize: 12,
    color: '#64748B',
  },
  curlBox: {
    backgroundColor: '#0F172A',
    borderRadius: 10,
    overflow: 'hidden',
    border: '1px solid #1E293B',
  },
  curlHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    padding: '8px 12px',
    backgroundColor: '#1E293B',
    borderBottom: '1px solid #334155',
  },
  dryRunCheckbox: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    fontSize: 11,
    color: '#CBD5E1',
    cursor: 'pointer',
    marginLeft: 6,
  },
  copyBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    padding: '4px 10px',
    borderRadius: 6,
    border: '1px solid',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  },
  curlPre: {
    margin: 0,
    padding: '12px 14px',
    overflowX: 'auto',
    fontSize: 12,
    lineHeight: 1.55,
    color: '#E2E8F0',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  },
  paginationFooter: {
    display: 'flex',
    justifyContent: 'center',
    paddingTop: 4,
  },
  showMoreBtn: {
    padding: '9px 18px',
    borderRadius: 8,
    border: '1px solid #CBD5E1',
    backgroundColor: '#FFFFFF',
    color: '#0F172A',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
  },
};

export default OpenApiExplorer;

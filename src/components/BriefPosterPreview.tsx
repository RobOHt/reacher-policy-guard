import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  Eye,
  Film,
  Package,
  Palette,
  Pencil,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type {
  ImageBriefHook,
  ImageBriefPayload,
  PolicyFinding,
  RiskCategory,
  Severity,
} from '../types';

export interface BriefPosterPreviewProps {
  brief: ImageBriefPayload;
  onUpdateBrief: (next: ImageBriefPayload) => void;
  screenHook: (text: string) => { safe: boolean; findings: PolicyFinding[]; severity: Severity };
}

const ACCENT_SWATCHES = [
  { name: 'Reacher Blue', hex: '#1D63ED' },
  { name: 'Editorial Coral', hex: '#E11D48' },
  { name: 'Creator Emerald', hex: '#059669' },
  { name: 'Studio Violet', hex: '#7C3AED' },
  { name: 'Sunset Amber', hex: '#D97706' },
  { name: 'Carbon Ink', hex: '#0F172A' },
];

const CATEGORY_LABELS: Record<RiskCategory, string> = {
  medical_claim: 'Medical claim',
  paid_review: 'Paid review',
  off_platform_redirect: 'Off-platform redirect',
  portal_blocked_keyword: 'Portal blocked keyword',
  income_claim: 'Income claim',
  unsubstantiated_ranking: 'Unsubstantiated ranking',
  expired_promo: 'Expired discount',
  brand_safety: 'Brand safety',
  music_rights: 'Music rights',
};

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}

function formatViews(views: number): string {
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1)}M`;
  if (views >= 1_000) return `${(views / 1_000).toFixed(1)}K`;
  return String(views);
}

function formatHandle(handle: string): string {
  const trimmed = handle.trim();
  if (!trimmed) return '@creator';
  return trimmed.startsWith('@') ? trimmed : `@${trimmed}`;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
  }
  return [29, 99, 237];
}

function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHexRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getContrastInk(hex: string): string {
  const [r, g, b] = parseHexRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#0F172A' : '#FFFFFF';
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getPrimaryFlagLabel(findings: PolicyFinding[]): string {
  const first = findings[0];
  if (!first) return 'Brand safety';
  return CATEGORY_LABELS[first.category] ?? first.title;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

interface ScreenedHookEntry {
  hook: ImageBriefHook;
  screening: { safe: boolean; findings: PolicyFinding[]; severity: Severity };
}

function buildStandaloneHtmlPoster(
  brief: ImageBriefPayload,
  approvedEntries: ScreenedHookEntry[],
  forcedFlaggedEntries: ScreenedHookEntry[],
): string {
  const isDark = brief.theme === 'editorial-dark';
  const accent = brief.accentColor || '#1D63ED';
  const accentInk = getContrastInk(accent);
  const accentSoft = hexToRgba(accent, isDark ? 0.2 : 0.12);
  const accentBorder = hexToRgba(accent, isDark ? 0.45 : 0.35);

  const guardBannerHtml =
    forcedFlaggedEntries.length > 0
      ? `<div class="guard-banner">
          <strong>POLICY GUARD WARNING:</strong> ${forcedFlaggedEntries.length} flagged hook${
            forcedFlaggedEntries.length > 1 ? 's' : ''
          } forcibly approved (${escapeHtml(
            Array.from(
              new Set(forcedFlaggedEntries.map((e) => getPrimaryFlagLabel(e.screening.findings))),
            ).join(', '),
          )}). Clear before DMing creators.
        </div>`
      : '';

  const supportingHtml =
    brief.supportingProducts.length > 0
      ? `<div class="section">
          <div class="section-label">SUPPORTING SKUS TO BUNDLE</div>
          <div class="chip-row">
            ${brief.supportingProducts
              .map((item) => `<span class="chip">${escapeHtml(item)}</span>`)
              .join('')}
          </div>
        </div>`
      : '';

  const hooksHtml =
    approvedEntries.length > 0
      ? approvedEntries
          .map(
            ({ hook, screening }) => `<div class="hook-card ${screening.safe ? '' : 'hook-flagged'}">
              <div class="hook-quote">&ldquo;${escapeHtml(hook.text)}&rdquo;</div>
              <div class="hook-meta">
                <span>${escapeHtml(formatHandle(hook.creatorHandle))}</span>
                <span>${escapeHtml(formatCurrency(hook.sourceVideoGmv))} GMV &middot; ${escapeHtml(
                  formatViews(hook.sourceViews),
                )} views</span>
                ${
                  screening.safe
                    ? '<span class="safe-tag">SCREENED</span>'
                    : `<span class="flag-tag">FLAGGED: ${escapeHtml(
                        getPrimaryFlagLabel(screening.findings),
                      )}</span>`
                }
              </div>
            </div>`,
          )
          .join('')
      : `<div class="empty-hooks">No winning hooks approved yet.</div>`;

  const benefitsHtml = brief.benefits
    .map((b) => `<li><span class="dot"></span><span>${escapeHtml(b)}</span></li>`)
    .join('');

  const ideasHtml = brief.contentIdeas
    .map(
      (idea, idx) => `<div class="idea-row">
        <span class="idea-num">0${idx + 1}</span>
        <span>${escapeHtml(idea)}</span>
      </div>`,
    )
    .join('');

  const voiceHtml = brief.brandVoice
    .map((v) => `<span class="voice-chip">${escapeHtml(v)}</span>`)
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:;" />
  <title>${escapeHtml(brief.heroProduct.name)} — Creator Image Brief (${escapeHtml(brief.theme)})</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: ${isDark ? '#020617' : '#E2E8F0'};
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }
    .poster {
      width: 420px;
      min-height: 746px;
      border-radius: 22px;
      overflow: hidden;
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding: 20px;
      color: ${isDark ? '#F8FAFC' : '#0F172A'};
      background: ${
        isDark
          ? `radial-gradient(circle at 90% 8%, ${hexToRgba(accent, 0.28)}, transparent 44%), linear-gradient(165deg, #090D16 0%, #0F172A 60%, #111827 100%)`
          : `radial-gradient(#CBD5E1 0.8px, transparent 0.8px), #FFFDF7`
      };
      background-size: ${isDark ? 'auto' : '14px 14px'};
      border: ${isDark ? `1px solid ${hexToRgba(accent, 0.4)}` : '2px solid #0F172A'};
      box-shadow: 0 24px 48px rgba(15, 23, 42, 0.28);
    }
    .accent-bar {
      position: absolute;
      top: 0; left: 0; right: 0;
      height: 6px;
      background: ${accent};
    }
    .guard-banner {
      background: #DC2626;
      color: #FFFFFF;
      font-size: 11px;
      line-height: 1.4;
      padding: 9px 11px;
      border-radius: 10px;
      border: 1px solid #FCA5A5;
    }
    .kicker-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-top: 2px;
    }
    .kicker {
      display: inline-block;
      background: ${accent};
      color: ${accentInk};
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      padding: 4px 10px;
      border-radius: 999px;
    }
    .template-tag {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: ${isDark ? '#94A3B8' : '#64748B'};
    }
    .tagline {
      font-size: 12px;
      color: ${isDark ? '#CBD5E1' : '#475569'};
      line-height: 1.4;
    }
    .hero-card {
      background: ${isDark ? 'rgba(255,255,255,0.06)' : '#FFFFFF'};
      border: ${isDark ? '1px solid rgba(255,255,255,0.14)' : '2px solid #0F172A'};
      border-radius: 14px;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      box-shadow: ${isDark ? 'none' : `4px 4px 0 ${accent}`};
    }
    .hero-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
    }
    .hero-badge {
      display: inline-block;
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.06em;
      color: ${isDark ? '#F8FAFC' : accent};
      background: ${accentSoft};
      border: 1px solid ${accentBorder};
      padding: 2px 8px;
      border-radius: 6px;
      margin-bottom: 5px;
    }
    .hero-name {
      font-size: 19px;
      font-weight: 800;
      line-height: 1.18;
      letter-spacing: -0.02em;
    }
    .hero-sub {
      font-size: 11px;
      color: ${isDark ? '#94A3B8' : '#64748B'};
      margin-top: 3px;
    }
    .comm-badge {
      background: ${accent};
      color: ${accentInk};
      border-radius: 12px;
      padding: 8px 10px;
      text-align: center;
      min-width: 78px;
      flex-shrink: 0;
    }
    .comm-rate { font-size: 18px; font-weight: 900; line-height: 1; }
    .comm-label { font-size: 9px; font-weight: 700; letter-spacing: 0.06em; margin-top: 3px; opacity: 0.92; }
    .hero-meta-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-top: 8px;
      border-top: 1px dashed ${isDark ? 'rgba(255,255,255,0.16)' : '#CBD5E1'};
      font-size: 12px;
      font-weight: 700;
    }
    .social-proof {
      background: ${accentSoft};
      border-left: 3px solid ${accent};
      border-radius: 8px;
      padding: 9px 11px;
      font-size: 12px;
      font-weight: 600;
      line-height: 1.4;
    }
    .section { display: flex; flex-direction: column; gap: 7px; }
    .section-label {
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: ${isDark ? '#94A3B8' : '#475569'};
    }
    .chip-row { display: flex; flex-wrap: wrap; gap: 6px; }
    .chip {
      font-size: 11px;
      font-weight: 600;
      padding: 4px 8px;
      border-radius: 7px;
      background: ${isDark ? 'rgba(255,255,255,0.08)' : '#FFFFFF'};
      border: 1px solid ${isDark ? 'rgba(255,255,255,0.15)' : '#CBD5E1'};
    }
    ul.benefits { list-style: none; display: flex; flex-direction: column; gap: 5px; }
    ul.benefits li {
      display: flex; align-items: flex-start; gap: 8px;
      font-size: 12px; line-height: 1.4;
    }
    .dot {
      width: 6px; height: 6px; border-radius: 999px;
      background: ${accent};
      margin-top: 6px; flex-shrink: 0;
    }
    .hook-card {
      background: ${isDark ? 'rgba(255,255,255,0.06)' : '#FFFFFF'};
      border: 1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#CBD5E1'};
      border-radius: 10px;
      padding: 9px 11px;
    }
    .hook-flagged {
      border-color: #EF4444;
      background: ${isDark ? 'rgba(220,38,38,0.18)' : '#FEF2F2'};
    }
    .hook-quote { font-size: 12px; font-weight: 600; line-height: 1.4; }
    .hook-meta {
      margin-top: 5px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
      font-size: 10px;
      color: ${isDark ? '#94A3B8' : '#64748B'};
    }
    .safe-tag {
      background: #059669; color: #FFFFFF; font-weight: 700;
      padding: 1px 6px; border-radius: 999px; font-size: 9px;
    }
    .flag-tag {
      background: #DC2626; color: #FFFFFF; font-weight: 700;
      padding: 1px 6px; border-radius: 999px; font-size: 9px;
    }
    .empty-hooks {
      font-size: 12px; color: ${isDark ? '#94A3B8' : '#64748B'};
      border: 1px dashed ${isDark ? 'rgba(255,255,255,0.2)' : '#CBD5E1'};
      border-radius: 10px; padding: 10px; text-align: center;
    }
    .idea-row {
      display: flex; gap: 8px; align-items: flex-start;
      font-size: 12px; line-height: 1.4;
      background: ${isDark ? 'rgba(255,255,255,0.05)' : '#FFFFFF'};
      border: 1px solid ${isDark ? 'rgba(255,255,255,0.1)' : '#E2E8F0'};
      border-radius: 8px;
      padding: 7px 9px;
    }
    .idea-num {
      font-size: 10px; font-weight: 800; color: ${accentInk}; background: ${accent};
      border-radius: 5px; padding: 2px 5px; flex-shrink: 0; margin-top: 1px;
    }
    .footer {
      margin-top: auto;
      padding-top: 10px;
      border-top: 1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#E2E8F0'};
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
    }
    .voice-chip {
      font-size: 10px; font-weight: 600;
      padding: 2px 7px; border-radius: 999px;
      background: ${isDark ? 'rgba(255,255,255,0.1)' : '#F1F5F9'};
      color: ${isDark ? '#E2E8F0' : '#334155'};
    }
    .footer-note { font-size: 10px; color: ${isDark ? '#94A3B8' : '#64748B'}; font-weight: 600; }
    @media print {
      body { background: #FFFFFF; padding: 0; }
      .poster { box-shadow: none; }
    }
  </style>
</head>
<body>
  <article class="poster">
    <div class="accent-bar"></div>
    ${guardBannerHtml}
    <div class="kicker-row">
      <span class="kicker">${escapeHtml(brief.kicker)}</span>
      <span class="template-tag">${escapeHtml(brief.heroProduct.brand)} &middot; ${escapeHtml(brief.theme)}</span>
    </div>
    <p class="tagline">${escapeHtml(brief.shopTagline)}</p>

    <div class="hero-card">
      <div class="hero-top">
        <div>
          <span class="hero-badge">HERO PRODUCT &middot; ${escapeHtml(brief.heroProduct.packFamily)}</span>
          <h1 class="hero-name">${escapeHtml(brief.heroProduct.name)}</h1>
          <div class="hero-sub">${escapeHtml(brief.heroProduct.category)}</div>
        </div>
        <div class="comm-badge">
          <div class="comm-rate">${escapeHtml(String(brief.heroProduct.commissionRate))}%</div>
          <div class="comm-label">COMMISSION</div>
        </div>
      </div>
      <div class="hero-meta-row">
        <span>Retail Price: ${escapeHtml(brief.heroProduct.price)}</span>
        <span style="color:${accent}">DM-Ready Brief</span>
      </div>
    </div>

    ${supportingHtml}

    <div class="social-proof">${escapeHtml(brief.socialProof)}</div>

    <div class="section">
      <div class="section-label">KEY PRODUCT BENEFITS</div>
      <ul class="benefits">${benefitsHtml}</ul>
    </div>

    <div class="section">
      <div class="section-label">APPROVED WINNING HOOKS (${approvedEntries.length})</div>
      ${hooksHtml}
    </div>

    <div class="section">
      <div class="section-label">ONE-TAKE PHONE-FILMABLE IDEAS</div>
      ${ideasHtml}
    </div>

    <div class="footer">
      <div class="chip-row">${voiceHtml}</div>
      <span class="footer-note">9:16 OFFLINE POSTER &middot; CSP-SAFE</span>
    </div>
  </article>
</body>
</html>`;
}

export function BriefPosterPreview({
  brief,
  onUpdateBrief,
  screenHook,
}: BriefPosterPreviewProps) {
  const [editingHookId, setEditingHookId] = useState<string | null>(null);
  const [draftHookText, setDraftHookText] = useState('');
  const [knownSupporting, setKnownSupporting] = useState<string[]>(brief.supportingProducts);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [showJsonDrawer, setShowJsonDrawer] = useState(false);
  const [downloadedHtml, setDownloadedHtml] = useState(false);

  useEffect(() => {
    setEditingHookId(null);
    setDraftHookText('');
    setKnownSupporting(brief.supportingProducts);
  }, [brief.id]);

  useEffect(() => {
    setKnownSupporting((prev) => {
      const missing = brief.supportingProducts.filter((p) => !prev.includes(p));
      return missing.length > 0 ? [...prev, ...missing] : prev;
    });
  }, [brief.supportingProducts]);

  const screenedEntries = useMemo<ScreenedHookEntry[]>(() => {
    return brief.winningHooks.map((hook) => ({
      hook,
      screening: screenHook(hook.text),
    }));
  }, [brief.winningHooks, screenHook]);

  const draftScreening = useMemo(() => {
    if (editingHookId === null) return null;
    return screenHook(draftHookText);
  }, [editingHookId, draftHookText, screenHook]);

  const approvedEntries = useMemo(
    () => screenedEntries.filter((entry) => entry.hook.decision === 'approved'),
    [screenedEntries],
  );

  const forcedFlaggedApproved = useMemo(
    () => approvedEntries.filter((entry) => !entry.screening.safe),
    [approvedEntries],
  );

  const flaggedTotal = useMemo(
    () => screenedEntries.filter((entry) => !entry.screening.safe).length,
    [screenedEntries],
  );

  const rejectedTotal = useMemo(
    () => screenedEntries.filter((entry) => entry.hook.decision === 'rejected').length,
    [screenedEntries],
  );

  const sanitizedApiPayload = useMemo(() => {
    return {
      brief_id: brief.id,
      theme: brief.theme,
      accent_color: brief.accentColor,
      hero_product: {
        name: brief.heroProduct.name,
        brand: brief.heroProduct.brand,
        price: brief.heroProduct.price,
        category: brief.heroProduct.category,
        pack_family: brief.heroProduct.packFamily,
        commission_rate: brief.heroProduct.commissionRate,
      },
      supporting_products: brief.supportingProducts,
      kicker: brief.kicker,
      shop_tagline: brief.shopTagline,
      social_proof: brief.socialProof,
      benefits: brief.benefits,
      content_ideas: brief.contentIdeas,
      brand_voice: brief.brandVoice,
      winning_hooks: approvedEntries.map(({ hook }) => ({
        id: hook.id,
        text: hook.text,
        creator_handle: formatHandle(hook.creatorHandle),
        source_video_gmv: hook.sourceVideoGmv,
        source_views: hook.sourceViews,
      })),
      policy_guard_audit: {
        screened_hooks_total: brief.winningHooks.length,
        approved_hooks_shipped: approvedEntries.length,
        rejected_or_held_hooks: brief.winningHooks.length - approvedEntries.length,
        flagged_overrides_count: forcedFlaggedApproved.length,
        clean_for_creator_dm: forcedFlaggedApproved.length === 0,
      },
    };
  }, [brief, approvedEntries, forcedFlaggedApproved.length]);

  const setHookDecision = (hookId: string, decision: 'approved' | 'rejected') => {
    onUpdateBrief({
      ...brief,
      winningHooks: brief.winningHooks.map((h) => (h.id === hookId ? { ...h, decision } : h)),
    });
  };

  const handleStartEdit = (hook: ImageBriefHook) => {
    setEditingHookId(hook.id);
    setDraftHookText(hook.text);
  };

  const handleSaveEdit = (hookId: string, approveAfterSave: boolean) => {
    const cleaned = draftHookText.trim();
    if (!cleaned) return;
    onUpdateBrief({
      ...brief,
      winningHooks: brief.winningHooks.map((h) =>
        h.id === hookId
          ? {
              ...h,
              text: cleaned,
              decision: approveAfterSave ? 'approved' : h.decision,
            }
          : h,
      ),
    });
    setEditingHookId(null);
    setDraftHookText('');
  };

  const handleAutoScreenHooks = () => {
    onUpdateBrief({
      ...brief,
      winningHooks: screenedEntries.map(({ hook, screening }) => ({
        ...hook,
        decision: screening.safe ? 'approved' : 'rejected',
      })),
    });
  };

  const handleToggleSupportingProduct = (productName: string) => {
    const exists = brief.supportingProducts.includes(productName);
    const nextSupporting = exists
      ? brief.supportingProducts.filter((p) => p !== productName)
      : [...brief.supportingProducts, productName];
    onUpdateBrief({
      ...brief,
      supportingProducts: nextSupporting,
    });
  };

  const handleCopySanitizedPayload = async () => {
    const json = JSON.stringify(sanitizedApiPayload, null, 2);
    const ok = await copyText(json);
    if (ok) {
      setCopiedPayload(true);
      window.setTimeout(() => setCopiedPayload(false), 2000);
    }
  };

  const handleDownloadHtmlPoster = () => {
    const html = buildStandaloneHtmlPoster(brief, approvedEntries, forcedFlaggedApproved);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const slug = brief.heroProduct.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${slug || 'reacher-brief'}-${brief.theme}-poster.html`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);

    setDownloadedHtml(true);
    window.setTimeout(() => setDownloadedHtml(false), 2200);
  };

  const isDark = brief.theme === 'editorial-dark';
  const accent = brief.accentColor || '#1D63ED';
  const accentInk = getContrastInk(accent);
  const accentSoft = hexToRgba(accent, isDark ? 0.2 : 0.11);
  const accentBorder = hexToRgba(accent, isDark ? 0.45 : 0.35);

  const swatchList = useMemo(() => {
    const hasCurrent = ACCENT_SWATCHES.some(
      (s) => s.hex.toLowerCase() === accent.toLowerCase(),
    );
    return hasCurrent
      ? ACCENT_SWATCHES
      : [{ name: 'Custom', hex: accent }, ...ACCENT_SWATCHES];
  }, [accent]);

  return (
    <section className="pg-brief-poster-preview" style={styles.container}>
      {/* Top Gap Context Strip */}
      <div className="pg-brief-gap-banner" style={styles.gapBanner}>
        <div style={styles.gapBannerContent}>
          <div style={styles.gapEyebrow}>
            <Sparkles size={13} color="#1D63ED" />
            <span>SOLVES BRIEF-CREATION SKILL GAP · STEP 3 &amp; STEP 4</span>
          </div>
          <p style={styles.gapQuote}>
            Reacher&apos;s <code style={styles.inlineCode}>brief-creation/SKILL.md</code> notes:{' '}
            <em>
              &ldquo;The API returns brief content as structured JSON, not as a picture. There is no
              render, preview, export or screenshot endpoint on either brief type.&rdquo;
            </em>{' '}
            Screen winning hooks for policy landmines on the left and render/export a CSP-safe 9:16
            creator poster on the right.
          </p>
        </div>

        <div style={styles.statusSummaryPills}>
          <span style={styles.summaryPillGreen}>
            <CheckCircle2 size={13} />
            {approvedEntries.length} approved
          </span>
          <span
            style={flaggedTotal > 0 ? styles.summaryPillRed : styles.summaryPillNeutral}
          >
            <ShieldAlert size={13} />
            {flaggedTotal} flagged
          </span>
          <span style={styles.summaryPillNeutral}>
            <XCircle size={13} />
            {rejectedTotal} rejected
          </span>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="pg-brief-workspace" style={styles.workspace}>
        {/* LEFT COLUMN: Screener & Controls */}
        <div className="pg-brief-left-col" style={styles.leftColumn}>
          {/* Winning-Hook Brand Safety Screener */}
          <div style={styles.card}>
            <div style={styles.cardHeader}>
              <div>
                <h3 style={styles.cardTitle}>Winning-Hook Brand Safety Screener</h3>
                <p style={styles.cardSubtitle}>
                  Audit historical high-GMV hooks before shipping them to creators in DMs.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAutoScreenHooks}
                style={styles.autoScreenBtn}
                title="Approve all policy-safe hooks and reject flagged hooks"
              >
                <ShieldCheck size={14} />
                <span>Auto-screen all</span>
              </button>
            </div>

            <div style={styles.hookList}>
              {screenedEntries.map(({ hook, screening }) => {
                const decision = hook.decision ?? 'pending';
                const isEditing = editingHookId === hook.id;
                const isForcedOverride = decision === 'approved' && !screening.safe;
                const flagLabel = getPrimaryFlagLabel(screening.findings);

                return (
                  <div
                    key={hook.id}
                    className="pg-hook-screener-card"
                    style={{
                      ...styles.hookCard,
                      borderColor: isForcedOverride
                        ? '#EF4444'
                        : decision === 'approved'
                          ? '#86EFAC'
                          : decision === 'rejected'
                            ? '#E2E8F0'
                            : !screening.safe
                              ? '#FECACA'
                              : '#E2E8F0',
                      backgroundColor: isForcedOverride
                        ? '#FEF2F2'
                        : decision === 'rejected'
                          ? '#F8FAFC'
                          : '#FFFFFF',
                    }}
                  >
                    {/* Hook Top Row */}
                    <div style={styles.hookMetaRow}>
                      <div style={styles.hookCreatorInfo}>
                        <span style={styles.handleText}>{formatHandle(hook.creatorHandle)}</span>
                        <span style={styles.gmvChip}>{formatCurrency(hook.sourceVideoGmv)} GMV</span>
                        <span style={styles.viewsText}>{formatViews(hook.sourceViews)} views</span>
                      </div>

                      <div style={styles.badgeCluster}>
                        {screening.safe ? (
                          <span style={styles.safeBadge}>
                            <ShieldCheck size={12} />
                            <span>Safe to ship</span>
                          </span>
                        ) : (
                          <span style={styles.flaggedBadge}>
                            <ShieldAlert size={12} />
                            <span>Flagged: {flagLabel}</span>
                          </span>
                        )}

                        {decision === 'approved' && (
                          <span
                            style={
                              isForcedOverride ? styles.overrideBadge : styles.decisionApproved
                            }
                          >
                            {isForcedOverride ? 'Override approved' : 'Approved'}
                          </span>
                        )}
                        {decision === 'rejected' && (
                          <span style={styles.decisionRejected}>Rejected</span>
                        )}
                        {decision === 'pending' && (
                          <span style={styles.decisionPending}>Pending</span>
                        )}
                      </div>
                    </div>

                    {/* Hook Body or Inline Editor */}
                    {isEditing ? (
                      <div style={styles.inlineEditor}>
                        <textarea
                          value={draftHookText}
                          onChange={(e) => setDraftHookText(e.target.value)}
                          rows={3}
                          aria-label="Edit winning hook text"
                          style={styles.editorTextarea}
                        />
                        {draftScreening && (
                          <div
                            style={{
                              ...styles.liveScreenHint,
                              backgroundColor: draftScreening.safe ? '#ECFDF5' : '#FEF2F2',
                              borderColor: draftScreening.safe ? '#A7F3D0' : '#FECACA',
                              color: draftScreening.safe ? '#065F46' : '#991B1B',
                            }}
                          >
                            {draftScreening.safe ? (
                              <>
                                <CheckCircle2 size={13} />
                                <span>Live check: Safe to ship — ready to approve!</span>
                              </>
                            ) : (
                              <>
                                <AlertTriangle size={13} />
                                <span>
                                  Live check: Still flagged ({getPrimaryFlagLabel(draftScreening.findings)}) —{' '}
                                  {draftScreening.findings[0]?.suggestedAction}
                                </span>
                              </>
                            )}
                          </div>
                        )}
                        <div style={styles.editorActions}>
                          <button
                            type="button"
                            disabled={draftHookText.trim().length === 0}
                            onClick={() => handleSaveEdit(hook.id, true)}
                            style={{
                              ...styles.saveApproveBtn,
                              opacity: draftHookText.trim().length === 0 ? 0.5 : 1,
                            }}
                          >
                            <Check size={13} />
                            <span>Save &amp; Approve</span>
                          </button>
                          <button
                            type="button"
                            disabled={draftHookText.trim().length === 0}
                            onClick={() => handleSaveEdit(hook.id, false)}
                            style={{
                              ...styles.secondaryBtn,
                              opacity: draftHookText.trim().length === 0 ? 0.5 : 1,
                            }}
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingHookId(null);
                              setDraftHookText('');
                            }}
                            style={styles.ghostBtn}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p
                          style={{
                            ...styles.hookQuoteText,
                            textDecoration: decision === 'rejected' ? 'line-through' : 'none',
                            color: decision === 'rejected' ? '#64748B' : '#0F172A',
                          }}
                        >
                          &ldquo;{hook.text}&rdquo;
                        </p>

                        {/* Findings Details if Flagged */}
                        {!screening.safe && screening.findings.length > 0 && (
                          <div style={styles.findingsBox}>
                            {screening.findings.map((finding) => (
                              <div key={finding.id} style={styles.findingLine}>
                                <AlertTriangle
                                  size={13}
                                  color="#DC2626"
                                  style={{ flexShrink: 0, marginTop: 2 }}
                                />
                                <div style={{ fontSize: 12, lineHeight: 1.4 }}>
                                  <strong style={{ color: '#991B1B' }}>{finding.title}</strong>
                                  {finding.matchedText && (
                                    <span style={{ color: '#7F1D1D' }}>
                                      {' '}
                                      (&ldquo;{finding.matchedText}&rdquo;)
                                    </span>
                                  )}
                                  <span style={{ color: '#475569' }}>
                                    {' '}
                                    — {finding.suggestedAction}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Hook Actions */}
                        <div style={styles.hookActions}>
                          <button
                            type="button"
                            onClick={() => setHookDecision(hook.id, 'approved')}
                            style={{
                              ...styles.actionBtn,
                              backgroundColor:
                                decision === 'approved'
                                  ? screening.safe
                                    ? '#059669'
                                    : '#DC2626'
                                  : '#FFFFFF',
                              color: decision === 'approved' ? '#FFFFFF' : '#0F172A',
                              borderColor:
                                decision === 'approved'
                                  ? screening.safe
                                    ? '#059669'
                                    : '#DC2626'
                                  : '#CBD5E1',
                            }}
                          >
                            <CheckCircle2 size={13} />
                            <span>{screening.safe ? 'Approve' : 'Approve anyway'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setHookDecision(hook.id, 'rejected')}
                            style={{
                              ...styles.actionBtn,
                              backgroundColor: decision === 'rejected' ? '#475569' : '#FFFFFF',
                              color: decision === 'rejected' ? '#FFFFFF' : '#475569',
                              borderColor: decision === 'rejected' ? '#475569' : '#CBD5E1',
                            }}
                          >
                            <XCircle size={13} />
                            <span>Reject</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleStartEdit(hook)}
                            style={styles.editBtn}
                          >
                            <Pencil size={13} />
                            <span>Edit inline</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Poster Styling & Product Controls */}
          <div style={styles.card}>
            <div style={styles.cardHeader}>
              <div>
                <h3 style={styles.cardTitle}>Poster Template, Brand Accent &amp; SKUs</h3>
                <p style={styles.cardSubtitle}>
                  Matches Reacher&apos;s two portal image-brief templates and supporting product mix.
                </p>
              </div>
            </div>

            <div style={styles.controlsGrid}>
              {/* Theme Switcher */}
              <div style={styles.controlBlock}>
                <span style={styles.controlLabel}>
                  <Eye size={13} /> Portal Poster Theme
                </span>
                <div style={styles.themeToggleRow}>
                  <button
                    type="button"
                    onClick={() => onUpdateBrief({ ...brief, theme: 'zine' })}
                    style={{
                      ...styles.themeBtn,
                      borderColor: brief.theme === 'zine' ? '#1D63ED' : '#CBD5E1',
                      backgroundColor: brief.theme === 'zine' ? '#EFF6FF' : '#FFFFFF',
                    }}
                  >
                    <span style={styles.themeSwatchLight} />
                    <div style={{ textAlign: 'left' }}>
                      <div style={{ fontWeight: 700, fontSize: 12, color: '#0F172A' }}>zine</div>
                      <div style={{ fontSize: 11, color: '#64748B' }}>Bright editorial</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onUpdateBrief({ ...brief, theme: 'editorial-dark' })}
                    style={{
                      ...styles.themeBtn,
                      borderColor: brief.theme === 'editorial-dark' ? '#1D63ED' : '#CBD5E1',
                      backgroundColor: brief.theme === 'editorial-dark' ? '#EFF6FF' : '#FFFFFF',
                    }}
                  >
                    <span style={styles.themeSwatchDark} />
                    <div style={{ textAlign: 'left' }}>
                      <div style={{ fontWeight: 700, fontSize: 12, color: '#0F172A' }}>
                        editorial-dark
                      </div>
                      <div style={{ fontSize: 11, color: '#64748B' }}>High-contrast dark</div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Accent Swatches */}
              <div style={styles.controlBlock}>
                <span style={styles.controlLabel}>
                  <Palette size={13} /> Accent Color ({accent.toUpperCase()})
                </span>
                <div style={styles.swatchRow}>
                  {swatchList.map((swatch) => {
                    const selected = swatch.hex.toLowerCase() === accent.toLowerCase();
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        onClick={() => onUpdateBrief({ ...brief, accentColor: swatch.hex })}
                        title={`${swatch.name} (${swatch.hex})`}
                        aria-label={`Select accent color ${swatch.name}`}
                        style={{
                          ...styles.swatchBtn,
                          backgroundColor: swatch.hex,
                          boxShadow: selected
                            ? `0 0 0 2px #FFFFFF, 0 0 0 4px ${swatch.hex}`
                            : 'inset 0 0 0 1px rgba(15,23,42,0.15)',
                        }}
                      >
                        {selected && <Check size={13} color={getContrastInk(swatch.hex)} />}
                      </button>
                    );
                  })}
                  <label style={styles.customColorLabel} title="Pick custom hex color">
                    <input
                      type="color"
                      value={/^#[0-9A-Fa-f]{6}$/.test(accent) ? accent : '#1D63ED'}
                      onChange={(e) => onUpdateBrief({ ...brief, accentColor: e.target.value })}
                      style={styles.customColorInput}
                    />
                    <span style={{ fontSize: 11, fontWeight: 600, color: '#475569' }}>Custom</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Supporting Products Toggles */}
            {knownSupporting.length > 0 && (
              <div style={{ ...styles.controlBlock, marginTop: 4 }}>
                <span style={styles.controlLabel}>
                  <Package size={13} /> Supporting Products ({brief.supportingProducts.length}/
                  {knownSupporting.length} active)
                </span>
                <div style={styles.supportingRow}>
                  {knownSupporting.map((product) => {
                    const active = brief.supportingProducts.includes(product);
                    return (
                      <button
                        key={product}
                        type="button"
                        onClick={() => handleToggleSupportingProduct(product)}
                        aria-pressed={active}
                        style={{
                          ...styles.supportingChipBtn,
                          backgroundColor: active ? '#EFF6FF' : '#F8FAFC',
                          borderColor: active ? '#93C5FD' : '#CBD5E1',
                          color: active ? '#1D63ED' : '#64748B',
                        }}
                      >
                        {active ? <Check size={12} /> : <span style={{ width: 12 }}>+</span>}
                        <span>{product}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Sanitized POST /image-briefs JSON Actions */}
            <div style={styles.payloadActionRow}>
              <button
                type="button"
                onClick={() => void handleCopySanitizedPayload()}
                style={styles.copyPayloadBtn}
              >
                {copiedPayload ? <Check size={14} /> : <Copy size={14} />}
                <span>
                  {copiedPayload
                    ? 'Copied sanitized POST /image-briefs JSON'
                    : 'Copy sanitized POST /image-briefs JSON'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowJsonDrawer((prev) => !prev)}
                style={styles.secondaryBtn}
              >
                <Code2 size={14} />
                <span>{showJsonDrawer ? 'Hide JSON' : 'Inspect JSON'}</span>
              </button>

              {forcedFlaggedApproved.length > 0 && (
                <span style={styles.overrideInlineWarn}>
                  <AlertTriangle size={12} />
                  Includes {forcedFlaggedApproved.length} flagged override
                </span>
              )}
            </div>

            {showJsonDrawer && (
              <pre style={styles.jsonPre}>
                <code>{JSON.stringify(sanitizedApiPayload, null, 2)}</code>
              </pre>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Live 9:16 Visual Image Brief Poster Preview */}
        <div className="pg-brief-right-col" style={styles.rightColumn}>
          <div style={styles.previewHeaderBar}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <Eye size={15} color="#1D63ED" />
              <span style={{ fontSize: 13, fontWeight: 700, color: '#0F172A' }}>
                Live 9:16 Creator Poster Preview
              </span>
            </div>
            <button
              type="button"
              onClick={handleDownloadHtmlPoster}
              className="pg-download-poster-btn"
              style={styles.downloadBtn}
            >
              {downloadedHtml ? <Check size={14} /> : <Download size={14} />}
              <span>{downloadedHtml ? 'Downloaded HTML' : 'Download HTML Poster'}</span>
            </button>
          </div>

          {/* 9:16 Poster Card */}
          <div style={styles.posterStage}>
            <article
              className={`pg-poster-card pg-poster-${brief.theme}`}
              style={{
                ...styles.posterCard,
                color: isDark ? '#F8FAFC' : '#0F172A',
                background: isDark
                  ? `radial-gradient(circle at 90% 8%, ${hexToRgba(accent, 0.28)}, transparent 45%), linear-gradient(165deg, #090D16 0%, #0F172A 58%, #111827 100%)`
                  : 'radial-gradient(#CBD5E1 0.85px, transparent 0.85px), #FFFDF7',
                backgroundSize: isDark ? 'auto' : '14px 14px',
                border: isDark ? `1px solid ${accentBorder}` : '2px solid #0F172A',
              }}
            >
              {/* Top Accent Bar */}
              <div style={{ ...styles.posterAccentBar, backgroundColor: accent }} />

              {/* Red Guard Banner if any Flagged Hook was Forcibly Approved */}
              {forcedFlaggedApproved.length > 0 && (
                <div role="alert" style={styles.posterGuardBanner}>
                  <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                  <div>
                    <div style={{ fontWeight: 800, letterSpacing: '0.03em' }}>
                      POLICY GUARD WARNING · DO NOT SHIP
                    </div>
                    <div style={{ opacity: 0.95, marginTop: 2 }}>
                      {forcedFlaggedApproved.length} flagged hook
                      {forcedFlaggedApproved.length > 1 ? 's' : ''} forcibly approved (
                      {Array.from(
                        new Set(
                          forcedFlaggedApproved.map((e) =>
                            getPrimaryFlagLabel(e.screening.findings),
                          ),
                        ),
                      ).join(', ')}
                      ). Edit or reject before DMing creators.
                    </div>
                  </div>
                </div>
              )}

              {/* Kicker & Brand */}
              <div style={styles.posterKickerRow}>
                <span
                  style={{
                    ...styles.posterKicker,
                    backgroundColor: accent,
                    color: accentInk,
                  }}
                >
                  {brief.kicker}
                </span>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    color: isDark ? '#94A3B8' : '#64748B',
                  }}
                >
                  {brief.heroProduct.brand}
                </span>
              </div>

              <p
                style={{
                  margin: 0,
                  fontSize: 12,
                  lineHeight: 1.4,
                  color: isDark ? '#CBD5E1' : '#475569',
                }}
              >
                {brief.shopTagline}
              </p>

              {/* Hero Product Card */}
              <div
                style={{
                  ...styles.posterHeroCard,
                  backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#FFFFFF',
                  border: isDark ? '1px solid rgba(255,255,255,0.14)' : '2px solid #0F172A',
                  boxShadow: isDark ? 'none' : `4px 4px 0 ${accent}`,
                }}
              >
                <div style={styles.posterHeroTop}>
                  <div style={{ minWidth: 0 }}>
                    <span
                      style={{
                        ...styles.posterHeroBadge,
                        backgroundColor: accentSoft,
                        borderColor: accentBorder,
                        color: isDark ? '#F8FAFC' : accent,
                      }}
                    >
                      HERO SKU · {brief.heroProduct.packFamily}
                    </span>
                    <h4 style={styles.posterHeroName}>{brief.heroProduct.name}</h4>
                    <div
                      style={{
                        fontSize: 11,
                        color: isDark ? '#94A3B8' : '#64748B',
                        marginTop: 2,
                      }}
                    >
                      {brief.heroProduct.category}
                    </div>
                  </div>

                  <div
                    style={{
                      ...styles.posterCommBadge,
                      backgroundColor: accent,
                      color: accentInk,
                    }}
                  >
                    <div style={{ fontSize: 18, fontWeight: 900, lineHeight: 1 }}>
                      {brief.heroProduct.commissionRate}%
                    </div>
                    <div
                      style={{
                        fontSize: 9,
                        fontWeight: 700,
                        letterSpacing: '0.06em',
                        marginTop: 3,
                        opacity: 0.92,
                      }}
                    >
                      COMM
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    ...styles.posterHeroMeta,
                    borderTopColor: isDark ? 'rgba(255,255,255,0.15)' : '#CBD5E1',
                  }}
                >
                  <span>Price: {brief.heroProduct.price}</span>
                  <span style={{ color: isDark ? '#93C5FD' : accent }}>
                    TikTok Shop Affiliate
                  </span>
                </div>
              </div>

              {/* Supporting Products */}
              {brief.supportingProducts.length > 0 && (
                <div style={styles.posterSection}>
                  <div
                    style={{
                      ...styles.posterSectionLabel,
                      color: isDark ? '#94A3B8' : '#475569',
                    }}
                  >
                    SUPPORTING PRODUCTS
                  </div>
                  <div style={styles.posterChipWrap}>
                    {brief.supportingProducts.map((prod) => (
                      <span
                        key={prod}
                        style={{
                          ...styles.posterSupportingChip,
                          backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#FFFFFF',
                          borderColor: isDark ? 'rgba(255,255,255,0.15)' : '#CBD5E1',
                        }}
                      >
                        {prod}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Social Proof */}
              <div
                style={{
                  ...styles.posterSocialProof,
                  backgroundColor: accentSoft,
                  borderLeftColor: accent,
                }}
              >
                <Sparkles size={13} color={isDark ? '#F8FAFC' : accent} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{brief.socialProof}</span>
              </div>

              {/* Benefits */}
              <div style={styles.posterSection}>
                <div
                  style={{
                    ...styles.posterSectionLabel,
                    color: isDark ? '#94A3B8' : '#475569',
                  }}
                >
                  PRODUCT BENEFITS
                </div>
                <div style={styles.posterBenefitsList}>
                  {brief.benefits.map((benefit, idx) => (
                    <div key={idx} style={styles.posterBenefitRow}>
                      <span
                        style={{
                          ...styles.posterBulletDot,
                          backgroundColor: accent,
                        }}
                      />
                      <span>{benefit}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Approved Winning Hooks ONLY */}
              <div style={styles.posterSection}>
                <div
                  style={{
                    ...styles.posterSectionLabel,
                    color: isDark ? '#94A3B8' : '#475569',
                  }}
                >
                  APPROVED WINNING HOOKS ({approvedEntries.length})
                </div>
                {approvedEntries.length === 0 ? (
                  <div
                    style={{
                      ...styles.posterEmptyHooks,
                      borderColor: isDark ? 'rgba(255,255,255,0.2)' : '#CBD5E1',
                      color: isDark ? '#94A3B8' : '#64748B',
                    }}
                  >
                    No hooks approved yet. Approve safe hooks on the left to include them in this
                    creator poster.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {approvedEntries.map(({ hook, screening }) => (
                      <div
                        key={hook.id}
                        style={{
                          ...styles.posterHookCard,
                          backgroundColor: !screening.safe
                            ? isDark
                              ? 'rgba(220,38,38,0.2)'
                              : '#FEF2F2'
                            : isDark
                              ? 'rgba(255,255,255,0.06)'
                              : '#FFFFFF',
                          borderColor: !screening.safe
                            ? '#EF4444'
                            : isDark
                              ? 'rgba(255,255,255,0.12)'
                              : '#CBD5E1',
                        }}
                      >
                        <div style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.38 }}>
                          &ldquo;{hook.text}&rdquo;
                        </div>
                        <div
                          style={{
                            ...styles.posterHookMeta,
                            color: isDark ? '#94A3B8' : '#64748B',
                          }}
                        >
                          <span>
                            {formatHandle(hook.creatorHandle)} ·{' '}
                            {formatCurrency(hook.sourceVideoGmv)} GMV
                          </span>
                          {!screening.safe ? (
                            <span style={styles.posterFlagTag}>
                              FLAGGED: {getPrimaryFlagLabel(screening.findings)}
                            </span>
                          ) : (
                            <span style={styles.posterSafeTag}>POLICY SAFE</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* One-Take Phone-Filmable Content Ideas */}
              <div style={styles.posterSection}>
                <div
                  style={{
                    ...styles.posterSectionLabel,
                    color: isDark ? '#94A3B8' : '#475569',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Film size={11} />
                  <span>ONE-TAKE PHONE-FILMABLE IDEAS</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {brief.contentIdeas.map((idea, idx) => (
                    <div
                      key={idx}
                      style={{
                        ...styles.posterIdeaCard,
                        backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#FFFFFF',
                        borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#E2E8F0',
                      }}
                    >
                      <span
                        style={{
                          ...styles.posterIdeaNum,
                          backgroundColor: accent,
                          color: accentInk,
                        }}
                      >
                        0{idx + 1}
                      </span>
                      <span style={{ fontSize: 11.5, lineHeight: 1.4 }}>{idea}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Poster Footer */}
              <div
                style={{
                  ...styles.posterFooter,
                  borderTopColor: isDark ? 'rgba(255,255,255,0.12)' : '#E2E8F0',
                }}
              >
                <div style={styles.posterChipWrap}>
                  {brief.brandVoice.map((voice) => (
                    <span
                      key={voice}
                      style={{
                        ...styles.posterVoiceChip,
                        backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : '#F1F5F9',
                        color: isDark ? '#E2E8F0' : '#334155',
                      }}
                    >
                      {voice}
                    </span>
                  ))}
                </div>
                <span
                  style={{
                    fontSize: 9.5,
                    fontWeight: 700,
                    letterSpacing: '0.05em',
                    color: isDark ? '#94A3B8' : '#64748B',
                  }}
                >
                  9:16 DM POSTER · {brief.theme.toUpperCase()}
                </span>
              </div>
            </article>
          </div>

          <p style={styles.cspFootnote}>
            Standalone HTML export embeds 100% inline CSS with zero external image URLs — works
            offline and avoids TikTok/CDN CSP blocks noted in{' '}
            <code style={styles.inlineCode}>brief-creation/SKILL.md</code>.
          </p>
        </div>
      </div>
    </section>
  );
}

const styles: Record<string, CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    color: '#0F172A',
    fontFamily:
      'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  },
  gapBanner: {
    backgroundColor: '#FFFFFF',
    border: '1px solid #E2E8F0',
    borderRadius: 12,
    padding: '14px 16px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
  },
  gapBannerContent: {
    flex: '1 1 480px',
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  gapEyebrow: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: '0.06em',
    color: '#1D63ED',
  },
  gapQuote: {
    margin: 0,
    fontSize: 13,
    lineHeight: 1.5,
    color: '#334155',
  },
  inlineCode: {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    fontSize: '0.9em',
    backgroundColor: '#F1F5F9',
    color: '#0F172A',
    padding: '1px 5px',
    borderRadius: 4,
  },
  statusSummaryPills: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 6,
  },
  summaryPillGreen: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    fontSize: 12,
    fontWeight: 700,
    color: '#047857',
    backgroundColor: '#ECFDF5',
    border: '1px solid #A7F3D0',
    padding: '4px 10px',
    borderRadius: 999,
  },
  summaryPillRed: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    fontSize: 12,
    fontWeight: 700,
    color: '#B91C1C',
    backgroundColor: '#FEF2F2',
    border: '1px solid #FECACA',
    padding: '4px 10px',
    borderRadius: 999,
  },
  summaryPillNeutral: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    fontSize: 12,
    fontWeight: 600,
    color: '#475569',
    backgroundColor: '#F8FAFC',
    border: '1px solid #E2E8F0',
    padding: '4px 10px',
    borderRadius: 999,
  },
  workspace: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 18,
    alignItems: 'flex-start',
  },
  leftColumn: {
    flex: '1.25 1 460px',
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  rightColumn: {
    flex: '0.95 1 380px',
    minWidth: 320,
    maxWidth: 450,
    margin: '0 auto',
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  card: {
    backgroundColor: '#FFFFFF',
    border: '1px solid #E2E8F0',
    borderRadius: 12,
    padding: 16,
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
    boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    flexWrap: 'wrap',
  },
  cardTitle: {
    margin: 0,
    fontSize: 15,
    fontWeight: 700,
    color: '#0F172A',
  },
  cardSubtitle: {
    margin: '3px 0 0',
    fontSize: 12.5,
    color: '#64748B',
  },
  autoScreenBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '7px 12px',
    borderRadius: 8,
    border: '1px solid #BFDBFE',
    backgroundColor: '#EFF6FF',
    color: '#1D63ED',
    fontSize: 12,
    fontWeight: 700,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  hookList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  hookCard: {
    border: '1px solid #E2E8F0',
    borderRadius: 10,
    padding: 12,
    display: 'flex',
    flexDirection: 'column',
    gap: 9,
  },
  hookMetaRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  hookCreatorInfo: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  handleText: {
    fontSize: 12.5,
    fontWeight: 700,
    color: '#0F172A',
  },
  gmvChip: {
    fontSize: 11,
    fontWeight: 700,
    color: '#047857',
    backgroundColor: '#ECFDF5',
    border: '1px solid #A7F3D0',
    padding: '1px 7px',
    borderRadius: 999,
    fontVariantNumeric: 'tabular-nums',
  },
  viewsText: {
    fontSize: 11.5,
    color: '#64748B',
    fontVariantNumeric: 'tabular-nums',
  },
  badgeCluster: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  safeBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 11,
    fontWeight: 700,
    color: '#047857',
    backgroundColor: '#ECFDF5',
    border: '1px solid #A7F3D0',
    padding: '2px 8px',
    borderRadius: 999,
  },
  flaggedBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 11,
    fontWeight: 700,
    color: '#B91C1C',
    backgroundColor: '#FEF2F2',
    border: '1px solid #FECACA',
    padding: '2px 8px',
    borderRadius: 999,
  },
  decisionApproved: {
    fontSize: 10.5,
    fontWeight: 700,
    color: '#065F46',
    backgroundColor: '#D1FAE5',
    padding: '2px 7px',
    borderRadius: 6,
  },
  overrideBadge: {
    fontSize: 10.5,
    fontWeight: 700,
    color: '#FFFFFF',
    backgroundColor: '#DC2626',
    padding: '2px 7px',
    borderRadius: 6,
  },
  decisionRejected: {
    fontSize: 10.5,
    fontWeight: 700,
    color: '#475569',
    backgroundColor: '#E2E8F0',
    padding: '2px 7px',
    borderRadius: 6,
  },
  decisionPending: {
    fontSize: 10.5,
    fontWeight: 700,
    color: '#B45309',
    backgroundColor: '#FEF3C7',
    padding: '2px 7px',
    borderRadius: 6,
  },
  hookQuoteText: {
    margin: 0,
    fontSize: 13.5,
    fontWeight: 500,
    lineHeight: 1.48,
  },
  findingsBox: {
    backgroundColor: '#FFF5F5',
    border: '1px solid #FECACA',
    borderRadius: 8,
    padding: '8px 10px',
    display: 'flex',
    flexDirection: 'column',
    gap: 5,
  },
  findingLine: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 6,
  },
  hookActions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 7,
  },
  actionBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    padding: '5px 10px',
    borderRadius: 7,
    border: '1px solid #CBD5E1',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  },
  editBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    padding: '5px 10px',
    borderRadius: 7,
    border: '1px solid #CBD5E1',
    backgroundColor: '#F8FAFC',
    color: '#1E293B',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  },
  inlineEditor: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  editorTextarea: {
    width: '100%',
    borderRadius: 8,
    border: '1px solid #1D63ED',
    padding: '8px 10px',
    fontSize: 13,
    lineHeight: 1.45,
    color: '#0F172A',
    fontFamily: 'inherit',
    resize: 'vertical',
    boxSizing: 'border-box',
  },
  liveScreenHint: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 12,
    fontWeight: 600,
    padding: '6px 9px',
    borderRadius: 7,
    border: '1px solid',
  },
  editorActions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 7,
  },
  saveApproveBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    padding: '6px 11px',
    borderRadius: 7,
    border: 'none',
    backgroundColor: '#1D63ED',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  },
  secondaryBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    padding: '6px 11px',
    borderRadius: 7,
    border: '1px solid #CBD5E1',
    backgroundColor: '#FFFFFF',
    color: '#0F172A',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  },
  ghostBtn: {
    padding: '6px 10px',
    borderRadius: 7,
    border: 'none',
    backgroundColor: 'transparent',
    color: '#64748B',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  },
  controlsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: 14,
  },
  controlBlock: {
    display: 'flex',
    flexDirection: 'column',
    gap: 7,
  },
  controlLabel: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    fontSize: 11.5,
    fontWeight: 700,
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  },
  themeToggleRow: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 8,
  },
  themeBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 10px',
    borderRadius: 9,
    border: '1.5px solid #CBD5E1',
    cursor: 'pointer',
  },
  themeSwatchLight: {
    width: 24,
    height: 30,
    borderRadius: 5,
    backgroundColor: '#FFFDF7',
    border: '2px solid #0F172A',
    flexShrink: 0,
  },
  themeSwatchDark: {
    width: 24,
    height: 30,
    borderRadius: 5,
    backgroundColor: '#0F172A',
    border: '2px solid #334155',
    flexShrink: 0,
  },
  swatchRow: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  swatchBtn: {
    width: 28,
    height: 28,
    borderRadius: 999,
    border: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  },
  customColorLabel: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    padding: '4px 8px',
    borderRadius: 999,
    border: '1px solid #CBD5E1',
    backgroundColor: '#F8FAFC',
    cursor: 'pointer',
  },
  customColorInput: {
    width: 18,
    height: 18,
    border: 'none',
    padding: 0,
    background: 'transparent',
    cursor: 'pointer',
  },
  supportingRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 7,
  },
  supportingChipBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    padding: '5px 10px',
    borderRadius: 8,
    border: '1px solid',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  },
  payloadActionRow: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 10,
    borderTop: '1px solid #F1F5F9',
  },
  copyPayloadBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '8px 13px',
    borderRadius: 8,
    border: 'none',
    backgroundColor: '#1D63ED',
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: 600,
    cursor: 'pointer',
  },
  overrideInlineWarn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 11.5,
    fontWeight: 700,
    color: '#B91C1C',
    backgroundColor: '#FEF2F2',
    border: '1px solid #FECACA',
    padding: '4px 8px',
    borderRadius: 999,
  },
  jsonPre: {
    margin: 0,
    padding: 12,
    borderRadius: 9,
    backgroundColor: '#0F172A',
    color: '#E2E8F0',
    fontSize: 11.5,
    lineHeight: 1.5,
    overflowX: 'auto',
    maxHeight: 280,
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  },
  previewHeaderBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  downloadBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '7px 12px',
    borderRadius: 8,
    border: 'none',
    backgroundColor: '#0F172A',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  },
  posterStage: {
    display: 'flex',
    justifyContent: 'center',
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    border: '1px solid #E2E8F0',
  },
  posterCard: {
    width: '100%',
    maxWidth: 404,
    minHeight: 718,
    borderRadius: 20,
    padding: '18px 18px 16px',
    position: 'relative',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    boxShadow: '0 20px 40px rgba(15, 23, 42, 0.18)',
  },
  posterAccentBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 6,
  },
  posterGuardBanner: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#DC2626',
    color: '#FFFFFF',
    border: '1px solid #FCA5A5',
    borderRadius: 10,
    padding: '9px 10px',
    fontSize: 11,
    lineHeight: 1.38,
    marginTop: 2,
  },
  posterKickerRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  posterKicker: {
    fontSize: 10,
    fontWeight: 800,
    letterSpacing: '0.07em',
    textTransform: 'uppercase',
    padding: '4px 10px',
    borderRadius: 999,
  },
  posterHeroCard: {
    borderRadius: 13,
    padding: 13,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  posterHeroTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  posterHeroBadge: {
    display: 'inline-block',
    fontSize: 9.5,
    fontWeight: 800,
    letterSpacing: '0.05em',
    textTransform: 'uppercase',
    padding: '2px 7px',
    borderRadius: 5,
    border: '1px solid',
    marginBottom: 5,
  },
  posterHeroName: {
    margin: 0,
    fontSize: 18,
    fontWeight: 800,
    lineHeight: 1.18,
    letterSpacing: '-0.02em',
  },
  posterCommBadge: {
    borderRadius: 11,
    padding: '8px 10px',
    textAlign: 'center',
    minWidth: 70,
    flexShrink: 0,
  },
  posterHeroMeta: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTop: '1px dashed',
    fontSize: 12,
    fontWeight: 700,
  },
  posterSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  posterSectionLabel: {
    fontSize: 10,
    fontWeight: 800,
    letterSpacing: '0.07em',
    textTransform: 'uppercase',
  },
  posterChipWrap: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 5,
  },
  posterSupportingChip: {
    fontSize: 11,
    fontWeight: 600,
    padding: '3px 8px',
    borderRadius: 7,
    border: '1px solid',
  },
  posterSocialProof: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 7,
    padding: '8px 10px',
    borderRadius: 8,
    borderLeft: '3px solid',
    fontSize: 12,
    fontWeight: 600,
    lineHeight: 1.4,
  },
  posterBenefitsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 5,
  },
  posterBenefitRow: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 7,
    fontSize: 12,
    lineHeight: 1.4,
  },
  posterBulletDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
    marginTop: 6,
    flexShrink: 0,
  },
  posterEmptyHooks: {
    fontSize: 11.5,
    lineHeight: 1.4,
    border: '1px dashed',
    borderRadius: 9,
    padding: '10px 12px',
    textAlign: 'center',
  },
  posterHookCard: {
    border: '1px solid',
    borderRadius: 9,
    padding: '8px 10px',
  },
  posterHookMeta: {
    marginTop: 5,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    fontSize: 10,
  },
  posterSafeTag: {
    backgroundColor: '#059669',
    color: '#FFFFFF',
    fontWeight: 700,
    fontSize: 9,
    padding: '1px 6px',
    borderRadius: 999,
  },
  posterFlagTag: {
    backgroundColor: '#DC2626',
    color: '#FFFFFF',
    fontWeight: 700,
    fontSize: 9,
    padding: '1px 6px',
    borderRadius: 999,
  },
  posterIdeaCard: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
    border: '1px solid',
    borderRadius: 8,
    padding: '7px 9px',
  },
  posterIdeaNum: {
    fontSize: 10,
    fontWeight: 800,
    borderRadius: 5,
    padding: '2px 5px',
    flexShrink: 0,
    marginTop: 1,
  },
  posterFooter: {
    marginTop: 'auto',
    paddingTop: 10,
    borderTop: '1px solid',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  posterVoiceChip: {
    fontSize: 10,
    fontWeight: 600,
    padding: '2px 7px',
    borderRadius: 999,
  },
  cspFootnote: {
    margin: 0,
    fontSize: 11.5,
    lineHeight: 1.45,
    color: '#64748B',
    textAlign: 'center',
  },
};

export default BriefPosterPreview;

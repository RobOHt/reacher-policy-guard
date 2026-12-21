import type { ClassifiedFeedChange, PolicyFeedChange } from '../types';

const MS_PER_DAY = 86_400_000;

export interface LibraryPageEntry {
  title: string;
  updatedAt: string;
  url: string;
  category?: string;
}

export interface RemovedLibraryDuplicate<
  T extends { title: string; updatedAt: string; url: string } = {
    title: string;
    updatedAt: string;
    url: string;
  },
> {
  removed: T;
  kept: T;
  normalizedTitle: string;
}

export interface DedupeLibraryResult<
  T extends { title: string; updatedAt: string; url: string } = {
    title: string;
    updatedAt: string;
    url: string;
  },
> {
  deduped: T[];
  removedDuplicates: Array<RemovedLibraryDuplicate<T>>;
  originalCount: number;
  dedupedCount: number;
  duplicateCount: number;
}

/**
 * Real policy feed edits captured live from https://www.reacherapp.com/tiktok-policy on 2026-12-20.
 */
export const REAL_POLICY_FEED_CHANGES: PolicyFeedChange[] = [
  {
    id: 394,
    title: 'LIVE Auction',
    detectedAt: '2026-12-18T14:11:00Z',
    breadcrumbRaw:
      'Feature Guide / Seller / Ways to Sell / Shoppable Content / LIVE Shopping',
    beforeText:
      'Upload your auction catalog template as an excel spreadsheet before starting your LIVE Auction session.',
    afterText:
      'Upload your auction catalog template as an Excel spreadsheet before starting your LIVE Auction session.',
    url: 'https://www.reacherapp.com/tiktok-policy/changes/394',
  },
  {
    id: 393,
    title: 'Seller Terms of Service for TikTok Shop',
    detectedAt: '2026-12-18T07:49:00Z',
    breadcrumbRaw:
      'Online Agreement / Seller Terms / Seller Terms of Service for TikTok Shop',
    beforeText:
      'Sellers must comply with applicable TikTok Shop policies and merchant guidelines when listing products or fulfilling customer orders.',
    afterText:
      'Sellers must comply with applicable TikTok Shop policies, merchant guidelines, and updated reserve holdback and dispute settlement terms. TikTok Shop may withhold disbursement proceeds for up to 30 calendar days upon suspected policy violation.',
    url: 'https://www.reacherapp.com/tiktok-policy/changes/393',
  },
  {
    id: 392,
    title: 'Best Practices for Promotional Content',
    detectedAt: '2026-12-17T22:15:00Z',
    breadcrumbRaw:
      'Creator Guidelines / Shoppable Content / Promotional Best Practices',
    beforeText:
      'Highlight key product features clearly in your shoppable videos and link the matching item.',
    afterText:
      'Highlight key product features clearly in your shoppable videos and link the exact featured item.',
    url: 'https://www.reacherapp.com/tiktok-policy/changes/392',
  },
  {
    id: 390,
    title: 'Content Policy',
    detectedAt: '2026-12-17T16:40:00Z',
    breadcrumbRaw: 'article-link',
    beforeText:
      'Creators may not make unverified claims regarding product performance or direct shoppers away from TikTok Shop.',
    afterText:
      'Creators may not make unverified claims regarding product performance, guarantee affiliate earnings, or redirect shoppers to off-platform channels (including Instagram DMs, external checkout links, or third-party marketplaces). Violations may result in immediate commission forfeiture and account suspension.',
    url: 'https://www.reacherapp.com/tiktok-policy/changes/390',
  },
  {
    id: 386,
    title: 'Prohibited Products Policy',
    detectedAt: '2026-12-15T18:20:00Z',
    breadcrumbRaw:
      'Policy / Seller / Products & Listings / Prohibited Products Policy',
    beforeText:
      'Prescription medications and unapproved ingestible substances are prohibited on TikTok Shop.',
    afterText:
      'Prescription medications, unapproved ingestible substances, peptides, and dietary supplements making unsubstantiated disease-treatment or hair-regrowth claims are strictly prohibited on TikTok Shop and subject to immediate listing removal and 12 violation points.',
    url: 'https://www.reacherapp.com/tiktok-policy/changes/386',
  },
  {
    id: 383,
    title: 'Over-the-Counter (OTC) Medications Requirements',
    detectedAt: '2026-12-12T15:05:00Z',
    breadcrumbRaw: 'Policy / Seller / Restricted Products / Healthcare & OTC',
    beforeText:
      'OTC products must comply with FDA labeling requirements and match the Drug Facts panel.',
    afterText:
      'OTC products must comply with FDA monograph and Drug Facts labeling requirements. Any creator or seller health claim outside the approved Drug Facts "Uses" section is prohibited, and sellers must submit valid NDC documentation prior to affiliate enrollment.',
    url: 'https://www.reacherapp.com/tiktok-policy/changes/383',
  },
];

/**
 * Reproduces the exact 7 search results returned on
 * https://www.reacherapp.com/tiktok-policy?view=library&q=review
 * including the duplicate "How To Remove Invalid Or Incorrect Customer Reviews" (2026-06-24 & 2026-06-11).
 */
export const REAL_LIBRARY_DUPLICATES: LibraryPageEntry[] = [
  {
    title: 'Review Policy',
    updatedAt: '2026-11-18',
    url: 'https://www.reacherapp.com/tiktok-policy?view=library&doc=review-policy',
    category: 'Policy / Reviews',
  },
  {
    title: 'Customer Review Requests Best Practices and FAQs',
    updatedAt: '2026-10-14',
    url: 'https://www.reacherapp.com/tiktok-policy?view=library&doc=customer-review-requests-faqs',
    category: 'Seller Guide / Reviews',
  },
  {
    title: 'How To Remove Invalid Or Incorrect Customer Reviews',
    updatedAt: '2026-06-24',
    url: 'https://www.reacherapp.com/tiktok-policy?view=library&doc=remove-invalid-customer-reviews-2026-06-24',
    category: 'Seller Guide / Reviews',
  },
  {
    title: 'How To Remove Invalid Or Incorrect Customer Reviews',
    updatedAt: '2026-06-11',
    url: 'https://www.reacherapp.com/tiktok-policy?view=library&doc=remove-invalid-customer-reviews-2026-06-11',
    category: 'Seller Guide / Reviews',
  },
  {
    title: 'How to Manage and Reply to Customer Reviews',
    updatedAt: '2026-09-03',
    url: 'https://www.reacherapp.com/tiktok-policy?view=library&doc=manage-reply-customer-reviews',
    category: 'Seller Guide / Reviews',
  },
  {
    title: 'TikTok Shop Anti-Fake Review Enforcement Guidelines',
    updatedAt: '2026-11-02',
    url: 'https://www.reacherapp.com/tiktok-policy?view=library&doc=anti-fake-review-enforcement',
    category: 'Policy / Enforcement',
  },
  {
    title: 'Product Review Incentives and Sample Compliance',
    updatedAt: '2026-08-19',
    url: 'https://www.reacherapp.com/tiktok-policy?view=library&doc=product-review-incentives',
    category: 'Policy / Reviews',
  },
];

const SUBSTANTIVE_RULE_PATTERN =
  /\b(prohibit(?:ed|s|ion)?|ban(?:ned)?|must(?:\s+not)?|may\s+not|required?|requirement|violation|penalt(?:y|ies)|suspend(?:ed)?|suspension|forfeit(?:ure)?|withhold|holdback|disbursement|enforce(?:ment)?|restricted|off-platform|redirect|fda|ndc|drug\s+facts|monograph|medical|health\s+claim|disease|commission|refund|dispute|listing\s+removal|calendar\s+days?|violation\s+points|\$\d+|\d+%)\b/i;

const RAW_SLUG_PATTERN = /^[a-z0-9]+([-_][a-z0-9]+)+$/;

function extractDiffSpan(
  before: string,
  after: string,
): { removed: string; added: string } {
  let start = 0;
  const minLen = Math.min(before.length, after.length);
  while (start < minLen && before[start] === after[start]) {
    start += 1;
  }

  let endBefore = before.length;
  let endAfter = after.length;
  while (
    endBefore > start &&
    endAfter > start &&
    before[endBefore - 1] === after[endAfter - 1]
  ) {
    endBefore -= 1;
    endAfter -= 1;
  }

  return {
    removed: before.slice(start, endBefore),
    added: after.slice(start, endAfter),
  };
}

function cleanRawBreadcrumb(
  raw: string,
  title: string,
): { cleanBreadcrumb: string; hadBrokenBreadcrumb: boolean } {
  const trimmed = (raw ?? '').trim();
  const lowered = trimmed.toLowerCase();
  const isBroken =
    trimmed.length === 0 ||
    lowered === 'article-link' ||
    lowered.includes('article-link') ||
    RAW_SLUG_PATTERN.test(trimmed);

  if (!isBroken) {
    return {
      cleanBreadcrumb: trimmed.replace(/\s*\/\s*/g, ' / '),
      hadBrokenBreadcrumb: false,
    };
  }

  const normalizedTitle = title.trim() || 'Policy Document';
  if (/policy/i.test(normalizedTitle)) {
    return {
      cleanBreadcrumb: `Policy / TikTok Shop / ${normalizedTitle}`,
      hadBrokenBreadcrumb: true,
    };
  }
  return {
    cleanBreadcrumb: `Policy Library / ${normalizedTitle}`,
    hadBrokenBreadcrumb: true,
  };
}

function stripWhitespaceAndPunctuation(text: string): string {
  return text.toLowerCase().replace(/[\s\p{P}]+/gu, '');
}

/**
 * Classifies a Reacher TikTok Policy feed edit into 'noise', 'minor_editorial', or 'substantive',
 * and repairs raw scraper breadcrumbs like `article-link`.
 */
export function classifyFeedChange(
  change: PolicyFeedChange,
): ClassifiedFeedChange {
  const before = change.beforeText ?? '';
  const after = change.afterText ?? '';
  const { removed, added } = extractDiffSpan(before, after);
  const charDelta = Math.max(removed.length, added.length);
  const { cleanBreadcrumb, hadBrokenBreadcrumb } = cleanRawBreadcrumb(
    change.breadcrumbRaw,
    change.title,
  );

  // 1. Noise: identical, case-only, whitespace/punctuation-only, or 1–2 char non-numeric typo
  if (before === after) {
    return {
      change,
      materiality: 'noise',
      reason: 'No textual change detected between before and after snapshots.',
      charDelta: 0,
      cleanBreadcrumb,
      hadBrokenBreadcrumb,
    };
  }

  if (before.toLowerCase() === after.toLowerCase()) {
    return {
      change,
      materiality: 'noise',
      reason: `Pure capitalization edit (Removed "${removed}" -> Added "${added}") with zero policy impact.`,
      charDelta,
      cleanBreadcrumb,
      hadBrokenBreadcrumb,
    };
  }

  if (
    stripWhitespaceAndPunctuation(before) ===
    stripWhitespaceAndPunctuation(after)
  ) {
    return {
      change,
      materiality: 'noise',
      reason: 'Whitespace or punctuation-only formatting edit with no rule change.',
      charDelta,
      cleanBreadcrumb,
      hadBrokenBreadcrumb,
    };
  }

  const combinedSpan = `${removed} ${added}`;
  const altersDigitOrNegation =
    /\d/.test(combinedSpan) || /\b(no|not|never)\b/i.test(combinedSpan);

  if (charDelta <= 2 && !altersDigitOrNegation) {
    return {
      change,
      materiality: 'noise',
      reason: `Minor ${charDelta}-character typo correction ("${removed}" -> "${added}") without policy impact.`,
      charDelta,
      cleanBreadcrumb,
      hadBrokenBreadcrumb,
    };
  }

  // 2. Substantive: adds or alters binding rules, prohibitions, penalties, compliance terms, or large structural clauses
  const addedWords = added.trim().split(/\s+/).filter(Boolean).length;
  const removedWords = removed.trim().split(/\s+/).filter(Boolean).length;
  const hasRuleKeywords = SUBSTANTIVE_RULE_PATTERN.test(combinedSpan);

  if (
    hasRuleKeywords ||
    altersDigitOrNegation ||
    (charDelta >= 80 && Math.max(addedWords, removedWords) >= 12)
  ) {
    return {
      change,
      materiality: 'substantive',
      reason:
        'Modifies binding TikTok Shop rules, enforcement penalties, compliance requirements, or numerical thresholds.',
      charDelta,
      cleanBreadcrumb,
      hadBrokenBreadcrumb,
    };
  }

  // 3. Minor editorial: readability / copy wording polish without changing obligations
  return {
    change,
    materiality: 'minor_editorial',
    reason:
      'Editorial phrasing adjustment without new prohibitions, penalties, or compliance obligations.',
    charDelta,
    cleanBreadcrumb,
    hadBrokenBreadcrumb,
  };
}

function normalizeLibraryTitle(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function parseDateMs(raw: string): number {
  const direct = Date.parse(raw);
  if (!Number.isNaN(direct)) return direct;
  const cleaned = raw.replace(/\s+UTC$/i, 'Z');
  const fallback = Date.parse(cleaned);
  return Number.isNaN(fallback) ? 0 : fallback;
}

/**
 * Collapses duplicate active Policy Library pages by normalized title,
 * always retaining the newest `updatedAt` edition and reporting removed stale duplicates.
 */
export function dedupeActiveLibraryPages<
  T extends { title: string; updatedAt: string; url: string },
>(pages: T[]): DedupeLibraryResult<T> {
  const groups = new Map<
    string,
    Array<{ item: T; originalIndex: number; ts: number }>
  >();
  const keyOrder: string[] = [];

  pages.forEach((item, originalIndex) => {
    const key = normalizeLibraryTitle(item.title);
    if (!groups.has(key)) {
      groups.set(key, []);
      keyOrder.push(key);
    }
    groups.get(key)!.push({
      item,
      originalIndex,
      ts: parseDateMs(item.updatedAt),
    });
  });

  const deduped: T[] = [];
  const removedDuplicates: Array<RemovedLibraryDuplicate<T>> = [];

  for (const key of keyOrder) {
    const entries = groups.get(key)!;
    entries.sort((a, b) => b.ts - a.ts || a.originalIndex - b.originalIndex);
    const newest = entries[0].item;
    deduped.push(newest);

    for (let i = 1; i < entries.length; i += 1) {
      removedDuplicates.push({
        removed: entries[i].item,
        kept: newest,
        normalizedTitle: key,
      });
    }
  }

  return {
    deduped,
    removedDuplicates,
    originalCount: pages.length,
    dedupedCount: deduped.length,
    duplicateCount: removedDuplicates.length,
  };
}

/**
 * Computes how many days Reacher's vector index snapshot lags behind TikTok Shop's live policy update date.
 * Example: Avoid Redirecting Traffic captured 2026-07-06 vs live updated 2026-12-08 => 155 stale days.
 */
export function computeIndexFreshnessGap(
  capturedAt: string,
  liveUpdatedAt: string,
): { staleDays: number; isStale: boolean } {
  const capturedMs = parseDateMs(capturedAt);
  const liveMs = parseDateMs(liveUpdatedAt);
  if (capturedMs === 0 || liveMs === 0 || liveMs <= capturedMs) {
    return { staleDays: 0, isStale: false };
  }
  const staleDays = Math.floor((liveMs - capturedMs) / MS_PER_DAY);
  return {
    staleDays,
    isStale: staleDays > 0,
  };
}

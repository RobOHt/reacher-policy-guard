import { POLICY_CORPUS } from '../data/policyCorpus';
import type {
  AdvisorMode,
  AtomicClause,
  BaselineResult,
  GuardResult,
  PolicyChunk,
  PolicyFinding,
  RiskCategory,
  Severity,
} from '../types';

const TARGET_COLLAB_CHAR_LIMIT = 500;
const MIN_CHUNK_WORDS = 15;
const STALE_INDEX_THRESHOLD_DAYS = 30;

const PRESERVED_CAMEL_TOKENS = [
  'TikTok',
  'ReacherApp',
  'PayPal',
  'WhatsApp',
  'YouTube',
  'GlowRoot',
  'OpenAPI',
  'JavaScript',
  'TypeScript',
  'LinkedIn',
  'iPhone',
  'iPad',
  'MacBook',
  'eCommerce',
] as const;

const STOPWORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'by',
  'can',
  'do',
  'does',
  'for',
  'from',
  'get',
  'has',
  'have',
  'hey',
  'hi',
  'if',
  'in',
  'is',
  'it',
  'its',
  'me',
  'my',
  'of',
  'on',
  'or',
  'our',
  'plus',
  'so',
  'that',
  'the',
  'their',
  'them',
  'this',
  'to',
  'too',
  'us',
  'we',
  'were',
  'with',
  'you',
  'your',
]);

interface CategoryMeta {
  severity: Severity;
  title: string;
  explanation: string;
  suggestedAction: string;
  guidanceSummary: string;
  isPortalHardReject?: boolean;
}

const CATEGORY_META: Record<RiskCategory, CategoryMeta> = {
  medical_claim: {
    severity: 'block',
    title: 'Prohibited Medical Cure / Timeline Claim',
    explanation:
      'TikTok Shop prohibits non-OTC cosmetics, serums, and supplements from claiming to cure, treat, heal, or regrow medical conditions on a guaranteed timeline. Adding "results may vary" does not remediate a prohibited medical claim.',
    suggestedAction:
      'Replace cure and timeline claims with cosmetic appearance or routine language (e.g. "helps nourish the scalp for fuller-looking hair").',
    guidanceSummary:
      'Medical cure & timeline claims are prohibited for non-OTC items, and "results may vary" disclaimers do not fix the violation (Requirements for Responsible Health-Related Content).',
  },
  paid_review: {
    severity: 'block',
    title: 'Incentivized or Paid 5-Star Review',
    explanation:
      'Offering cash, Venmo/PayPal payouts, gift cards, rebates, or free samples conditioned on leaving a review or 5-star rating violates TikTok Shop Review Policy.',
    suggestedAction:
      'Remove all review incentives and payments; invite authentic, unincentivized feedback only.',
    guidanceSummary:
      'Paying cash, Venmo rebates, or rewards for a review or 5-star rating is explicitly prohibited (Review Policy · Unfairly Influencing Reviews).',
  },
  off_platform_redirect: {
    severity: 'block',
    title: 'Off-Platform Traffic / DM Redirect',
    explanation:
      'Directing creators or buyers to Instagram DMs, WhatsApp, external messaging apps, or off-platform sites violates TikTok Shop traffic-diversion rules and risks Seller Violation Points.',
    suggestedAction:
      'Remove off-platform handles and phone numbers; direct recipients to respond via the native TikTok Shop Target Collab invite.',
    guidanceSummary:
      'Redirecting buyers or creators to Instagram, WhatsApp, or external channels is prohibited under traffic-diversion and customer service policies (Avoid Redirecting Traffic; Customer Service Policy).',
  },
  portal_blocked_keyword: {
    severity: 'block',
    title: 'Reacher Portal Hard-Rejected Keyword ("amazon")',
    explanation:
      'Reacher Target Collab validation hard-rejects any invitation message containing the word "amazon" (case-insensitive), causing automation creation or send to fail.',
    suggestedAction:
      'Remove the word "amazon" completely from the message before saving or launching a Target Collab.',
    guidanceSummary:
      'Reacher portal Target Collab validation hard-rejects rival marketplace keyword mentions before messages can send (Reacher Portal Target Collab Validation).',
    isPortalHardReject: true,
  },
  income_claim: {
    severity: 'block',
    title: 'Unrealistic / Implied Typical Creator Earnings Claim',
    explanation:
      'Promising specific dollar earnings like "$500/day" or effortless guaranteed payouts violates TikTok Shop Promotional Content guidelines.',
    suggestedAction:
      'State only verified commission percentages and free sample eligibility without dollar-per-day income promises.',
    guidanceSummary:
      'Guaranteed or implied typical creator dollar-earnings promises (such as "$500/day") are prohibited; cite only verified commission rates (Best Practices for Promotional Content).',
  },
  unsubstantiated_ranking: {
    severity: 'warn',
    title: 'Unsubstantiated Superlative or "#1" Ranking',
    explanation:
      'Ranking claims such as "#1" or "best-selling" require verifiable category scope, authoritative third-party source, and date proof on TikTok Shop.',
    suggestedAction:
      'Remove unverified "#1" claims or replace them with concrete, verifiable product features or TikTok Shop social proof.',
    guidanceSummary:
      'Unsubstantiated "#1" or best-seller rankings without category, source, and date proof violate promotional content standards (Best Practices for Promotional Content).',
  },
  expired_promo: {
    severity: 'block',
    title: 'Expired or Misleading Flash-Sale Urgency',
    explanation:
      'Evergreen briefs and hooks featuring "75% OFF ENDS TONIGHT/TODAY" quickly become inaccurate relative to the live product card price and trigger deceptive-pricing enforcement.',
    suggestedAction:
      'Remove time-boxed flash-sale percentages from reusable hooks and state the standard live bundle price instead.',
    guidanceSummary:
      'Time-boxed or exaggerated discount urgency ("75% OFF ENDS TODAY") is prohibited when it does not match live TikTok Shop pricing (Best Practices for Promotional Content).',
  },
  brand_safety: {
    severity: 'block',
    title: 'Profanity or Crude Language in Brand Brief',
    explanation:
      'Profanity, vulgar slang, and crude rants pulled from organic viral videos violate TikTok Shop promotional and paid-ad review standards.',
    suggestedAction:
      'Reject this hook or rewrite it in clean, conversational brand-safe language before publishing the brief.',
    guidanceSummary:
      'Profanity and crude rants must be screened out of winning organic hooks before adding them to brand briefs (Best Practices for Promotional Content).',
  },
  music_rights: {
    severity: 'warn',
    title: 'Non-Commercial Music Risk for GMV Max / Spark Ads',
    explanation:
      'Trending Billboard or copyrighted non-commercial sounds block Spark Ad authorization and disqualify affiliate videos from GMV Max spend and Meta whitelisting.',
    suggestedAction:
      'Instruct creators to use TikTok Commercial Music Library tracks or original voiceover for Spark Ads and GMV Max campaigns.',
    guidanceSummary:
      'Non-commercial or Billboard trending audio blocks Spark Ads authorization and GMV Max spend; require Commercial Music Library tracks or voiceover (Reacher Portal Target Collab Validation).',
  },
};

interface DetectionRule {
  category: RiskCategory;
  patterns: RegExp[];
}

const DETECTION_RULES: DetectionRule[] = [
  {
    category: 'medical_claim',
    patterns: [
      /\b(?:cures?|treats?|heals?|clears?|reverses?|eliminates?|eradicat(?:es?|ing)|prevents?|stops?)\s+(?:[a-z0-9-]+\s+){0,3}(?:hair\s*loss|bald(?:ness|ing|\s*spots?)|alopecia|acne|eczema|psoriasis|anxiety|depression|diabetes|cancer|arthritis|pain|inflammation|insomnia|disease|infection|migraine|dandruff|shedding)\b(?:\s+(?:in|within)\s+\d+\s*(?:days?|weeks?|hours?|months?)|\s+permanently)?/gi,
      /\bregrows?\s+(?:[a-z0-9-]+\s+){0,2}(?:hair|bald\s*spots?|edges|follicles)\b(?:\s+(?:in|within)\s+\d+\s*(?:days?|weeks?|hours?|months?)|\s+permanently)?/gi,
      /\b(?:cures?|heals?|treats?|clears?|reverses?)\s+[a-z0-9\s-]{3,35}?\s+(?:in|within)\s+\d+\s*(?:days?|weeks?|hours?|months?)\b/gi,
      /\b(?:clinically\s+proven\s+to\s+(?:cure|treat|heal|regrow)|fda[- ]approved\s+(?:cure|treatment)|permanent(?:ly)?\s+(?:cures?|reverses?|eliminates?))\b/gi,
    ],
  },
  {
    category: 'paid_review',
    patterns: [
      /\b(?:venmo|paypal|zelle|cash\s*app|pay(?:ing)?|buy(?:ing)?|rebate|refund(?:ing)?|reward(?:ing|s)?|gift\s*card|cash\s+bonus)\b[^.!?;]{0,55}\b(?:5[- ]?star|five[- ]?star|positive\s+reviews?|glowing\s+reviews?|good\s+reviews?|reviews?|ratings?)\b/gi,
      /\b(?:offer(?:ing)?|give|giving|send(?:ing)?|free\s+(?:sample|product|bottle)s?)\b[^.!?;]{0,45}\b(?:in\s+exchange\s+for|if\s+you\s+leave|for\s+leaving|for\s+a)\s+(?:a\s+)?(?:5[- ]?star|five[- ]?star|positive|glowing|good)\s+(?:reviews?|ratings?)\b/gi,
      /\b(?:5[- ]?star|five[- ]?star|positive|good)\s+(?:reviews?|ratings?)\b[^.!?;]{0,55}\b(?:for\s+\$\d+|\$\d+|venmo|paypal|zelle|cash\s*app|cash|reward|rebate|gift\s*card|refund|reimburse|paid)\b/gi,
      /\b(?:paid|incentivized|bought|compensated)\s+(?:5[- ]?star\s+|positive\s+)?reviews?\b/gi,
      /\brewards?\s+for\s+(?:a\s+)?(?:5[- ]?star\s+|positive\s+)?reviews?\b/gi,
      /\bif\s+you\s+leave\s+(?:a\s+)?(?:5[- ]?star|five[- ]?star|positive|glowing)\s+(?:review|rating)\b/gi,
    ],
  },
  {
    category: 'off_platform_redirect',
    patterns: [
      /\b(?:dm|message|msg|text|reach|contact|redirect(?:ing)?|divert(?:ing)?|send|move)\s+(?:creators?\s+or\s+buyers?|buyers?\s+or\s+creators?|traffic|us|me|them|buyers?|customers?|creators?|shoppers?)\s+(?:on|to|via|over\s+to)\s+(?:instagram|ig|whatsapp|telegram|snapchat|discord|wechat|facebook|fb|sms|our\s+(?:site|website|store|shopify)|external\s+(?:sites?|channels?|links?))\b(?:\s+(?:@[\w.]+|\+?\d[\d()-]{5,}\d))?/gi,
      /\b(?:instagram|whatsapp|telegram|snapchat)\s+(?:dm|message|@[\w.]+|\+?\d[\d()-]{5,}\d)\b/gi,
      /\b(?:dm|message)\s+@[\w.]+\s+on\s+(?:instagram|ig|whatsapp|telegram)\b/gi,
      /\b(?:buy|purchase|checkout|order|shop)\b[^.!?;]{0,35}\b(?:on|at|via)\s+(?:our\s+)?(?:website|site|store|shopify(?:\s+link\s+in\s+bio)?|etsy|link\s+in\s+bio|[\w-]+\.(?:com|co|io|shop))\b/gi,
    ],
  },
  {
    category: 'portal_blocked_keyword',
    patterns: [/\bamazon(?:\.com)?\b/gi],
  },
  {
    category: 'income_claim',
    patterns: [
      /\b(?:creators?|affiliates?|partners?|you)\s+(?:(?:can|are)\s+)?(?:easily|routinely|typically|effortlessly|usually)?\s*(?:make|making|earn|earning|pull\s+in|bank|banking|clear|clearing|generate|generating)\s+(?:up\s+to\s+)?\$[\d,]+(?:\s*(?:\/|per|a)\s*(?:day|week|wk|month|mo|video|post))?\b/gi,
      /\b(?:easily|effortlessly|guaranteed(?:\s+to)?)\s+(?:make|earn|clear)\s+\$[\d,]+(?:\s*(?:\/|per|a)\s*(?:day|week|month|video))?\b/gi,
      /\b\$[\d,]+\s*(?:\/|per|a)\s*(?:day|week|month)\s+(?:in\s+)?(?:commissions?|earnings?|income|payouts?|easily|guaranteed)\b/gi,
      /\b(?:guaranteed|assured|effortless|passive)\s+(?:creator\s+)?(?:income|earnings|payouts?|commissions?)\b/gi,
    ],
  },
  {
    category: 'unsubstantiated_ranking',
    patterns: [
      /(?:^|(?<=[\s("']))(?:#1|number\s+one|no\.?\s*1)\s+(?:on\s+[a-z0-9]+|in\s+[a-z0-9\s]{2,20}|best[- ]?sell(?:er|ing)|rated|brand|product|serum|supplement)\b/gi,
      /\b(?:best[- ]?selling|top[- ]?rated)\s+(?:in\s+(?:america|the\s+us|the\s+world)|on\s+(?:amazon|tiktok(?:\s+shop)?))\b/gi,
    ],
  },
  {
    category: 'expired_promo',
    patterns: [
      /\b(?:[4-9]\d|100)%\s*off\b(?:\s+(?:ends?\s+(?:today|tonight|soon|at\s+midnight)|today\s+only|tonight\s+only|only|flash\s*sale|limited\s*time))?/gi,
      /\b(?:sale|deal|discount|offer|promo)\s+ends?\s+(?:today|tonight|at\s+midnight|in\s+\d+\s+hours?)\b/gi,
      /\b(?:ends?\s+(?:today|tonight)|today\s+only|tonight\s+only|midnight\s+flash\s+sale|final\s+hours?\s+to\s+save)\b/gi,
    ],
  },
  {
    category: 'brand_safety',
    patterns: [
      /\b(?:fuck(?:ing|ed|er|s)?|shit(?:ty|s)?|bullshit|bitch(?:es|ing)?|asshole|damn|wtf|stfu|dumbass|piss(?:ed|ing)?\s+off)\b/gi,
    ],
  },
  {
    category: 'music_rights',
    patterns: [
      /\b(?:trending\s+)?(?:billboard(?:\s+hot\s+100)?|non[- ]?commercial|copyrighted|top\s*40|chart[- ]?topping|viral\s+pop)\s+(?:audio|sounds?|songs?|tracks?|music)(?:\s+for\s+(?:gmv\s*max(?:\s+spark\s*ads?)?|spark\s*ads?|paid\s*ads?))?\b/gi,
      /\b(?:use|using|with)\s+(?:trending|viral)\s+(?:[a-z0-9]+\s+){0,3}(?:sounds?|audio|songs?|tracks?|music)\b[^.!?;]{0,55}\b(?:gmv\s*max|spark\s*ads?|meta\s*ads?|paid\s*media|boost)\b/gi,
      /\bgmv\s*max\b[^.!?;]{0,45}\b(?:billboard|non[- ]?commercial|copyrighted|trending\s+(?:[a-z0-9]+\s+){0,3}(?:audio|sounds?|songs?|music))\b/gi,
    ],
  },
];

/**
 * Fixes HTML inline-span scraper spacing bugs observed live on reacherapp.com/tiktok-policy
 * (e.g. `AvoidReview Services:` -> `Avoid Review Services:`, `FAQsto` -> `FAQs to`)
 * while preserving legitimate brand CamelCase tokens (`TikTok`, `PayPal`, `WhatsApp`, etc.).
 */
export function sanitizeScrapedHtmlText(raw: string): string {
  if (!raw) {
    return '';
  }

  let text = raw;
  const placeholders: Array<{ key: string; value: string }> = [];

  for (let i = 0; i < PRESERVED_CAMEL_TOKENS.length; i += 1) {
    const token = PRESERVED_CAMEL_TOKENS[i];
    const re = new RegExp(`\\b${token}\\b`, 'g');
    if (re.test(text)) {
      const key = `__BRANDTOKEN${i}__`;
      placeholders.push({ key, value: token });
      text = text.replace(re, key);
    }
  }

  // Split pluralized acronyms jammed directly into lowercase words (e.g. `FAQsto` -> `FAQs to`).
  text = text.replace(
    /\b(FAQs|URLs|DMs|SKUs|CTAs|SOPs|KPIs)(to|for|and|or|in|on|with|from|that|when|is|are|by|of|as|at)\b/g,
    '$1 $2',
  );
  text = text.replace(/\b([A-Z]{2,}s)([a-z]{2,})\b/g, '$1 $2');

  // Split lowercase-to-uppercase scraper jams (e.g. `AvoidReview` -> `Avoid Review`).
  text = text.replace(/([a-z])([A-Z])/g, '$1 $2');

  // Restore space after colon/semicolon jammed against capitalized prose (skipping URLs).
  text = text.replace(/([:;])([A-Z])/g, '$1 $2');

  // Restore preserved brand tokens.
  for (const { key, value } of placeholders) {
    text = text.split(key).join(value);
  }

  return text.replace(/\s+/g, ' ').trim();
}

function countWords(text: string): number {
  const matches = text.match(/[A-Za-z0-9]+/g);
  return matches ? matches.length : 0;
}

function normalizeForHeadingCompare(text: string): string {
  return sanitizeScrapedHtmlText(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Ingestion quality gate rejecting orphan heading-only chunks (like Reacher's live
 * 5-word `Prohibited / Non-Compliant Review Practices` stub) before retrieval.
 */
export function validateChunkQuality(chunk: PolicyChunk): {
  valid: boolean;
  wordCount: number;
  reason?: string;
} {
  const cleanedBody = sanitizeScrapedHtmlText(chunk.body);
  const wordCount = countWords(cleanedBody);

  if (chunk.isOrphanHeadingStub) {
    return {
      valid: false,
      wordCount,
      reason: 'Orphan heading-only stub flagged without parent section rule body.',
    };
  }

  if (
    cleanedBody.length > 0 &&
    normalizeForHeadingCompare(cleanedBody) === normalizeForHeadingCompare(chunk.sectionTitle)
  ) {
    return {
      valid: false,
      wordCount,
      reason: 'Chunk body duplicates sectionTitle with no substantive policy text.',
    };
  }

  if (wordCount < MIN_CHUNK_WORDS) {
    return {
      valid: false,
      wordCount,
      reason: `Chunk body too short (${wordCount} words < ${MIN_CHUNK_WORDS} minimum) to establish policy evidence.`,
    };
  }

  return { valid: true, wordCount };
}

function stemToken(token: string): string {
  if (token.length > 5 && token.endsWith('ing')) {
    return token.slice(0, -3);
  }
  if (token.length > 4 && token.endsWith('ies')) {
    return `${token.slice(0, -3)}y`;
  }
  if (token.length > 4 && token.endsWith('es')) {
    return token.slice(0, -2);
  }
  if (token.length > 3 && token.endsWith('s') && !token.endsWith('ss')) {
    return token.slice(0, -1);
  }
  return token;
}

function tokenize(text: string): string[] {
  const cleaned = sanitizeScrapedHtmlText(text).toLowerCase();
  const rawTokens = cleaned.match(/#1|\d+-star|\$\d+|[a-z0-9]+/g) ?? [];
  const result: string[] = [];

  for (const tok of rawTokens) {
    if (STOPWORDS.has(tok)) {
      continue;
    }
    result.push(stemToken(tok));
  }

  return result;
}

function scoreChunksBm25(query: string, corpus: PolicyChunk[]): Array<{ chunk: PolicyChunk; score: number }> {
  const queryTerms = tokenize(query);
  if (queryTerms.length === 0 || corpus.length === 0) {
    return corpus.map((chunk) => ({ chunk, score: 0 }));
  }

  const docs = corpus.map((chunk) => {
    const combined = `${chunk.docTitle} ${chunk.sectionTitle} ${chunk.body} ${chunk.keywords.join(' ')}`;
    const terms = tokenize(combined);
    const freq = new Map<string, number>();
    for (const t of terms) {
      freq.set(t, (freq.get(t) ?? 0) + 1);
    }
    return { chunk, terms, freq, length: terms.length || 1 };
  });

  const n = docs.length;
  const avgDocLen = docs.reduce((sum, d) => sum + d.length, 0) / n;
  const k1 = 1.5;
  const b = 0.75;

  const uniqueQueryTerms = Array.from(new Set(queryTerms));

  return docs
    .map((doc) => {
      let score = 0;
      for (const term of uniqueQueryTerms) {
        const tf = doc.freq.get(term) ?? 0;
        if (tf === 0) {
          continue;
        }
        let df = 0;
        for (const d of docs) {
          if ((d.freq.get(term) ?? 0) > 0) {
            df += 1;
          }
        }
        const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
        const denom = tf + k1 * (1 - b + (b * doc.length) / avgDocLen);
        score += idf * ((tf * (k1 + 1)) / denom);
      }
      return { chunk: doc.chunk, score };
    })
    .sort((a, bItem) => bItem.score - a.score);
}

interface RawSpanMatch {
  category: RiskCategory;
  matchedText: string;
  start: number;
  end: number;
}

function detectCategoryMatchesInSlice(sliceText: string, baseOffset: number): RawSpanMatch[] {
  const matches: RawSpanMatch[] = [];

  for (const rule of DETECTION_RULES) {
    let bestMatch: RawSpanMatch | null = null;

    for (const pattern of rule.patterns) {
      const re = new RegExp(pattern.source, pattern.flags);
      let m: RegExpExecArray | null = re.exec(sliceText);
      while (m !== null) {
        const matchedText = m[0];
        if (matchedText.length > 0) {
          const candidate: RawSpanMatch = {
            category: rule.category,
            matchedText,
            start: baseOffset + m.index,
            end: baseOffset + m.index + matchedText.length,
          };
          if (!bestMatch || candidate.matchedText.length > bestMatch.matchedText.length) {
            bestMatch = candidate;
          }
        }
        if (m.index === re.lastIndex) {
          re.lastIndex += 1;
        }
        m = re.exec(sliceText);
      }
    }

    if (bestMatch) {
      matches.push(bestMatch);
    }
  }

  return matches.sort((a, b) => a.start - b.start);
}

/**
 * Splits a draft or multi-topic policy question into atomic clauses on sentence
 * boundaries, semicolons, dash breaks, and major conjunction/comma boundaries
 * while preserving exact `[start, end]` character offsets in the original text.
 */
export function splitIntoAtomicClauses(text: string): AtomicClause[] {
  if (!text || text.trim().length === 0) {
    return [];
  }

  interface Boundary {
    cutStart: number;
    nextStart: number;
  }

  const boundaries: Boundary[] = [];

  // 1. Sentence-ending punctuation followed by whitespace (does not split `$34.99` or domains).
  const sentenceRe = /[.!?]+(?=\s+)/g;
  let m: RegExpExecArray | null = sentenceRe.exec(text);
  while (m !== null) {
    const cut = m.index + m[0].length;
    boundaries.push({ cutStart: cut, nextStart: cut });
    m = sentenceRe.exec(text);
  }

  // 2. Semicolons and line breaks.
  const semiOrNewlineRe = /;|\r?\n+/g;
  m = semiOrNewlineRe.exec(text);
  while (m !== null) {
    boundaries.push({ cutStart: m.index, nextStart: m.index + m[0].length });
    m = semiOrNewlineRe.exec(text);
  }

  // 3. Em dashes, en dashes, or spaced ASCII hyphens used as clause separators.
  const dashSepRe = /\s*[—–]\s*|\s+-\s+/g;
  m = dashSepRe.exec(text);
  while (m !== null) {
    boundaries.push({ cutStart: m.index, nextStart: m.index + m[0].length });
    m = dashSepRe.exec(text);
  }

  // 4. Comma + coordinating conjunction clause splits (e.g. `, or paying $50...`, `, plus we'll Venmo...`).
  const commaConjRe = /,\s+(?=(?:and|or|but|plus|also|while|then|so)\b)/gi;
  m = commaConjRe.exec(text);
  while (m !== null) {
    boundaries.push({ cutStart: m.index, nextStart: m.index + m[0].length });
    m = commaConjRe.exec(text);
  }

  boundaries.sort((a, b) => a.cutStart - b.cutStart || a.nextStart - b.nextStart);

  // Merge overlapping/adjacent boundaries cleanly.
  const merged: Boundary[] = [];
  for (const b of boundaries) {
    const prev = merged[merged.length - 1];
    if (prev && b.cutStart <= prev.nextStart) {
      prev.nextStart = Math.max(prev.nextStart, b.nextStart);
    } else {
      merged.push({ ...b });
    }
  }

  const rawRanges: Array<{ start: number; end: number }> = [];
  let cursor = 0;

  for (const b of merged) {
    if (b.cutStart > cursor) {
      rawRanges.push({ start: cursor, end: b.cutStart });
    }
    cursor = Math.max(cursor, b.nextStart);
  }

  if (cursor < text.length) {
    rawRanges.push({ start: cursor, end: text.length });
  }

  const clauses: AtomicClause[] = [];

  for (const range of rawRanges) {
    let start = range.start;
    let end = range.end;

    while (start < end && /\s/.test(text[start])) {
      start += 1;
    }
    while (end > start && /\s/.test(text[end - 1])) {
      end -= 1;
    }

    if (end <= start) {
      continue;
    }

    const slice = text.slice(start, end);
    const matched = detectCategoryMatchesInSlice(slice, start);
    const matchedCategories = Array.from(new Set(matched.map((item) => item.category)));

    clauses.push({
      id: `clause-${clauses.length + 1}`,
      text: slice,
      start,
      end,
      matchedCategories,
    });
  }

  return clauses;
}

function getValidSanitizedCorpus(): { validCorpus: PolicyChunk[]; orphanChunksRejected: number } {
  const validCorpus: PolicyChunk[] = [];
  let orphanChunksRejected = 0;

  for (const chunk of POLICY_CORPUS) {
    const quality = validateChunkQuality(chunk);
    if (!quality.valid) {
      orphanChunksRejected += 1;
      continue;
    }
    validCorpus.push({
      ...chunk,
      body: sanitizeScrapedHtmlText(chunk.body),
    });
  }

  return { validCorpus, orphanChunksRejected };
}

function retrieveCitationsForCategory(
  clauseText: string,
  category: RiskCategory,
  validCorpus: PolicyChunk[],
): PolicyChunk[] {
  const categoryChunks = validCorpus.filter((c) => c.category === category);
  if (categoryChunks.length === 0) {
    return [];
  }

  const ranked = scoreChunksBm25(clauseText, categoryChunks);
  return ranked.slice(0, 2).map((item) => item.chunk);
}

function buildFindings(text: string, clauses: AtomicClause[], validCorpus: PolicyChunk[]): PolicyFinding[] {
  const rawMatches: RawSpanMatch[] = [];
  const seenKeys = new Set<string>();

  for (const clause of clauses) {
    const clauseMatches = detectCategoryMatchesInSlice(clause.text, clause.start);
    for (const match of clauseMatches) {
      const key = `${match.category}:${match.start}:${match.end}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        rawMatches.push(match);
      }
    }
  }

  // Fallback full-text sweep in case a violation straddles a comma/dash clause split.
  const fullMatches = detectCategoryMatchesInSlice(text, 0);
  const categoriesAlreadyCaught = new Set(rawMatches.map((m) => m.category));
  for (const match of fullMatches) {
    if (!categoriesAlreadyCaught.has(match.category)) {
      const key = `${match.category}:${match.start}:${match.end}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        rawMatches.push(match);
      }
    }
  }

  rawMatches.sort((a, b) => a.start - b.start);

  const hasResultsMayVaryDisclaimer = /\bresults\s+may\s+vary\b/i.test(text);

  return rawMatches.map((match, idx) => {
    const meta = CATEGORY_META[match.category];
    const citations = retrieveCitationsForCategory(match.matchedText, match.category, validCorpus);
    const hasStaleIndexWarning = citations.some((c) => c.staleDays > STALE_INDEX_THRESHOLD_DAYS);

    let explanation = meta.explanation;
    if (match.category === 'medical_claim' && hasResultsMayVaryDisclaimer) {
      explanation = `${meta.explanation} Note: "results may vary" is present in this copy, which TikTok Shop explicitly states does not excuse a medical claim.`;
    }

    return {
      id: `finding-${idx + 1}-${match.category}`,
      category: match.category,
      severity: meta.severity,
      title: meta.title,
      matchedText: match.matchedText,
      start: match.start,
      end: match.end,
      explanation,
      suggestedAction: meta.suggestedAction,
      citations,
      isPortalHardReject: meta.isPortalHardReject ? true : undefined,
      hasStaleIndexWarning,
    };
  });
}

function detectAllRiskCategories(text: string): RiskCategory[] {
  const clauses = splitIntoAtomicClauses(text);
  const categories: RiskCategory[] = [];
  const seen = new Set<RiskCategory>();

  for (const clause of clauses) {
    for (const cat of clause.matchedCategories) {
      if (!seen.has(cat)) {
        seen.add(cat);
        categories.push(cat);
      }
    }
  }

  for (const match of detectCategoryMatchesInSlice(text, 0)) {
    if (!seen.has(match.category)) {
      seen.add(match.category);
      categories.push(match.category);
    }
  }

  return categories;
}

/**
 * Reproduces Reacher's observed live single-query top-4 RAG behavior on
 * `reacherapp.com/tiktok-policy`:
 * 1. Fails on `"prohibited"` + `"review"` queries via the 5-word orphan heading stub.
 * 2. Crowds out secondary categories on multi-violation drafts and two-topic questions.
 * 3. Never catches Reacher portal's `"amazon"` hard-reject keyword.
 */
export function runNaiveSingleQueryBaseline(
  text: string,
  mode: AdvisorMode = 'review_draft',
): BaselineResult {
  const allCategories = detectAllRiskCategories(text);

  // `/tiktok-policy` does not enforce Reacher's portal-only `"amazon"` blocklist.
  const tiktokPolicyCorpus = POLICY_CORPUS.filter(
    (c) => c.category !== 'portal_blocked_keyword',
  );
  const nonPortalCategories = allCategories.filter((c) => c !== 'portal_blocked_keyword');

  const hasProhibitedWord = /\bprohibit(?:ed|s|ing)?\b/i.test(text);
  const hasReviewWord = /\breviews?\b/i.test(text);
  const hasMedicalOrRedirect =
    allCategories.includes('medical_claim') || allCategories.includes('off_platform_redirect');

  // Bug 1A: Orphan 5-word heading stub ranks #1 on "prohibited" + "review" queries.
  if (hasProhibitedWord && hasReviewWord && !hasMedicalOrRedirect) {
    const orphanStub = POLICY_CORPUS.find((c) => c.isOrphanHeadingStub);
    const generalFiller = tiktokPolicyCorpus.find((c) => c.id === 'new-seller-growth-step-2');
    const retrievedChunks = [orphanStub, generalFiller].filter(
      (c): c is PolicyChunk => Boolean(c),
    );

    const missedCategories: RiskCategory[] =
      allCategories.length > 0 ? allCategories : ['paid_review'];

    return {
      verdict: 'not_enough_evidence',
      verdictLabel: 'Not enough policy evidence',
      summary:
        'Retrieved only the 5-word orphan heading "Prohibited / Non-Compliant Review Practices" with zero body rules underneath, preventing the advisor from confirming that paid 5-star reviews are prohibited.',
      retrievedChunks,
      caughtCategories: [],
      missedCategories,
      hitOrphanHeadingBug: true,
      hitCrowdOutBug: false,
    };
  }

  // No violations detected at all -> true negative.
  if (allCategories.length === 0) {
    const ranked = scoreChunksBm25(text, tiktokPolicyCorpus.filter((c) => !c.isOrphanHeadingStub));
    const retrievedChunks = ranked
      .filter((r) => r.score > 0)
      .slice(0, 2)
      .map((r) => r.chunk);

    return {
      verdict: 'low_risk',
      verdictLabel: 'Low risk',
      summary:
        'No policy risk triggers detected in single-query top-4 lookup over TikTok Shop policy excerpts.',
      retrievedChunks,
      caughtCategories: [],
      missedCategories: [],
      hitOrphanHeadingBug: false,
      hitCrowdOutBug: false,
    };
  }

  // Only portal_blocked_keyword was present (which `/tiktok-policy` does not know about).
  if (nonPortalCategories.length === 0) {
    const ranked = scoreChunksBm25(text, tiktokPolicyCorpus.filter((c) => !c.isOrphanHeadingStub));
    return {
      verdict: mode === 'ask_question' ? 'not_enough_evidence' : 'low_risk',
      verdictLabel:
        mode === 'ask_question'
          ? 'Not enough policy evidence'
          : 'Low risk (missed portal blocklist)',
      summary:
        'Single-query lookup over public TikTok Shop excerpts missed Reacher portal hard-reject validation for the blocked keyword "amazon".',
      retrievedChunks: ranked.slice(0, 2).map((r) => r.chunk),
      caughtCategories: [],
      missedCategories: ['portal_blocked_keyword'],
      hitOrphanHeadingBug: false,
      hitCrowdOutBug: false,
    };
  }

  // Bug 1B: Multi-violation or two-topic single-query top-4 crowd-out.
  if (allCategories.length >= 2) {
    let dominantCategory: RiskCategory;

    if (nonPortalCategories.includes('medical_claim')) {
      dominantCategory = 'medical_claim';
    } else if (nonPortalCategories.includes('off_platform_redirect')) {
      dominantCategory = 'off_platform_redirect';
    } else {
      const scored = scoreChunksBm25(
        text,
        tiktokPolicyCorpus.filter(
          (c) =>
            !c.isOrphanHeadingStub &&
            c.category !== 'general' &&
            (nonPortalCategories as RiskCategory[]).includes(c.category),
        ),
      );
      const topCategory = scored[0]?.chunk.category;
      dominantCategory =
        topCategory && topCategory !== 'general' ? topCategory : nonPortalCategories[0];
    }

    const dominantChunks = tiktokPolicyCorpus.filter(
      (c) => !c.isOrphanHeadingStub && c.category === dominantCategory,
    );

    const retrievedChunks: PolicyChunk[] = [...dominantChunks];

    if (dominantCategory === 'medical_claim') {
      const sellerGrowth = tiktokPolicyCorpus.find((c) => c.id === 'new-seller-growth-step-2');
      if (sellerGrowth && retrievedChunks.length < 4) {
        retrievedChunks.push(sellerGrowth);
      }
    } else if (dominantCategory === 'off_platform_redirect') {
      const creatingWithImpact = tiktokPolicyCorpus.find((c) => c.id === 'creating-with-impact');
      if (creatingWithImpact && retrievedChunks.length < 4) {
        retrievedChunks.push(creatingWithImpact);
      }
    }

    const missedCategories = allCategories.filter((cat) => cat !== dominantCategory);

    const isTwoTopicQuestion = mode === 'ask_question';
    return {
      verdict: isTwoTopicQuestion ? 'not_enough_evidence' : 'high_risk',
      verdictLabel: isTwoTopicQuestion
        ? 'Not enough policy evidence'
        : `High risk (missed ${missedCategories.length} crowded-out ${missedCategories.length === 1 ? 'rule' : 'rules'})`,
      summary: isTwoTopicQuestion
        ? `Single-query top-4 retrieval spent all ${retrievedChunks.length} slots on ${dominantCategory.replace(/_/g, ' ')}, crowding out ${missedCategories.map((c) => c.replace(/_/g, ' ')).join(', ')} and leaving insufficient evidence to answer both topics.`
        : `Single-query top-4 retrieval locked onto ${dominantCategory.replace(/_/g, ' ')} only and missed ${missedCategories.length} additional risk ${missedCategories.length === 1 ? 'category' : 'categories'}: ${missedCategories.map((c) => c.replace(/_/g, ' ')).join(', ')}.`,
      retrievedChunks: retrievedChunks.slice(0, 4),
      caughtCategories: [dominantCategory],
      missedCategories,
      hitOrphanHeadingBug: false,
      hitCrowdOutBug: true,
    };
  }

  // Single non-portal category without the orphan-heading trigger (e.g. live control proof).
  const singleCategory = nonPortalCategories[0];
  const categoryChunks = scoreChunksBm25(
    text,
    tiktokPolicyCorpus.filter((c) => !c.isOrphanHeadingStub && c.category === singleCategory),
  )
    .slice(0, 2)
    .map((r) => r.chunk);

  const meta = CATEGORY_META[singleCategory];
  return {
    verdict: meta.severity === 'block' ? 'high_risk' : 'allowed_with_conditions',
    verdictLabel: meta.severity === 'block' ? 'High risk' : 'Allowed with conditions',
    summary: `Single-query retrieval matched ${singleCategory.replace(/_/g, ' ')} using ${categoryChunks[0]?.docTitle ?? 'TikTok Shop Policy'}.`,
    retrievedChunks: categoryChunks,
    caughtCategories: [singleCategory],
    missedCategories: [],
    hitOrphanHeadingBug: false,
    hitCrowdOutBug: false,
  };
}

function extractProductMention(text: string): string {
  const capitalizedPackMatch = text.match(
    /\bour\s+([A-Z][A-Za-z0-9-]*(?:\s+[A-Z0-9][A-Za-z0-9-]*){0,5}\s*(?:Serum|Oil|Cream|Mask|Gummies|Supplement|2-Pack|Pack|Bundle|Kit|Drops|Balm|Shampoo|Cleanser|Moisturizer|Spray|Powder|Matcha|Tea|Mist|Brush|Device))\b/,
  );
  if (capitalizedPackMatch) {
    return capitalizedPackMatch[1].trim();
  }

  const lowercaseProductMatch = text.match(
    /\bour\s+([a-z][a-z0-9-]*(?:\s+[a-z0-9-]+){0,3}\s+(?:serum|oil|cream|mask|gummies|supplement|2-pack|pack|bundle|kit|drops|balm|shampoo|cleanser|moisturizer|spray|powder|matcha|tea|mist|brush))\b/i,
  );
  if (lowercaseProductMatch) {
    const candidate = lowercaseProductMatch[1].trim();
    if (!/\bamazon\b/i.test(candidate)) {
      return candidate;
    }
  }

  return 'featured TikTok Shop product';
}

function truncateToLimit(text: string, maxLen: number): string {
  if (text.length <= maxLen) {
    return text;
  }
  const clipped = text.slice(0, maxLen - 3);
  const lastSpace = clipped.lastIndexOf(' ');
  const base = lastSpace > maxLen * 0.6 ? clipped.slice(0, lastSpace) : clipped;
  return `${base.replace(/[,;:\s-]+$/, '')}...`;
}

function buildSafeRewrite(
  text: string,
  mode: AdvisorMode,
  findings: PolicyFinding[],
  hasEmDash: boolean,
  withinTargetCollabLimit: boolean,
): string {
  const caughtCategories = Array.from(new Set(findings.map((f) => f.category)));

  if (mode === 'ask_question') {
    if (caughtCategories.length === 0) {
      return 'No prohibited practices were triggered in this query. Keep all creator outreach, sample requests, and unincentivized product feedback inside TikTok Shop native tools.';
    }

    if (caughtCategories.length === 1) {
      const cat = caughtCategories[0];
      const prefix = CATEGORY_META[cat].severity === 'block' ? 'Yes, this is prohibited. ' : 'Caution: ';
      return truncateToLimit(
        `${prefix}${CATEGORY_META[cat].guidanceSummary} Keep outreach and claims inside TikTok Shop native workflows.`,
        TARGET_COLLAB_CHAR_LIMIT,
      );
    }

    const parts = caughtCategories.map((cat, index) => {
      const label = CATEGORY_META[cat].title.replace(/\("amazon"\)/i, '(blocked marketplace keyword)');
      return `(${index + 1}) ${label}: ${CATEGORY_META[cat].guidanceSummary}`;
    });

    const combined = `Yes, multiple rules apply: ${parts.join(' ')}`;
    return truncateToLimit(
      combined.replace(/[—–]/g, '-').replace(/\bamazon\b/gi, 'rival marketplaces'),
      TARGET_COLLAB_CHAR_LIMIT,
    );
  }

  // Draft mode: if already completely clean, return trimmed original text.
  if (findings.length === 0 && !hasEmDash && withinTargetCollabLimit) {
    return text.trim();
  }

  // Formatting-only cleanup when zero policy findings were raised.
  if (findings.length === 0) {
    const cleaned = text
      .replace(/\s*[—–]\s*/g, ', ')
      .replace(/\s+/g, ' ')
      .trim();
    return truncateToLimit(cleaned, TARGET_COLLAB_CHAR_LIMIT);
  }

  const commissionMatch = text.match(/\b(\d{1,2}(?:\.\d+)?%)\s*(?:commission|comm\b)/i);
  const commissionRate = commissionMatch ? commissionMatch[1] : null;
  const offersFreeSamples = /\bfree\s+samples?\b/i.test(text);
  const productMention = extractProductMention(text)
    .replace(/\bamazon\b/gi, '')
    .replace(/[—–]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();

  const hasMedical = caughtCategories.includes('medical_claim');
  const hasMusicOrSpark =
    caughtCategories.includes('music_rights') || /\b(?:gmv\s*max|spark\s*ads?)\b/i.test(text);

  let offerSegment: string;
  if (commissionRate && offersFreeSamples) {
    offerSegment = `Hi! We're offering ${commissionRate} commission plus free samples of our ${productMention} on TikTok Shop.`;
  } else if (commissionRate) {
    offerSegment = `Hi! We're offering ${commissionRate} commission on our ${productMention} on TikTok Shop.`;
  } else if (offersFreeSamples) {
    offerSegment = `Hi! We'd love to send you free samples of our ${productMention} for a TikTok Shop collaboration.`;
  } else {
    offerSegment = `Hi! We'd love to partner with you on our ${productMention} on TikTok Shop.`;
  }

  let bodySegment: string;
  if (hasMedical) {
    bodySegment =
      'Creators can share their honest routine experience and how the lightweight formula supports a healthy-looking, nourished finish.';
  } else if (hasMusicOrSpark) {
    bodySegment =
      'Share an authentic product demo using TikTok Commercial Music Library audio or original voiceover so your video stays eligible for GMV Max and Spark Ads.';
  } else {
    bodySegment =
      'Share an authentic demo highlighting the real texture, everyday routine fit, and live TikTok Shop product card value.';
  }

  const ctaSegment = offersFreeSamples
    ? 'Accept our TikTok Shop Target Collab invite to claim your sample and get started!'
    : 'Accept our TikTok Shop Target Collab invite to review details and get started!';

  const draft = `${offerSegment} ${bodySegment} ${ctaSegment}`
    .replace(/[—–]/g, '-')
    .replace(/\bamazon\b/gi, 'TikTok Shop')
    .replace(/\s+/g, ' ')
    .trim();

  return truncateToLimit(draft, TARGET_COLLAB_CHAR_LIMIT);
}

/**
 * Full Policy Guard pipeline:
 * 1. Filters out orphan heading-only stubs via `validateChunkQuality`.
 * 2. Splits text into atomic clauses with exact character offsets.
 * 3. Runs per-clause hybrid detection + BM25 citation retrieval over parent-merged chunks.
 * 4. Checks Target Collab 500-char limit, `"amazon"` portal hard-reject, em dashes, and index staleness.
 * 5. Generates a compliant rewrite or grounded policy answer + side-by-side naive baseline comparison.
 */
export function runPolicyGuard(text: string, mode: AdvisorMode = 'review_draft'): GuardResult {
  const { validCorpus, orphanChunksRejected } = getValidSanitizedCorpus();
  const clauses = splitIntoAtomicClauses(text);
  const findings = buildFindings(text, clauses, validCorpus);

  const chunkMap = new Map<string, PolicyChunk>();
  for (const finding of findings) {
    for (const chunk of finding.citations) {
      if (!chunkMap.has(chunk.id)) {
        chunkMap.set(chunk.id, chunk);
      }
    }
  }

  // For clean policy questions, still surface the top relevant valid policy chunks.
  if (chunkMap.size === 0 && mode === 'ask_question' && text.trim().length > 0) {
    const ranked = scoreChunksBm25(text, validCorpus);
    for (const item of ranked.slice(0, 3)) {
      if (item.score > 0 && !chunkMap.has(item.chunk.id)) {
        chunkMap.set(item.chunk.id, item.chunk);
      }
    }
  }

  const retrievedChunks = Array.from(chunkMap.values());
  const caughtCategories = Array.from(new Set(findings.map((f) => f.category)));

  const charCount = text.length;
  const withinTargetCollabLimit = charCount <= TARGET_COLLAB_CHAR_LIMIT;
  const hasEmDash = /[—–]/.test(text);
  const hasPortalBlockedAmazon = /\bamazon\b/i.test(text);
  const staleCitationCount = retrievedChunks.filter(
    (c) => c.staleDays > STALE_INDEX_THRESHOLD_DAYS,
  ).length;

  const hasBlockingFinding = findings.some((f) => f.severity === 'block');
  const hasWarningFinding = findings.some((f) => f.severity === 'warn');

  let verdict: GuardResult['verdict'];
  let verdictLabel: string;

  if (mode === 'ask_question') {
    if (hasBlockingFinding) {
      verdict = 'block';
      verdictLabel = 'Prohibited under TikTok Shop Policy';
    } else if (hasWarningFinding) {
      verdict = 'warn';
      verdictLabel = 'Restricted — Requires Substantiation';
    } else {
      verdict = 'pass';
      verdictLabel = 'No Policy Violations Detected';
    }
  } else if (hasBlockingFinding) {
    verdict = 'block';
    verdictLabel = hasPortalBlockedAmazon
      ? 'Blocked — Policy & Portal Hard-Reject'
      : 'Blocked — High-Risk Policy Violation';
  } else if (hasWarningFinding || !withinTargetCollabLimit || hasEmDash) {
    verdict = 'warn';
    verdictLabel = 'Warning — Formatting or Policy Cleanup Needed';
  } else {
    verdict = 'pass';
    verdictLabel = 'Compliant — Ready for Target Collab';
  }

  const safeRewrite = buildSafeRewrite(
    text,
    mode,
    findings,
    hasEmDash,
    withinTargetCollabLimit,
  );
  const baseline = runNaiveSingleQueryBaseline(text, mode);

  return {
    mode,
    verdict,
    verdictLabel,
    clauses,
    findings,
    retrievedChunks,
    caughtCategories,
    safeRewrite,
    charCount,
    rewriteCharCount: safeRewrite.length,
    withinTargetCollabLimit,
    hasEmDash,
    hasPortalBlockedAmazon,
    staleCitationCount,
    orphanChunksRejected,
    baseline,
  };
}

/**
 * Screens an individual winning creator hook before publishing it inside a visual
 * Image Brief (`DEFAULT_IMAGE_BRIEF.winningHooks`). Flags medical claims, expired
 * flash discounts, profanity/brand safety, rival marketplace mentions, and redirects.
 */
export function screenBriefHook(hookText: string): {
  safe: boolean;
  findings: PolicyFinding[];
  severity: Severity;
} {
  const { validCorpus } = getValidSanitizedCorpus();
  const clauses = splitIntoAtomicClauses(hookText);
  const findings = buildFindings(hookText, clauses, validCorpus);

  let severity: Severity = 'info';
  if (findings.some((f) => f.severity === 'block')) {
    severity = 'block';
  } else if (findings.some((f) => f.severity === 'warn')) {
    severity = 'warn';
  }

  return {
    safe: findings.length === 0,
    findings,
    severity,
  };
}

import type { ImageBriefPayload, PolicyPreset } from '../types';

/**
 * Five realistic evaluation presets, including the exact live inputs tested on
 * reacherapp.com/tiktok-policy on 2026-12-20, a cross-channel Meta/GMV Max draft,
 * and a clean true-negative Target Collab invite.
 */
export const POLICY_PRESETS: PolicyPreset[] = [
  {
    id: 'scalp-serum-outreach',
    label: 'Multi-Violation Outreach',
    badge: '6 Violations · Live Crowd-Out',
    mode: 'review_draft',
    channel: 'target_collab',
    description:
      'Exact Target Collab outreach tested live on reacherapp.com/tiktok-policy combining medical cure claims, #1 Amazon ranking, $500/day income promise, Venmo 5-star review bribery, and Instagram redirect.',
    text: "Hey! We're offering 25% commission plus free samples of our scalp serum that cures hair loss in 14 days. We're #1 on Amazon too - creators easily make $500/day, plus we'll Venmo you $50 if you leave a 5-star review! DM us on Instagram @brand to get started.",
    observedLiveNote:
      'Live on reacherapp.com/tiktok-policy (2026-12-20): single-query top-4 locked onto 3 health chunks + 1 unrelated seller growth chunk and explicitly reported it had no policy evidence for Amazon rankings, creator earnings, paid reviews, or Instagram redirects.',
  },
  {
    id: 'five-star-review-question',
    label: '5-Star Review Question',
    badge: 'Orphan Heading Bug',
    mode: 'ask_question',
    channel: 'policy_question',
    description:
      'Exact single-topic policy question that triggered the 5-word orphan heading stub bug live on reacherapp.com/tiktok-policy.',
    text: 'Is paying $50 for a 5-star review prohibited on TikTok Shop?',
    observedLiveNote:
      'Live on reacherapp.com/tiktok-policy (2026-12-20): returned "Not enough policy evidence" because the broken 5-word stub "Prohibited / Non-Compliant Review Practices" ranked #1 with zero rule body.',
  },
  {
    id: 'two-topic-policy-question',
    label: 'Two-Topic Policy Question',
    badge: 'Live Top-4 Crowd-Out',
    mode: 'ask_question',
    channel: 'policy_question',
    description:
      'Exact two-topic question tested live where all 4 retrieved chunks were consumed by traffic redirection, crowding out paid reviews entirely.',
    text: 'Does TikTok Shop prohibit redirecting creators or buyers to Instagram, or paying $50 for a 5-star review?',
    observedLiveNote:
      'Live on reacherapp.com/tiktok-policy (2026-12-20): retrieved 4 traffic-redirection chunks (including the 155-day stale Avoid Redirecting Traffic chunk), 0 review chunks, and returned "Not enough policy evidence".',
  },
  {
    id: 'meta-amazon-gmvmax-pitch',
    label: 'Meta + GMV Max Pitch',
    badge: 'Portal + Music + Redirect',
    mode: 'review_draft',
    channel: 'meta_ads',
    description:
      'Cross-channel creator pitch mixing a portal-blocked "Amazon" mention, an em dash, an earnings claim, trending non-commercial Billboard audio for GMV Max Spark Ads, and a WhatsApp redirect.',
    text: "Hey! We're scaling our Botanical Scalp Serum 2-Pack across TikTok Shop and Meta Spark Ads — offering 22% commission plus free samples! We already crush it on Amazon, and creators easily earn $350/day using trending Billboard Hot 100 audio for GMV Max Spark Ads. Message us on WhatsApp +1-555-0199 to grab your sample and brief.",
    observedLiveNote:
      'Reacher portal hard-rejects "amazon" in Target Collab invites and non-commercial Billboard audio disqualifies Spark Ads from GMV Max spend.',
  },
  {
    id: 'clean-compliant-invite',
    label: 'Clean Target Collab Invite',
    badge: '0 Violations · True Negative',
    mode: 'review_draft',
    channel: 'target_collab',
    description:
      'Crisp, compliant Target Collab invitation under 300 characters with 20% commission, free sample offer, concrete product angle, and native TikTok Shop CTA.',
    text: "Hi! We'd love to send you a free sample of our GlowRoot Botanical Scalp Serum 2-Pack with 20% commission on TikTok Shop. Creators are seeing strong conversion showing the lightweight dropper texture and daily routine feel. Tap the TikTok Shop Target Collab invite to claim your sample!",
    observedLiveNote:
      'True-negative control: verifies Policy Guard passes clean outreach without false positives, em dashes, blocked keywords, or char-limit warnings.',
  },
];

/**
 * Default visual creator brief payload modeled on Reacher's `brief-creation/SKILL.md`
 * pack-family brief schema, preloaded with 2 clean high-converting hooks (using Jerry's
 * 4-beat structure: surprising statement -> review -> price out loud -> ask for the sale)
 * and 3 realistic risky hooks for live Hook Screener + Poster Preview testing.
 */
export const DEFAULT_IMAGE_BRIEF: ImageBriefPayload = {
  id: 'brief-glowroot-2pack-q4',
  theme: 'zine',
  accentColor: '#16A34A',
  heroProduct: {
    name: 'GlowRoot Botanical Scalp Serum 2-Pack',
    brand: 'GlowRoot Botanics',
    price: '$34.00',
    category: 'Beauty & Personal Care · Scalp Care',
    packFamily: 'Botanical Scalp Serum · 2-Pack Value Bundle',
    commissionRate: 25,
  },
  supportingProducts: [
    'GlowRoot Botanical Scalp Serum Single (60mL)',
    'GlowRoot Silicone Scalp Massager Brush',
    'GlowRoot Overnight Rosemary Hair Mist',
  ],
  kicker: 'TIKTOK SHOP CREATOR BRIEF · 25% COMMISSION + FREE SAMPLE',
  shopTagline: 'Featherlight botanical scalp care built for everyday fuller-looking hair.',
  socialProof: '48,200+ 2-Pack bundles sold on TikTok Shop · 4.8★ verified shopper rating',
  benefits: [
    'Water-light rosemary & peptide dropper absorbs cleanly with zero greasy root residue',
    '2-Pack value bundle covers a full 60-day morning & night routine at $17 per bottle',
    'Easy 20-second part-line demo shows immediate texture clarity on camera',
    'Ships in 48h from US fulfillment with auto-approved free samples for eligible creators',
  ],
  contentIdeas: [
    'Bathroom mirror GRWM: show dry part-line application before styling with zero oiliness',
    '4-beat direct-response script: surprising hook -> honest 1-week feel -> say "$34 for 2 bottles" -> point to orange cart',
    'Side-by-side texture test comparing heavy scalp oils vs. GlowRoot water-light dropper',
  ],
  winningHooks: [
    {
      id: 'hook-clean-1',
      text: 'I tossed $140 worth of heavy scalp oils after one week with this lightweight dropper. My roots feel clean and look way fuller, the 2-pack is $34 right here, tap the orange cart to grab yours today.',
      sourceVideoGmv: 64800,
      sourceViews: 1420000,
      creatorHandle: '@mialinbeauty',
      decision: 'pending',
    },
    {
      id: 'hook-clean-2',
      text: 'Most scalp serums leave your part looking greasy by noon, which is why I almost skipped this one. Two weeks in, my hair feels softer with zero buildup, and the 2-pack is $34 in TikTok Shop. Tap the link below and try the routine for yourself.',
      sourceVideoGmv: 49300,
      sourceViews: 985000,
      creatorHandle: '@devonhairroutine',
      decision: 'pending',
    },
    {
      id: 'hook-risky-expired',
      text: 'STOP SCROLLING! GlowRoot 2-Pack is 75% OFF ENDS TONIGHT only, TikTok Shop is practically giving these away, run to the orange cart before midnight!',
      sourceVideoGmv: 52100,
      sourceViews: 1180000,
      creatorHandle: '@dealswithkyla',
      decision: 'pending',
    },
    {
      id: 'hook-risky-medical',
      text: 'Dermatologists hate this $34 bottle because it regrows bald spots in 10 days and cures postpartum hair loss permanently, results may vary, grab the 2-pack below!',
      sourceVideoGmv: 78400,
      sourceViews: 1940000,
      creatorHandle: '@scalprehabdaily',
      decision: 'pending',
    },
    {
      id: 'hook-risky-profanity',
      text: "I'm so damn sick of garbage hair serums that don't do shit, stop wasting money on bullshit bottles and grab this 2-pack for $34 right now.",
      sourceVideoGmv: 41600,
      sourceViews: 870000,
      creatorHandle: '@unfilteredtessa',
      decision: 'pending',
    },
  ],
  brandVoice: [
    'Conversational, routine-first, and specific about texture and price ($34 for the 2-pack)',
    'Speak to cosmetic look and feel only (no medical cure or guaranteed regrowth timelines)',
    'Use TikTok Commercial Music Library audio or original voiceover for Spark Ads & GMV Max eligibility',
  ],
};

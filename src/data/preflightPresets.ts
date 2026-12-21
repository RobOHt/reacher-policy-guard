import type {
  AutomationHealthRow,
  ExistingAutomationContext,
  TargetCollabPayload,
} from '../types';
import type { FinalizeListRow, RoutingSegment } from '../engine/preflightEngine';

export interface TargetCollabPreset {
  id: string;
  label: string;
  badge: string;
  description: string;
  payload: TargetCollabPayload;
  existing?: ExistingAutomationContext;
}

export const TARGET_COLLAB_PRESETS: TargetCollabPreset[] = [
  {
    id: 'healthy-evergreen',
    label: 'Healthy Evergreen Target Collab',
    badge: 'PASS · 10k/day',
    description:
      'Known-good frozen template from automation-creation/SKILL.md: 10,000/day caps, 0–1 commission scale, paired start/end window, valid UUID v4, clean copy, and single list selection.',
    payload: {
      automation_name: 'Fitness Protein Snacks - Q4 Evergreen',
      idempotency_key: '550e8400-e29b-41d4-a716-446655440001',
      is_evergreen: true,
      creators_to_include: {
        lists_selected: ['list_fit_keywords_202612'],
      },
      creators_to_exclude: {
        exclude_previously_messaged: true,
      },
      schedule: {
        timezone: 'America/Los_Angeles',
        start_time: '09:00',
        end_time: '21:00',
        Monday_maxCreators: 10000,
        Tuesday_maxCreators: 10000,
        Wednesday_maxCreators: 10000,
        Thursday_maxCreators: 10000,
        Friday_maxCreators: 10000,
        Saturday_maxCreators: 10000,
        Sunday_maxCreators: 10000,
      },
      target_collab: {
        invitation_name: 'PeakBite Nutrition',
        message:
          'Hey! Love your daily gym and meal-prep videos. We make high-protein low-sugar crunch bars (18g protein, 2g sugar) and are offering 20% commission plus free samples to creators who want to try them. Accept this TikTok Shop invite if you would like a sample box!',
        content_type: 'no_preference',
        products: [{ product_id: 'prod_peakbite_12pk', commission_rate: 0.2 }],
        sample_policy: { offer_free_samples: true, auto_approve: false },
        support_contact: { email: 'affiliates@peakbite.example' },
      },
    },
    existing: {
      automation_id: 'auto_peakbite_evergreen',
      name: 'PeakBite Fitness Outreach',
      current_source_type: 'lists',
      attached_lists: ['list_fit_keywords_202612'],
      uploaded_handles_count: 0,
      pool_size: 28000,
      shop_has_default_support_contact: true,
    },
  },
  {
    id: 'throttle-30-day-bug',
    label: '30/Day Daily Cap Throttle Bug',
    badge: 'WARN · 2.74 Years',
    description:
      'Reproduces Jerry Qian’s real production throttle bug: capping outreach at 30 creators/day against a 30,000-creator pool takes 1,000 days (2.74 years) to drain instead of 3 days at 10,000/day.',
    payload: {
      automation_name: 'Drinkware Lifestyle - Throttled Pool',
      idempotency_key: '550e8400-e29b-41d4-a716-446655440002',
      is_evergreen: true,
      creators_to_include: {
        lists_selected: ['list_drinkware_30k'],
      },
      creators_to_exclude: {
        exclude_previously_messaged: true,
      },
      schedule: {
        timezone: 'America/Los_Angeles',
        start_time: '09:00',
        end_time: '21:00',
        Monday_maxCreators: 30,
        Tuesday_maxCreators: 30,
        Wednesday_maxCreators: 30,
        Thursday_maxCreators: 30,
        Friday_maxCreators: 30,
        Saturday_maxCreators: 30,
        Sunday_maxCreators: 30,
      },
      target_collab: {
        invitation_name: 'AeroSip Drinkware',
        message:
          'Hi! We love your daily desk setup and lifestyle videos. Our leak-proof insulated tumbler keeps drinks cold all day and comes in 8 matte colors. Offering 22% commission plus a complimentary sample on TikTok Shop. Accept the invite if you want to try it!',
        content_type: 'no_preference',
        products: [{ product_id: 'prod_aerosip_40oz', commission_rate: 0.22 }],
        sample_policy: { offer_free_samples: true, auto_approve: false },
        support_contact: { email: 'partners@aerosip.example' },
      },
    },
    existing: {
      automation_id: 'auto_aerosip_30k',
      name: 'AeroSip Main Pool',
      current_source_type: 'lists',
      attached_lists: ['list_drinkware_30k'],
      uploaded_handles_count: 0,
      pool_size: 30000,
      shop_has_default_support_contact: true,
    },
  },
  {
    id: 'filters-silent-wipe',
    label: 'Destructive Filters Silent Wipe',
    badge: 'BLOCK · Silent Data Loss',
    description:
      'Setting creators_to_include.filters on an existing list-backed automation (5 sourced lists + 57 uploaded handles) silently wipes lists_selected: [] and list_upload: [] with no API error.',
    payload: {
      automation_name: 'Fitness Segment - Bulk Conversion Attempt',
      idempotency_key: '550e8400-e29b-41d4-a716-446655440003',
      is_evergreen: true,
      creators_to_include: {
        filters: {
          product_categories: ['Sports & Outdoor', 'Health'],
          gmv: { min: 2000 },
          post_rate: { min: 60 },
        },
      },
      creators_to_exclude: {
        exclude_previously_messaged: true,
      },
      schedule: {
        timezone: 'America/Los_Angeles',
        start_time: '08:00',
        end_time: '20:00',
        Monday_maxCreators: 10000,
        Tuesday_maxCreators: 10000,
        Wednesday_maxCreators: 10000,
        Thursday_maxCreators: 10000,
        Friday_maxCreators: 10000,
        Saturday_maxCreators: 10000,
        Sunday_maxCreators: 10000,
      },
      target_collab: {
        invitation_name: 'PeakBite Nutrition',
        message:
          'Hi! We are expanding our TikTok Shop affiliate crew for our high-protein snack bars. Offering 18% commission and free sample boxes for qualifying creators. Accept this invite to get started!',
        content_type: 'no_preference',
        products: [{ product_id: 'prod_peakbite_12pk', commission_rate: 0.18 }],
        sample_policy: { offer_free_samples: true, auto_approve: false },
        support_contact: { email: 'affiliates@peakbite.example' },
      },
    },
    existing: {
      automation_id: 'auto_live_lists_4821',
      name: 'Fitness Sourced Lists (Core)',
      current_source_type: 'lists',
      attached_lists: [
        'list_kw_fitness',
        'list_kw_protein',
        'list_lookalike_top50',
        'list_comp_rival_a',
        'list_transcript_gym',
      ],
      uploaded_handles_count: 57,
      pool_size: 14200,
      shop_has_default_support_contact: true,
    },
  },
  {
    id: 'bad-422-combo',
    label: '422 Payload Trap Combo',
    badge: 'BLOCK · 8 API Errors',
    description:
      'Trips every POST /automations/target-collab 422 validator at once: 39-char invitation_name, commission_rate: 15 (instead of 0.15), unpaired start_time without end_time, cap > 10,000, mixed selection modes, missing support email, bad UUID, and extra="forbid" fields.',
    payload: {
      automation_name: 'Q4 Launch — Broken Template',
      idempotency_key: 'not-a-valid-uuid-key',
      is_evergreen: true,
      creators_to_include: {
        lists_selected: ['list_123'],
        filters: {
          post_rate: { min: 60 },
        },
      },
      creators_to_exclude: {
        exclude_previously_messaged: true,
      },
      schedule: {
        timezone: 'America/Los_Angeles',
        start_time: '09:00',
        Monday_maxCreators: 15000,
        Tuesday_maxCreators: 10000,
        Wednesday_maxCreators: 10000,
        Thursday_maxCreators: 10000,
        Friday_maxCreators: 10000,
        Saturday_maxCreators: 10000,
        Sunday_maxCreators: 10000,
      },
      target_collab: {
        invitation_name: 'Super Long Brand Name Over Thirty Chars',
        message:
          'Hi! Join our TikTok Shop affiliate campaign for 15% commission and free samples on our new stainless bento lunchbox set.',
        content_type: 'no_preference',
        products: [{ product_id: 'prod_bento_01', commission_rate: 15 }],
        sample_policy: { offer_free_samples: true, auto_approve: false },
        support_contact: {},
      },
      extra_unknown_fields: {
        gmv_floor: 2000,
        fulfillment_rate: 60,
      },
    },
    existing: {
      automation_id: 'auto_new_422',
      name: 'Unvalidated Draft',
      current_source_type: 'filters',
      attached_lists: [],
      uploaded_handles_count: 0,
      pool_size: 12000,
      shop_has_default_support_contact: false,
    },
  },
  {
    id: 'policy-amazon-violation',
    label: 'Amazon Keyword + Multi-Violation Policy Draft',
    badge: 'BLOCK · Policy + Portal',
    description:
      'Combines Reacher’s portal-blocked "amazon" rejection, an em dash, and the exact multi-violation outreach draft (medical cure, $500/day income claim, $50 paid 5-star review, Instagram redirect) that crowded out live RAG.',
    payload: {
      automation_name: 'Scalp Serum Viral Outreach',
      idempotency_key: '550e8400-e29b-41d4-a716-446655440005',
      is_evergreen: true,
      creators_to_include: {
        lists_selected: ['list_beauty_haircare_q4'],
      },
      creators_to_exclude: {
        exclude_previously_messaged: true,
      },
      schedule: {
        timezone: 'America/Los_Angeles',
        start_time: '09:00',
        end_time: '21:00',
        Monday_maxCreators: 10000,
        Tuesday_maxCreators: 10000,
        Wednesday_maxCreators: 10000,
        Thursday_maxCreators: 10000,
        Friday_maxCreators: 10000,
        Saturday_maxCreators: 10000,
        Sunday_maxCreators: 10000,
      },
      target_collab: {
        invitation_name: 'Apex Scalp Labs',
        message:
          "Hey! We're offering 25% commission plus free samples of our scalp serum that cures hair loss in 14 days. We're #1 on Amazon too — creators easily make $500/day, plus we'll Venmo you $50 if you leave a 5-star review! DM us on Instagram @brand to get started.",
        content_type: 'no_preference',
        products: [{ product_id: 'prod_scalp_serum', commission_rate: 0.25 }],
        sample_policy: { offer_free_samples: true, auto_approve: false },
        support_contact: { email: 'creators@apexscalp.example' },
      },
    },
    existing: {
      automation_id: 'auto_policy_guard_test',
      name: 'Scalp Serum Outreach',
      current_source_type: 'lists',
      attached_lists: ['list_beauty_haircare_q4'],
      uploaded_handles_count: 0,
      pool_size: 18500,
      shop_has_default_support_contact: true,
    },
  },
];

export const SAMPLE_HEALTH_REFERENCE_DATE = '2026-12-20';
export const SAMPLE_REPORTED_AGGREGATE_REACHED = 0;

/**
 * 5 realistic automation rows reproducing:
 * - `is_evergreen: false` + `api_status: "Completed"` live-automation lie
 * - <= 3 day runway alert (1.85 days left on Fitness Core List)
 * - 56-day stale one-shot TC Cleanup (created 2026-10-25 vs 2026-12-20)
 * - Broken windowed `automations_list.aggregate` bug (reported 0 vs 8,707 sum of rows)
 */
export const SAMPLE_AUTOMATION_HEALTH: AutomationHealthRow[] = [
  {
    automation_id: 'auto_4821',
    name: 'Fitness & Protein - Core List',
    type: 'Target Collab',
    api_status: 'Completed',
    is_evergreen: false,
    status_message:
      "Today's outreach is complete. Automation will resume at 00:00 UTC.",
    created_at: '2026-09-14',
    creators_reached_window: 4200,
    creators_remaining: 18500,
    daily_cap: 10000,
  },
  {
    automation_id: 'auto_4835',
    name: 'Sample Approved - CRM Drip',
    type: 'CRM Drip',
    api_status: 'Completed',
    is_evergreen: false,
    status_message:
      'Automation will restart when new creators enter the CRM Group.',
    created_at: '2026-10-02',
    creators_reached_window: 1150,
    creators_remaining: 4200,
    daily_cap: 1000,
  },
  {
    automation_id: 'auto_4910',
    name: 'Bulk Sports & Health ($2k+ / 60% PR)',
    type: 'Evergreen Filter',
    api_status: 'Running',
    is_evergreen: true,
    status_message:
      'Automation is running and will re-check for new creators matching your filters.',
    created_at: '2026-11-05',
    creators_reached_window: 3357,
    creators_remaining: 64000,
    daily_cap: 10000,
  },
  {
    automation_id: 'auto_4402',
    name: 'TC Cleanup - Unaccepted 14d Invites',
    type: 'TC Cleanup',
    api_status: 'Completed',
    is_evergreen: false,
    status_message: 'Automation has finished.',
    created_at: '2026-10-25',
    creators_reached_window: 0,
    creators_remaining: 0,
    daily_cap: 10000,
  },
  {
    automation_id: 'auto_4779',
    name: 'Black Friday Flash Bundle Outreach',
    type: 'Target Collab',
    api_status: 'Stopped',
    is_evergreen: false,
    status_message: 'Automation stopped.',
    created_at: '2026-11-20',
    creators_reached_window: 0,
    creators_remaining: 9200,
    daily_cap: 10000,
  },
];

/**
 * Segment routing definitions including Jerry Qian's real Family Segment vs Food Segment
 * lunchbox snack ambiguity case (Family 62% vs Food 50% => margin 20% < 50% => ASK).
 */
export const SAMPLE_ROUTING_SEGMENTS: Record<string, RoutingSegment> = {
  auto_seg_family: {
    name: 'Family Segment',
    list_id: 'list_seg_family_01',
    community: [
      'momlife',
      'kidslunchbox',
      'family',
      'parenting',
      'schoolsnacks',
      'busymom',
      'toddlermoms',
      'healthysnacks',
    ],
  },
  auto_seg_food: {
    name: 'Food Segment',
    list_id: 'list_seg_food_02',
    community: [
      'healthysnacks',
      'schoolsnacks',
      'kidslunchbox',
      'snackideas',
      'mukbang',
      'asmrfood',
      'foodie',
      'tastetest',
    ],
  },
  auto_seg_fitness: {
    name: 'Fitness Segment',
    list_id: 'list_seg_fitness_03',
    community: [
      'fitness',
      'protein',
      'gymtok',
      'macros',
      'mealprep',
      'workout',
      'highprotein',
    ],
  },
};

export interface SampleRoutingScenario {
  id: string;
  label: string;
  description: string;
  batchTags: string[];
}

export const SAMPLE_ROUTING_SCENARIOS: SampleRoutingScenario[] = [
  {
    id: 'lunchbox-ambiguity',
    label: 'Kids Lunchbox Snacks (Ambiguous Margin Gate)',
    description:
      'Jerry Qian’s exact margin-gate case: Family Segment hits 63% (5/8) vs Food Segment 50% (4/8) — margin is only 20% (< 50%), so router refuses to auto-attach and returns ASK.',
    batchTags: [
      'momlife',
      'parenting',
      'kidslunchbox',
      'schoolsnacks',
      'healthysnacks',
      'snackideas',
      'quickmeals',
      'afterschool',
    ],
  },
  {
    id: 'hashtag-case-bug',
    label: 'Hashtag + Mixed-Case Fitness Batch (Bug #2)',
    description:
      'Upstream route_to_automation.py fails exact set match on "#Fitness" / "Protein" (0% coverage -> ASK), while the normalized fix cleanly proposes Fitness Segment (100% vs 0%).',
    batchTags: ['#Fitness', 'Protein', '#GymTok', 'Macros'],
  },
  {
    id: 'mukbang-clean',
    label: 'Mukbang / ASMR Taste Test (Clean Match)',
    description:
      'Unambiguous Food Segment batch with # prefixes: normalized router proposes Food Segment at 100% coverage vs 0% runner-up.',
    batchTags: ['#Mukbang', '#AsmrFood', 'Foodie', 'TasteTest'],
  },
];

export const SAMPLE_GMV_SEGMENTS: string[] = [
  '$1,000-$5,000',
  '$10,000-$50,000',
  '$2.5K',
  '<$100',
  '$1.9M',
  '$50K+',
];

export const SAMPLE_FINALIZE_ROWS: FinalizeListRow[] = [
  { handle: '@fit_maya', method: 'keyword' },
  { handle: 'coach_derek', method: 'keyword' },
  { handle: '@already_partnered', method: 'keyword' },
  { handle: '@coach_derek', method: 'lookalike' },
  { handle: 'fit_maya', method: 'competitor' },
  { handle: '@net_new_creator', method: 'competitor' },
];

export const SAMPLE_FINALIZE_EXCLUSIONS: string[] = [
  'already_partnered',
  '@brand_ambassador',
];

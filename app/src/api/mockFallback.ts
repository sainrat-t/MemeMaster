/**
 * Centralized fallback data for endpoints while backend alignment is in progress.
 * Every call in api.ts hits the real FastAPI backend FIRST; this module is ONLY
 * invoked when a route returns 404/501 (not yet deployed on the backend).
 */

import type {
  ActiveEventData,
  BoxSetDetail,
  BoxSetSummary,
  CosmeticItem,
  HallOfFameEntry,
  HubOfferItem,
  HubPresenceUser,
  NotificationItem,
  PublicGameConfig,
  QuestsData,
  ShortMeta,
  SubmissionItem,
} from './types';

export const SIMULATED_TRACKER = new Set<string>();

export function markSimulated(feature: string) {
  SIMULATED_TRACKER.add(feature);
}

export const FALLBACK_CONFIG: PublicGameConfig = {
  themes: [
    { code: 'humor', display_name: 'Humor & Comedy', color_hex: '#C98F00', description: 'You will laugh' },
    { code: 'gaming', display_name: 'Gaming & Esports', color_hex: '#7A4FE0', description: 'Video games' },
    { code: 'sports', display_name: 'Sports & Fitness', color_hex: '#D63C3C', description: 'Physical performance' },
    { code: 'science', display_name: 'Science & Tech', color_hex: '#1C8FA8', description: 'Learn something' },
    { code: 'animals', display_name: 'Animals & Nature', color_hex: '#2FA85A', description: 'Animals' },
    { code: 'music', display_name: 'Music & Performance', color_hex: '#C93D8C', description: 'Music or dance' },
    { code: 'irl', display_name: 'DIY', color_hex: '#D06A12', description: 'Crafts, woodworking, engineering builds, parkour, real-life manual skills' },
    { code: 'culture', display_name: 'Culture, Stories & Facts', color_hex: '#4F5BD5', description: 'Discover a story' },
    { code: 'cooking', display_name: 'Cooking & Food', color_hex: '#3CC7A5', description: 'Recipes, street food, chef skills, baking, food hacks' },
  ],
  tags: [
    '#fail', '#pov', '#trend', '#challenge', '#tutorial',
    '#storytime', '#plot_twist', '#satisfying', '#wholesome', '#nostalgia', '#dark_humor',
  ],
  rarities: ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'iconic'],
  booster_probabilities: {
    cards_per_booster: 5,
    god_pack_chance: 0.0015,
    standard_table: {
      common: 0.52,
      uncommon: 0.28,
      rare: 0.12,
      epic: 0.055,
      legendary: 0.018,
      mythic: 0.0055,
      iconic: 0.0015,
    },
  },
  holo_probabilities: {},
  pity_thresholds: { epic: 30, legendary: 80, mythic: 200, iconic: 500 },
  economy: {
    booster_recharge_hours: 4,
    booster_max_charges: 3,
    global_booster_cost_shards: 250,
    theme_booster_cost_shards: 320,
    fragments_per_booster: 5,
    quest_reroll_cost_shards: 20,
    daily_set_bonus_shards: 50,
    showcase_slot_cost_shards: 500,
    showcase_base_slots: 6,
    showcase_max_slots: 8,
    trade_feature_cost_shards: 50,
    trade_daily_bonus_shards: 50,
    trade_daily_bonus_fragments: 1,
    login_streak_daily_shards: 50,
    login_streak_day7_bonus_shards: 200,
    first_watch_shards: 5,
    first_watch_daily_cap_shards: 20,
  },
  social_limits: { daily_trades_limit: 5, daily_submissions_limit: 3, vote_threshold: 50 },
  feature_flags: { first_watch_reward_enabled: true },
};

export const FALLBACK_HALL_OF_FAME: HallOfFameEntry[] = [
  {
    id: 'hof-1',
    username: 'TapeMaster92',
    pull_type: 'iconic',
    card_title: 'MJ WE GOTTA GO',
    video_id: 'RhDK9qe1TWs',
    rarity: 'iconic',
    holo_variant: 'holo_glitch',
    serial_number: null,
    edition_name: null,
    pulled_at: new Date(Date.now() - 1800 * 1000).toISOString(),
  },
  {
    id: 'hof-2',
    username: 'CamcorderKid',
    pull_type: 'serial_1',
    card_title: 'Domino Cathedral Drop',
    video_id: 'dQw4w9WgXcQ',
    rarity: 'legendary',
    holo_variant: 'holo_gold',
    serial_number: 1,
    edition_name: 'Founders Tape Vol. 1',
    pulled_at: new Date(Date.now() - 5400 * 1000).toISOString(),
  },
  {
    id: 'hof-3',
    username: 'VHSQueen',
    pull_type: 'god_pack',
    card_title: 'God Pack (4L + 1I)',
    video_id: 'RhDK9qe1TWs',
    rarity: 'iconic',
    holo_variant: 'holo_prismatic',
    serial_number: null,
    edition_name: null,
    pulled_at: new Date(Date.now() - 14400 * 1000).toISOString(),
  },
];

export const FALLBACK_EVENT: ActiveEventData = {
  slug: 'founders-tape-vol1',
  name: 'Founders Tape Vol. 1',
  sponsor_name: 'MemeMasters Originals',
  max_supply: 500,
  minted_count: 312,
  starts_at: new Date(Date.now() - 2 * 86400 * 1000).toISOString(),
  ends_at: new Date(Date.now() + 5 * 86400 * 1000).toISOString(),
  rules: [
    '500 numbered cassettes minted sequentially (#1/500 to #500/500).',
    '1 numbered copy max per OAuth account per series.',
    'Featured Short has 3x pull rate during the event window.',
    'Serial #1/500 is announced globally in the Hall of Fame.',
  ],
  top_serials: [
    { serial_number: 1, username: 'CamcorderKid', card_title: 'MJ WE GOTTA GO', pulled_at: new Date(Date.now() - 86400 * 1000).toISOString() },
    { serial_number: 2, username: 'TapeMaster92', card_title: 'MJ WE GOTTA GO', pulled_at: new Date(Date.now() - 82000 * 1000).toISOString() },
    { serial_number: 3, username: 'RetroFlip', card_title: 'MJ WE GOTTA GO', pulled_at: new Date(Date.now() - 75000 * 1000).toISOString() },
  ],
};

export const FALLBACK_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'n-1',
    kind: 'recharge',
    title: 'Free 5-Pack Ready',
    body: 'Your caddy has recharged a free booster. Come eject it!',
    link_path: '/',
    is_read: false,
    created_at: new Date(Date.now() - 900 * 1000).toISOString(),
  },
  {
    id: 'n-2',
    kind: 'event',
    title: 'Founders Tape Vol. 1 Live',
    body: '312 / 500 numbered copies minted. Grab yours before it closes.',
    link_path: '/event/founders-tape-vol1',
    is_read: false,
    created_at: new Date(Date.now() - 7200 * 1000).toISOString(),
  },
];

export const FALLBACK_PUBLIC_SUBMISSIONS: SubmissionItem[] = [
  {
    id: 'sub-demo-1',
    video_id: 'RhDK9qe1TWs',
    submitted_url: 'https://www.youtube.com/shorts/RhDK9qe1TWs',
    status: 'queued',
    rejection_reason: null,
    reward_granted: false,
    created_at: new Date(Date.now() - 86400 * 1000).toISOString(),
    processed_at: null,
    submitted_by_username: 'RetroFlip',
    vote_count: 42,
    vote_threshold: 50,
    user_has_voted: false,
    days_remaining: 5,
    title_preview: 'MJ WE GOTTA GO — Street Skit',
  },
];

export const FALLBACK_HUB_PRESENCE: HubPresenceUser[] = [
  {
    user_id: 'u-1',
    username: 'TapeMaster92',
    room: 'humor',
    avatar_cosmetic: 'avatar_camcorder_pro',
    showcase_card: { video_id: 'RhDK9qe1TWs', title: 'MJ WE GOTTA GO', rarity: 'iconic', holo_variant: 'holo_glitch' },
    last_emote: '🔥',
    online_minutes_ago: 1,
  },
  {
    user_id: 'u-2',
    username: 'VHSQueen',
    room: 'gaming',
    avatar_cosmetic: 'avatar_neon_visor',
    showcase_card: { video_id: 'RhDK9qe1TWs', title: '1-HP Speedrun Boss', rarity: 'legendary', holo_variant: 'holo_gold' },
    last_emote: '📼',
    online_minutes_ago: 3,
  },
  {
    user_id: 'u-3',
    username: 'CamcorderKid',
    room: 'humor',
    avatar_cosmetic: 'avatar_classic',
    showcase_card: { video_id: 'RhDK9qe1TWs', title: 'Cat Meets Mirror', rarity: 'epic', holo_variant: 'holo_foil' },
    last_emote: '👋',
    online_minutes_ago: 4,
  },
];

export const FALLBACK_HUB_OFFERS: HubOfferItem[] = [
  {
    share_code: 'DEMO1234',
    username: 'TapeMaster92',
    card_title: 'Cat Meets Mirror',
    video_id: 'RhDK9qe1TWs',
    rarity: 'epic',
    holo_variant: 'holo_foil',
    is_featured: true,
    theme: 'humor',
  },
];

export const FALLBACK_COSMETICS: CosmeticItem[] = [
  { code: 'avatar_neon_visor', name: 'Neon Visor Avatar', category: 'avatar', price_shards: 500, description: '90s arcade visor for your Videoclub avatar.', preview_color: '#00F5D4' },
  { code: 'avatar_camcorder_pro', name: 'Pro Camcorder Rig', category: 'avatar', price_shards: 1200, description: 'Shoulder-mount VHS rig for Videoclub.', preview_color: '#FFD43B' },
  { code: 'case_crt_scanline', name: 'CRT Scanline Case', category: 'case', price_shards: 800, description: 'Retro phosphor frame overlay for showcase.', preview_color: '#A8F07A' },
  { code: 'case_gold_vault', name: 'Vault 24K Frame', category: 'case', price_shards: 2500, description: 'Prestigious collector trim for your profile.', preview_color: '#E7C256' },
];

export const FALLBACK_QUESTS: QuestsData = {
  quests: [
    {
      quest_code: 'daily_open_2_boosters',
      title: 'Pack Ripper',
      description: 'Open 2 boosters today',
      frequency: 'daily',
      period_key: new Date().toISOString().slice(0, 10),
      progress: 0,
      target: 2,
      reward_shards: 50,
      reward_boosters: 0,
      completed: false,
      claimed_at: null,
    },
    {
      quest_code: 'daily_pull_gaming',
      title: 'Gamer Pull',
      description: 'Pull 1 Gaming card today',
      frequency: 'daily',
      period_key: new Date().toISOString().slice(0, 10),
      progress: 0,
      target: 1,
      reward_shards: 50,
      reward_boosters: 0,
      completed: false,
      claimed_at: null,
    },
    {
      quest_code: 'daily_recycle_2_cards',
      title: 'Shard Alchemist',
      description: 'Recycle 2 cards today',
      frequency: 'daily',
      period_key: new Date().toISOString().slice(0, 10),
      progress: 0,
      target: 2,
      reward_shards: 50,
      reward_boosters: 0,
      completed: false,
      claimed_at: null,
    },
  ],
  daily_bonus: {
    claimed: 0,
    target: 3,
    reward_shards: 50,
    granted: false,
  },
};

// Offline fallback for Box Set #01 (design/box-sets/box-set-01-kitchen-experiments.json)
const OFFLINE_PIN_KEY = 'mm_offline_box_pin';

function readOfflinePin(): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(OFFLINE_PIN_KEY) : null;
  } catch {
    return null;
  }
}

export function setOfflineBoxPin(slug: string | null): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (slug) localStorage.setItem(OFFLINE_PIN_KEY, slug);
    else localStorage.removeItem(OFFLINE_PIN_KEY);
  } catch {
    // ignore storage errors
  }
}

function makeMockBoxShort(videoId: string, channel: string, title: string, rarity: string): ShortMeta {
  return {
    video_id: videoId,
    channel_id: null,
    channel_title: channel,
    clean_title: title,
    theme: 'cooking',
    tag: null,
    status: 'active',
    current_rarity: rarity,
    view_count: 1_000_000,
    like_count: 80_000,
    comment_count: 1_200,
    engagement_rate: 0.08,
    duration_sec: 42,
    published_at: '2026-06-01T00:00:00Z',
    copies_left: 0,
    trade_only: false,
    embed_url: `https://www.youtube.com/embed/${videoId}?autoplay=1&playsinline=1&controls=0&rel=0`,
    thumbnail_url: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
}

const KITCHEN_EXPERIMENTS_RAW_TRACKS: Array<{
  position: string;
  rarity: string;
  video_id: string;
  channel: string;
  title: string;
  is_bonus?: boolean;
  is_keystone?: boolean;
}> = [
  { position: 'A1', rarity: 'common', video_id: 'F6Fr5KyVBBk', channel: 'Binging with Babish', title: "Regular Show's eggscellent challenge in real life!" },
  { position: 'A2', rarity: 'common', video_id: 'EP_naXVoh8E', channel: 'Guga Foods', title: 'Coca Cola will Destroy EVERYTHING' },
  { position: 'A3', rarity: 'common', video_id: 'Vmv-ctR9BoQ', channel: 'Tasty', title: 'Microwave Your Eggs in Under 2 Minutes' },
  { position: 'A4', rarity: 'common', video_id: 'rHi9fq-S2TU', channel: 'Ethan Chlebowski', title: 'Why I Stopped Using Ribeye for Cheesesteaks' },
  { position: 'A5', rarity: 'uncommon', video_id: 'gKRrnhLpz10', channel: 'FutureCanoe', title: 'Following comment section Eggvice' },
  { position: 'A6', rarity: 'uncommon', video_id: 'G-wL2Qq8ST4', channel: 'mrnigelng', title: 'peanut butter in instant noodles' },
  { position: 'B1', rarity: 'uncommon', video_id: 'qQWhA9wBasE', channel: 'Andy Cooks', title: 'Every way to cook salmon' },
  { position: 'B2', rarity: 'uncommon', video_id: 'uqFRy9njGWM', channel: 'NOT ANOTHER COOKING SHOW', title: 'The Most Famous Fish Recipe in the World' },
  { position: 'B3', rarity: 'rare', video_id: 'mCqNU6NLOjk', channel: 'Ethan Chlebowski', title: 'Is it actually cheaper to cook at home compared to ordering?' },
  { position: 'B4', rarity: 'rare', video_id: 'Lf-bM7YT1HQ', channel: 'FutureCanoe', title: 'Rice Cooker Banana Bread' },
  { position: 'B5', rarity: 'epic', video_id: 'cKrFL4N8s9k', channel: 'Nick DiGiovanni', title: '1 Second vs 1 Hour Egg' },
  { position: 'B6', rarity: 'legendary', video_id: 'lYhtV4zNyUg', channel: 'Joshua Weissman', title: 'Testing Food Hacks', is_keystone: true },
  { position: 'BONUS', rarity: 'mythic', video_id: 'wfTISOEGVqQ', channel: 'Nick DiGiovanni', title: '1 Second vs 1 Hour Chicken', is_bonus: true },
];

export function getFallbackBoxSets(): BoxSetSummary[] {
  const pinnedSlug = readOfflinePin();
  return [
    {
      id: 'box-01-kitchen-experiments',
      slug: 'kitchen-experiments',
      name: 'KITCHEN EXPERIMENTS',
      subtitle: 'Cooking · tests, versus, hacks',
      promise: '12 Shorts that test a food idea to find out if it works.',
      published_at: '2026-11-30T00:00:00Z',
      owned: 0,
      counted: 12,
      completed_at: null,
      pinned: pinnedSlug === 'kitchen-experiments',
      milestones_paid: [],
      half_threshold: 6,
      half_reward_shards: 50,
      complete_reward_shards: 300,
    },
  ];
}

export function getFallbackBoxSetDetail(slug: string): BoxSetDetail | null {
  const summary = getFallbackBoxSets().find((b) => b.slug === slug);
  if (!summary) return null;
  return {
    ...summary,
    tracks: KITCHEN_EXPERIMENTS_RAW_TRACKS.map((t) => ({
      position: t.position,
      is_bonus: Boolean(t.is_bonus),
      is_keystone: Boolean(t.is_keystone),
      rarity_at_publish: t.rarity,
      current_rarity: t.rarity,
      owned: false,
      card_id: null,
      holo_variant: null,
      serial_number: null,
      is_new: false,
      erased: false,
      suspended: false,
      short: makeMockBoxShort(t.video_id, t.channel, t.title, t.rarity),
    })),
  };
}

export function getFallbackBoxShort(videoId: string): ShortMeta | null {
  const found = KITCHEN_EXPERIMENTS_RAW_TRACKS.find((t) => t.video_id === videoId);
  if (!found) return null;
  const pinned = readOfflinePin() === 'kitchen-experiments';
  return {
    ...makeMockBoxShort(found.video_id, found.channel, found.title, found.rarity),
    box_tracks: [
      {
        slug: 'kitchen-experiments',
        name: 'KITCHEN EXPERIMENTS',
        position: found.position,
        pinned,
        owned: false,
      },
    ],
  };
}

export type RarityCode =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythic'
  | 'iconic';

export type HoloVariantCode =
  | 'none'
  | 'holo_foil'
  | 'holo_prismatic'
  | 'holo_gold'
  | 'holo_glitch';

export type ArchetypeCode =
  | 'humor'
  | 'gaming'
  | 'sports'
  | 'science'
  | 'animals'
  | 'music'
  | 'irl'
  | 'culture'
  | 'cooking';

export interface UserPreferences {
  fast_mode: boolean;
  reduced_motion: boolean;
  sound_enabled: boolean;
  notifications_enabled: boolean;
  timezone?: string | null;
  /** Les lieux où Boby a déjà tout raconté. */
  boby_met?: string[];
}

export interface UserProfile {
  id: string;
  username: string | null;
  is_guest: boolean;
  shards_balance: number;
  booster_charges: number;
  bonus_boosters: number;
  tutorial_completed: boolean;
  referral_code: string;
  role: string;
  login_streak?: number;
  pity?: {
    epic: number;
    legendary: number;
    mythic: number;
    iconic: number;
  };
  equipped_avatar_cosmetic?: string | null;
  equipped_case_cosmetic?: string | null;
  /** Réservation règle 9 B3 (aucune colonne DB ajoutée en v0). */
  avatar?: AvatarConfig;
  timezone?: string | null;
  last_tape_report_seen_at?: string | null;
  preferences?: UserPreferences;
  created_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: UserProfile;
}

export interface ShortBoxTrack {
  slug: string;
  name: string;
  position: string;
  pinned: boolean;
  owned: boolean;
}

export interface BoxTrackPull {
  slug: string;
  name: string;
  position: string;
  owned: number;
  counted: number;
}

export interface UserCardBoxTrack {
  slug: string;
  name: string;
  position: string;
  owned: number;
  counted: number;
  completed: boolean;
  pinned: boolean;
}

export interface BoxReward {
  slug: string;
  name: string;
  milestone: 'half' | 'complete';
  shards: number;
  owned: number;
  counted: number;
}

export interface BoxSetSummary {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  promise?: string | null;
  published_at?: string | null;
  owned: number;
  counted: number;
  completed_at: string | null;
  pinned: boolean;
  milestones_paid: Array<'half' | 'complete'>;
  half_threshold: number;
  half_reward_shards: number;
  complete_reward_shards: number;
}

export interface BoxSetTrack {
  position: string;
  is_bonus: boolean;
  is_keystone: boolean;
  rarity_at_publish: string;
  current_rarity: string;
  owned: boolean;
  card_id: string | null;
  holo_variant?: string | null;
  serial_number?: number | null;
  is_new?: boolean;
  erased: boolean;
  suspended: boolean;
  short: ShortMeta;
}

export interface BoxSetDetail extends BoxSetSummary {
  tracks: BoxSetTrack[];
}

export interface ShortMeta {
  video_id: string;
  mm_dv_number?: string;
  channel_id: string | null;
  channel_title: string;
  clean_title: string;
  theme: string;
  tag?: string | null;
  status: string;
  current_rarity: string;
  view_count: number;
  like_count: number;
  comment_count: number;
  engagement_rate: number;
  duration_sec: number;
  published_at: string | null;
  erased_at?: string | null;
  suspended_at?: string | null;
  suspension_reason?: string | null;
  needs_curation_review?: boolean;
  copies_left?: number;
  trade_only?: boolean;
  embed_url: string;
  thumbnail_url: string;
  proposed_by_username?: string | null;
  box_tracks?: ShortBoxTrack[];
  // Fantasy Box-Office cinema fields (populated progressively as Lot 1/2 film pipeline ships)
  tmdb_id?: number | null;
  youtube_trailer_id?: string | null;
  poster_path?: string | null; // FR poster first (include_image_language=fr,null)
  tagline?: string | null; // TMDB fr-FR tagline; null if empty
  origin_country?: string[] | string | null;
  original_language?: string | null;
  certification_fr?: string | null;
  genres?: Array<string | number> | null;
  cast?: string[] | null;
  director?: string | null;
  directors?: string[] | null; // All TMDB credits.crew entries with job === 'Director'
  trailer_youtube_key?: string | null; // TMDB videos YouTube Trailer key, FR first
  runtime_minutes?: number | null;
  release_year?: number | null;
  release_copies?: number | null;
  first_day_seances?: number | null;
  week_number?: number | null;
  last_week_entrees?: number | null;
  last_week_screenings?: number | null;
  last_week_salles?: number | null;
  last_week_rank?: number | null;
  film_status?: 'IN_THEATERS' | 'UPCOMING' | 'POSTPONED' | 'ARCHIVED' | string | null;
  release_date?: string | null;
  new_release_date?: string | null;
  last_showing_date?: string | null;
  career_best_rank?: number | null;
  career_total_entrees?: number | null;
  career_total_screenings?: number | null;
  career_weeks?: number | null;
}

export interface CaseSticker {
  id: string;
  zone: string;
  x: number;
  y: number;
  rot: number;
  scale: number;
  name?: string | null;
  param_value?: string | null;
  actor_name?: string | null;
  director_name?: string | null;
  family?: string | null;
  rarity?: string | null;
  rule_text?: string | null;
  current_data_line?: string | null;
  is_decorative?: boolean;
}

export interface CaseImpact {
  finish_code: string;
  tier: number;
  display_name: string;
  visual_code: string;
  multi_add: number;
  multi_times: number;
  recycle_multiplier: number;
  rule_text: string | null;
}

export interface StickerImpact {
  code: string;
  name: string;
  family: string | null;
  rarity: string | null;
  rule_text: string;
  current_data_line: string | null;
  actor_name?: string | null;
  director_name?: string | null;
  is_decorative?: boolean;
}

export interface StickerDropItem {
  code: string;
  name: string;
  pool_type: 'permanent' | 'seasonal' | 'conditional' | string;
  collection: 'permanent' | 'founder' | 'seasonal' | 'conditional' | string;
  rarity: RarityCode | null;
  drop_rate: number;
  condition_code: string | null;
  starts_at: string | null;
  ends_at: string | null;
  recycle_bonus: number;
  is_active: boolean;
  is_live: boolean;
}

export interface UserCard {
  id: string;
  video_id: string;
  rarity_at_pull: string;
  current_rarity: string;
  is_early_pull: boolean;
  is_lost_media: boolean;
  holo_variant: string;
  stickers?: CaseSticker[];
  edition_id: string | null;
  edition_name: string | null;
  serial_number: number | null;
  edition_max_supply: number | null;
  locked_by_trade_id: string | null;
  is_recycled: boolean;
  pulled_at: string;
  watched_at?: string | null;
  owner_rank?: number | null;
  is_first_pull?: boolean;
  traded_from_username?: string | null;
  copies_left?: number;
  erased_at?: string | null;
  recycle_value_shards: number;
  owned_copies?: number | null;
  film_id?: string | null;
  case_finish_code?: string | null;
  case_tier?: number;
  case_impact?: CaseImpact | null;
  sticker_impacts?: StickerImpact[];
  decorative_stickers?: Array<{ code?: string; label?: string; [k: string]: unknown }>;
  pulled_before_release?: boolean;
  acquisition_source?: string | null;
  locked_in_top5_week?: string | null;
  is_locked_for_trade_or_recycle?: boolean;
  /** Exposée dans l'Album : ni échange, ni recyclage (M§22.8). */
  in_album?: boolean;
  weekly_metric?: 'entrees' | 'seances' | string;
  walkout_triggered?: boolean;
  walkout_reason?: string | null;
  short: ShortMeta;
  box_track?: BoxTrackPull | null;
  box_tracks?: UserCardBoxTrack[];
}

export interface BoosterStatus {
  booster_charges: number;
  max_charges: number;
  bonus_boosters: number;
  shards_balance: number;
  recharge_interval_hours: number;
  next_recharge_in_seconds: number;
  global_booster_cost_shards: number;
  theme_booster_cost_shards: number;
  tutorial_completed: boolean;
  pity?: {
    epic: number;
    legendary: number;
    mythic: number;
    iconic: number;
    thresholds: {
      epic: number;
      legendary: number;
      mythic: number;
      iconic: number;
    };
  };
  login_streak?: {
    current_streak: number;
    claimed_today: boolean;
    next_reward_shards: number;
  };
  probabilities: Record<string, unknown>;
}

export interface BoosterOpening {
  opening_id: string;
  booster_type: string;
  source: string;
  is_god_pack: boolean;
  opened_at: string;
  cards: UserCard[];
  remaining_booster_charges: number;
  remaining_bonus_boosters: number;
  remaining_shards_balance: number;
  is_first_iconic?: boolean;
  tutorial_pack_number?: number | null;
  box_rewards?: BoxReward[];
}

export interface ThemeStat {
  theme: string;
  display_name: string;
  owned_unique: number;
  total_active: number;
  completion_pct: number;
}

export interface CollectionStats {
  total_cards: number;
  unique_shorts: number;
  total_catalog_active: number;
  collection_score: number;
  by_rarity: Record<string, number>;
  by_theme: ThemeStat[];
  holo_count: number;
  early_pull_count: number;
  lost_media_count: number;
}

export interface QuestItem {
  quest_code: string;
  title: string;
  description: string;
  frequency: string;
  period_key: string;
  progress: number;
  target: number;
  reward_shards: number;
  reward_boosters: number;
  completed: boolean;
  claimed_at: string | null;
}

export interface DailyQuestBonus {
  claimed: number;
  target: number;
  reward_shards: number;
  granted: boolean;
}

export interface QuestsData {
  quests: QuestItem[];
  daily_bonus: DailyQuestBonus;
}

export interface AchievementItem {
  code: string;
  title: string;
  description: string;
  reward_shards: number;
  reward_boosters: number;
  unlocked: boolean;
  unlocked_at: string | null;
}

export interface TradeItem {
  id: string;
  share_code: string;
  initiator_user_id: string;
  initiator_username?: string | null;
  initiator_card_id: string;
  initiator_card?: UserCard | null;
  desired_video_id: string | null;
  recipient_user_id: string | null;
  recipient_username?: string | null;
  recipient_card_id: string | null;
  recipient_card?: UserCard | null;
  required_rarity: string;
  status: string;
  is_featured?: boolean;
  expires_at: string;
  created_at: string;
  completed_at: string | null;
  /** Vide tant que le joueur n'est pas passé chez Erickson prendre sa cassette. */
  initiator_collected_at?: string | null;
  recipient_collected_at?: string | null;
  bonus_shards?: number;
  audience?: TradeAudience | 'blind';
  club_id?: string | null;
  target_user_id?: string | null;
  target_username?: string | null;
  initiator_avatar?: AvatarConfig | null;
  recipient_avatar?: AvatarConfig | null;
  target_avatar?: AvatarConfig | null;
}

/** Une seule offre à la fois de chaque sorte. */
export type TradeAudience = 'public' | 'club';

export interface TradeStatus {
  daily_trades_used: number;
  daily_trades_limit: number;
  daily_bonus_available: boolean;
  daily_bonus_shards: number;
  feature_cost_shards: number;
  public_offer_code?: string | null;
  club_offer_code?: string | null;
  /** Échanges conclus en l'absence du joueur : ses cassettes l'attendent chez Erickson. */
  pickup_codes?: string[];
  /** L'offre à l'aveugle occupe la place de l'offre pour tout le monde. */
  blind_offer?: { card_id: string; rarity: string; expires_at: string } | null;
}

export interface SubmissionItem {
  id: string;
  video_id: string;
  submitted_url: string;
  status: string;
  rejection_reason: string | null;
  reward_granted: boolean;
  created_at: string;
  processed_at: string | null;
  submitted_by_username?: string | null;
  vote_count?: number;
  vote_threshold?: number;
  user_has_voted?: boolean;
  days_remaining?: number;
  title_preview?: string | null;
}

/** M§22.8 : la page FloydBook d'un joueur. Une donnée sans matière est absente. */
export type FamilleTrophee = 'habitue' | 'enchaineur' | 'coupe' | 'denicheur' | 'collectionneur' | 'troqueur' | 'pecheur' | 'postier';
export type MetalTrophee = 'bronze' | 'argent' | 'or';

export interface FloydbookTrophee {
  family: FamilleTrophee;
  tier: MetalTrophee;
  level: 1 | 2 | 3;
  earned_at: string;
  week_key: string | null;
  /** Le palier qui a fait gagner ce métal. */
  goal: number;
  /** Sur son propre profil seulement : le total, et l'avancement vers le métal suivant (0 à 1). Le seuil suivant reste secret. */
  count?: number | null;
  progress?: number;
}

export interface FloydbookSalle extends BoxOfficePlayerLineupRoom {
  card: UserCard | null;
}

export interface FloydbookFaits {
  couple?: { title: string; weeks: number; card?: UserCard | null };
  fan?: { name: string; times: number };
  complicated?: { genre: string; films: number };
  best_shot?: { title: string; chips: number; week_key: string; card?: UserCard | null };
  nose?: { title: string; from: string; to: string; card?: UserCard | null };
  signature?: { name: string; weeks: number; out_of: number };
  genres?: Array<{ genre: string; pct: number }>;
  countries?: number;
}

export interface FloydbookProfil {
  /** Absent chez un invité, qui n'a pas encore choisi de pseudo */
  username: string | null;
  user_id: string;
  is_me: boolean;
  is_guest: boolean;
  avatar: AvatarConfig | null;
  mood: string | null;
  visits: number;
  week_key: string;
  programmation: { week_key: string; rooms: FloydbookSalle[] } | null;
  /** La prochaine programmation, encore sous enveloppe. */
  letter: { week_key: string; opens_at: string };
  record: {
    week_key: string;
    final_score: number;
    total_chips: number;
    total_multi: number;
    percentile_rank: number | null;
    published_at: string;
  } | null;
  trophies: FloydbookTrophee[];
  facts: FloydbookFaits;
  common: {
    record: number | null;
    my_record: number | null;
    films: number;
    same_week?: { title: string; week_key: string; count: number; card?: UserCard | null };
  } | null;
  /** Les films recherchés, 4 au plus. */
  wishes: ShortMeta[];
  album: { chosen: boolean; cards: Array<{ card: UserCard; on_screen: boolean }> };
  poked_today: boolean;
  neighbours?: number;
}

export interface HallOfFamePullSticker {
  code: string;
  name: string;
  family?: string | null;
  actor_name?: string | null;
  director_name?: string | null;
  zone?: string;
  x?: number;
  y?: number;
  rot?: number;
  scale?: number;
}

export interface HallOfFameEntry {
  id: string;
  username: string;
  pull_type: 'iconic' | 'mythic' | 'god_pack' | 'serial_1';
  card_title: string;
  video_id: string;
  rarity: string;
  holo_variant: string;
  serial_number: number | null;
  edition_name: string | null;
  pulled_at: string;
  poster_path?: string | null;
  director?: string | null;
  release_year?: number | null;
  genres?: string[];
  origin_country?: string | null;
  runtime_minutes?: number | null;
  case_finish_code?: string | null;
  case_display_name?: string | null;
  case_tier?: number;
  stickers?: HallOfFamePullSticker[];
}

export interface ActiveEventData {
  slug: string;
  name: string;
  sponsor_name: string | null;
  max_supply: number;
  minted_count: number;
  starts_at: string;
  ends_at: string;
  rules: string[];
  top_serials: Array<{
    serial_number: number;
    username: string;
    card_title: string;
    pulled_at: string;
  }>;
  user_already_owns_serial?: boolean;
}

export interface NotificationItem {
  id: string;
  kind:
    | 'trade_offer'
    | 'early_pull'
    | 'recharge'
    | 'lost_media'
    | 'submission_votes'
    | 'event'
    | 'box_complete'
    | 'admin_gift'
    | 'system'
    | 'floydbook'
    | 'island';
  title: string;
  body: string;
  link_path: string;
  is_read: boolean;
  created_at: string;
}

export interface HubPresenceUser {
  user_id: string;
  username: string;
  room: string;
  avatar_cosmetic: string;
  showcase_card: {
    video_id: string;
    title: string;
    rarity: string;
    holo_variant: string;
  } | null;
  last_emote: string | null;
  online_minutes_ago: number;
}

export interface HubOfferItem {
  share_code: string;
  username: string;
  card_title: string;
  video_id: string;
  rarity: string;
  holo_variant: string;
  is_featured: boolean;
  theme: string;
}

export interface CosmeticItem {
  code: string;
  name: string;
  category: 'avatar' | 'case';
  price_shards: number;
  description: string;
  preview_color: string;
  owned?: boolean;
  equipped?: boolean;
}

export interface TapeReportItem {
  video_id: string;
  change_type: 'erased' | 'upgrade';
  old_rarity: string;
  new_rarity: string;
  levels_gained: number;
  lowest_pull_rarity: string;
  qualifies_for_upgraded_stamp: boolean;
  owned_copies: number;
  copies_left: number;
  erased_at: string | null;
  changed_at: string;
  primary_user_card_id: string;
  card: UserCard;
}

export interface TapeReportPending {
  has_pending: boolean;
  pending_week_key?: string | null;
  latest_refresh_at: string | null;
  total_items: number;
  upgrades_count: number;
  erased_count: number;
  items: TapeReportItem[];
}

export type RoomNumber = 1 | 2 | 3 | 4 | 5;

/** Réservation règle 9 B3 : décor d'une salle 1..5 (null en v0). */
export type RoomDecor = Record<string, unknown> | null;

export type EspeceJoueurId =
  | 'lapin'
  | 'chat'
  | 'chien'
  | 'ours'
  | 'renard'
  | 'mouton'
  | 'souris'
  | 'crocodile'
  | 'oiseau'
  | 'heron';

export type TenueJoueurId =
  | 'aucune' | 'ouvreur' | 'projectionniste' | 'confiseur'
  | 'mariniere' | 'cire' | 'pull' | 'hawai' | 'teddy' | 'robe' | 'pyjama' | 'carreaux' | 'trench' | 'survetement';
export type ChapeauJoueurId =
  | 'casquette' | 'beret'
  | 'bob' | 'bonnet' | 'paille' | 'sport' | 'melon' | 'feutre' | 'fleurs' | 'noeud' | 'suroit' | 'fete';
export type AccessoireJoueurId =
  | 'popcorn' | 'ticket' | 'cassette'
  | 'soda' | 'ballon' | 'clap' | 'esquimau' | 'lampe' | 'lunettes' | 'lunettes3d' | 'echarpe' | 'sac' | 'photo';

export interface VillageoisAvatarConfig {
  espece: EspeceJoueurId;
  fourrure: number;
  tenue: TenueJoueurId;
  chapeau?: ChapeauJoueurId | null;
  accessoire?: AccessoireJoueurId | null;
}

/** Configuration persistée du villageois du joueur (users.avatar_json). */
export type AvatarConfig = VillageoisAvatarConfig | null;

/** Réservation règle 9 B3 : motif des mouvements de Bobines (`shard_ledger`). */
export type BobinesMotif = 'pack' | 'recyclage' | 'echange' | 'quete' | 'craft' | 'cosmetique' | 'peche';

export interface BobinesMouvement {
  id: string;
  delta: number;
  balance_after: number;
  motif: BobinesMotif;
  ref_id?: string | null;
  created_at: string;
}

export interface ScheduleConfig {
  timezone?: string;
  lock_day?: number;
  lock_hour?: number;
  lock_minute?: number;
  tape_report_day?: number;
  tape_report_hour?: number;
  tape_report_minute?: number;
  soir_hour?: number;
  nuit_hour?: number;
}

export interface CineClubRoomSummary {
  room_number: RoomNumber;
  title: string;
  poster_path?: string | null;
  rarity: string;
  case_display_name?: string | null;
  genres?: string[];
  stickers_count?: number;
  alignment_pct?: number | null;
  case_finish_code?: string | null;
  case_tier?: number;
  stickers?: HallOfFamePullSticker[];
}

export interface CineClubDuel {
  week_key: string;
  season_week: number;
  season_total_weeks: number;
  is_ghost?: boolean;
  opponent_handle: string;
  opponent_player_id: string;
  opponent_avatar?: AvatarConfig;
  my_score: number | null;
  opponent_score: number | null;
  outcome: 'pending' | 'win' | 'draw' | 'loss';
  points_awarded: number;
  fog_lifted: boolean;
  opponent_rooms: CineClubRoomSummary[] | null;
}

export interface CineClubStanding {
  rank: number;
  player_id: string;
  handle: string;
  avatar?: AvatarConfig;
  is_me: boolean;
  best_n_score: number;
  cumulative_score: number;
  weeks_played: number;
  last_week_score?: number | null;
  is_champion?: boolean;
  points: number;
  wins: number;
  draws: number;
  losses: number;
}

export interface CineClubSummaryOption {
  club_id: string;
  club_name: string;
  invite_code: string;
  members_count: number;
}

export interface CineClubInvitePreview {
  club_id: string;
  club_name: string;
  invite_code: string;
  owner_handle: string;
  members_count: number;
  min_members: number;
  max_members: number;
  season_name: string;
  season_status: 'recruiting' | 'active' | 'completed' | string;
  start_week_key: string | null;
  registrations_open: boolean;
  members?: Array<{ user_id: string; handle: string; avatar?: AvatarConfig | null }>;
}

/** Un membre du club : son papier et son score au Tape Report demandé, sans cumul. */
export interface ClubMembre {
  user_id: string;
  handle: string;
  avatar?: AvatarConfig | null;
  is_me: boolean;
  paper: number;
  score: number | null;
  first_film: string | null;
}

export interface ClubResume {
  club_id: string;
  name: string;
  invite_code: string;
  members: ClubMembre[];
  new_notes: number;
  has_trade_offer: boolean;
}

export interface MesClubs {
  clubs: ClubResume[];
  week_key: string | null;
  published_at: string | null;
  max_members: number;
}

export interface ClubPostIt {
  id: string;
  author_user_id: string;
  handle: string;
  avatar?: AvatarConfig | null;
  paper: number;
  /** Centre du post-it sur le tableau. */
  x: number;
  y: number;
  tilt: number;
  message: string;
  created_at: string;
  is_mine: boolean;
  is_new: boolean;
}

export interface ClubTableau {
  club_id: string;
  name: string;
  invite_code: string;
  members: ClubMembre[];
  week_key: string | null;
  published_at: string | null;
  /** Semaine en cours, dès que les programmations sont dévoilées. */
  live_week_key: string | null;
  fog_lifted_at: string;
  /** Du plus ancien au plus récent : le dernier est posé sur les autres. */
  notes: ClubPostIt[];
}

export interface CineClubMemberLineup {
  club_id: string;
  week_key: string;
  member_user_id: string;
  handle: string;
  avatar?: AvatarConfig;
  fog_lifted: boolean;
  fog_lifted_at: string;
  is_auto_renewed: boolean;
  rooms: CineClubRoomSummary[];
}

export interface BoxOfficeTopPlayer {
  rank: number;
  user_id: string;
  handle: string;
  avatar?: AvatarConfig | null;
  score: number;
  total_chips?: number;
  total_multi?: number;
  is_me: boolean;
}

export interface BoxOfficeHebdoSummary {
  week_key: string | null;
  my_percentile: number | null;
  my_tier_label?: string | null;
  my_rank: number | null;
  active_players_count: number;
  my_score: number | null;
  is_auto_renewed?: boolean;
  tiers: Array<{ label: string; threshold_pct: number; min_score: number }>;
  top_players?: BoxOfficeTopPlayer[];
}

export interface BoxOfficePlayerLineupRoom {
  room_number: number;
  title: string;
  poster_path?: string | null;
  rarity: string;
  case_finish_code?: string | null;
  case_display_name: string;
  case_tier: number;
  stickers: HallOfFamePullSticker[];
  chips?: number | null;
  box_office_rank?: number | null;
}

export interface BoxOfficePlayerLineup {
  week_key: string;
  user_id: string;
  handle: string;
  avatar?: AvatarConfig | null;
  rank: number | null;
  final_score: number;
  total_chips: number;
  total_multi: number;
  is_auto_renewed?: boolean;
  combos: Array<{ code: string; display_name: string; multi_add: number }>;
  rooms: BoxOfficePlayerLineupRoom[];
}

export interface HallOfFameWeeklyEntry {
  category: 'box_office_king' | 'meilleur_coup_inde' | 'plus_gros_braquage';
  category_label: string;
  subtitle: string;
  user_id?: string;
  handle: string;
  avatar?: AvatarConfig | null;
  score_value?: number;
  score_label: string;
  detail: string;
  metadata?: Record<string, unknown>;
}

/** Une semaine publiée, pour les unes et le journal de voyage du Piquant (M§11.2). */
export interface SemainePiquant {
  week_key: string;
  /** Le mercredi du Tape Report. */
  date: string;
  players: number;
  winner: { user_id: string; handle: string; avatar?: AvatarConfig | null } | null;
  score: number | null;
  second: number | null;
  combos: string[];
}

export interface GainBoxOffice {
  week_key: string;
  place: number;
  bobines: number;
}

export interface BlogPiquant {
  week: BoxOfficeHebdoSummary;
  exploits: Array<HallOfFameWeeklyEntry & { combos?: string[] }>;
  weeks: SemainePiquant[];
  /** Bobines de la 1re à la 10e place cette semaine. Vide avant l'ouverture des gains. */
  rewards: number[];
  /** Gains du joueur pas encore pris, toutes semaines confondues. */
  pending: GainBoxOffice[];
}

export interface HallNoteItem {
  id: string;
  club_id: string;
  author_user_id: string;
  author_handle: string;
  author_avatar?: AvatarConfig | null;
  target_user_id: string;
  target_handle: string;
  week_key: string;
  emoji: string;
  message: string;
  created_at: string;
}

export interface MonthlyEventSummary {
  id: string;
  slug: string;
  title: string;
  theme_code: string;
  subtitle: string;
  description: string;
  accent_color: string;
  start_week_key: string;
  end_week_key: string;
  week_keys: string[];
  reward_title: string;
  reward_cosmetic_code?: string | null;
  is_active: boolean;
  participants_count: number;
  joined: boolean;
  my_rank: number | null;
  my_total_score: number;
  my_weeks_played: number;
}

export interface MonthlyEventLeaderboardEntry {
  rank: number;
  user_id: string;
  handle: string;
  avatar?: AvatarConfig | null;
  total_score: number;
  weeks_played: number;
  best_week_score: number;
  week_scores: Record<string, number>;
  is_me: boolean;
}

export interface MonthlyEventDetail extends MonthlyEventSummary {
  leaderboard: MonthlyEventLeaderboardEntry[];
  my_entry: MonthlyEventLeaderboardEntry | null;
}

export interface CineClubState {
  has_club: boolean;
  display_mode?: 'cumulative' | 'duels' | string;
  allow_mid_season_join?: boolean;
  min_members?: number;
  max_members?: number;
  clubs?: CineClubSummaryOption[];
  club_id: string | null;
  club_name: string | null;
  invite_code?: string | null;
  season_name: string | null;
  season_status?: 'recruiting' | 'active' | 'completed' | string | null;
  season_start_week_key?: string | null;
  season_week: number;
  season_total_weeks: number;
  best_weeks_count?: number;
  members_count: number;
  registrations_open?: boolean;
  fog_lifted?: boolean;
  fog_lifted_at?: string | null;
  current_week_key?: string | null;
  duel: CineClubDuel | null;
  standings: CineClubStanding[];
  duel_standings?: CineClubStanding[];
  hall_notes?: HallNoteItem[];
  box_office: BoxOfficeHebdoSummary;
  hall_of_fame_weekly: HallOfFameWeeklyEntry[];
}

export interface CraftFilmOption {
  film_id: string;
  video_id: string;
  title: string;
  poster_path?: string | null;
  current_rarity: string;
  status?: string;
  cost_shards: number;
  origin_country?: string | null;
  genres?: string[];
  week_number?: number | null;
  owned?: boolean;
}

export interface CraftStatus {
  can_craft_today: boolean;
  has_met_emile?: boolean;
  daily_limit: number | null;
  cost_multiplier: number;
  allowed_rarities: string[];
  costs_by_rarity: Record<string, number>;
  shards_balance: number;
  films: CraftFilmOption[];
}

export interface CraftCardResult {
  card: UserCard;
  cost_shards: number;
  new_shards_balance: number;
}

export interface PublicGameConfig {
  themes: Array<{ code: string; display_name: string; color_hex?: string; description: string }>;
  tags: string[];
  rarities: string[];
  booster_probabilities: Record<string, unknown>;
  holo_probabilities: Record<string, unknown>;
  pity_thresholds: Record<string, number>;
  walkout_thresholds?: {
    min_rarity?: string;
  };
  weekly_metric?: { metric?: string };
  schedule?: ScheduleConfig;
  economy: Record<string, unknown>;
  social_limits: Record<string, unknown>;
  feature_flags: Record<string, boolean>;
}

// ---------------- Island Visits (Lot 1..3) ----------------

/** Une île où l'on peut aller tout de suite : un ami du Ciné-Club, ou une invitation en cours. */
/** Le joueur qui porte exactement ce pseudo. */
export interface IslandGuestCandidate {
  user_id: string;
  username: string;
  avatar: VillageoisAvatarConfig | null;
  /** Pourquoi il n'y a rien à envoyer : il est du club, déjà invité, ou déjà invité puis annulé aujourd'hui. */
  access: 'club' | 'invited' | 'today' | null;
}

export interface IslandDestination {
  user_id: string;
  username: string;
  avatar: VillageoisAvatarConfig | null;
  reason: 'club' | 'invitation';
  /** Fin de l'invitation. Absente pour un ami du club. */
  expires_at: string | null;
}

export interface IslandRoomItem {
  room_number: number;
  card_id: string | null;
  video_id: string;
  title: string;
  poster_path: string | null;
  trailer_youtube_key: string | null;
  rarity: string;
  case_finish_code: string;
  case_display_name: string;
  case_tier: number;
  stickers: Array<{ code: string; name: string; display_name?: string; effect_label?: string | null; actor_name?: string | null; director_name?: string | null; is_decorative?: boolean }>;
}

export interface IslandOfferItem {
  trade_id: string;
  share_code: string;
  audience: string;
  required_rarity: string;
  card_id: string;
  video_id: string;
  title: string;
  poster_path: string | null;
  rarity: string;
  expires_at: string;
}

export interface IslandFriendItem {
  user_id: string;
  username: string;
  avatar: VillageoisAvatarConfig | null;
}

export interface IslandSnapshot {
  access_reason: 'owner' | 'club' | 'invitation';
  host: {
    user_id: string;
    username: string;
    is_me: boolean;
    avatar: VillageoisAvatarConfig | null;
    mood: string | null;
    timezone: string;
    poked_today: boolean;
  };
  programming: {
    week_key: string;
    fog_lifted: boolean;
    secret: boolean;
    opens_at: string;
    rooms: IslandRoomItem[];
  };
  offers: IslandOfferItem[];
  friends: IslandFriendItem[];
  decor: string[];
}

export interface IslandInvitationItem {
  id: string;
  code: string;
  guest_user_id: string | null;
  guest_username: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  max_uses: number | null;
  use_count: number;
  created_at: string;
}

export interface IslandInvitationsResponse {
  invitations: IslandInvitationItem[];
}

export interface IslandInviteRequiredPayload {
  code: 'ISLAND_INVITE_REQUIRED';
  message: string;
  host: {
    username: string;
    avatar: VillageoisAvatarConfig | null;
  };
}

// ---------------- Pêche ----------------
export interface FishingCatch {
  species: string;
  count: number;
  best_cm: number;
}

export interface FishingState {
  has_rod: boolean;
  baits: number;
  daily_baits: number;
  best_depth: number;
  catches: FishingCatch[];
  /** Bobines gagnées à chaque prise, par espèce. */
  prices: Record<string, number>;
}

/** Une prise du passé, telle qu'elle était ce jour-là. */
export interface FishingLogEntry {
  species: string;
  size_cm: number;
  depth: number;
  /** `null` : pêchée avant que les prises ne rapportent. */
  bobines: number | null;
  caught_at: string;
  is_first: boolean;
  is_record: boolean;
}

export interface FishingCast {
  cast_id: string;
  baits: number;
  /** Les poissons exceptionnels présents cette fois. */
  rares: string[];
}

export interface FishingCastResult {
  species: string | null;
  size_cm: number | null;
  bobines: number;
  shards_balance: number;
  is_first: boolean;
  is_record: boolean;
}

export interface CabinState {
  /** Émile a donné un casque : sans lui, pas de séance. */
  has_headphones: boolean;
  sessions: number;
  daily_sessions: number;
  /** Bobines par échange réussi, à chaque niveau. */
  pay: number[];
}

export interface CabinSessionStart {
  session_id: string;
  sessions: number;
  seed: number;
}

export interface CabinSessionEnd {
  /** Échanges réussis à chaque niveau, de 0 à 3. */
  passed: number[];
  perfect: number;
  excellent: number;
  good: number;
  misses: number;
  best_streak: number;
  finished: boolean;
}

export interface CabinSessionResult {
  finished: boolean;
  level: number;
  /** De 0 à 100. */
  precision: number;
  best_streak: number;
  bobines: number;
  shards_balance: number;
  is_record: boolean;
  /** Séances jouées avec cette machine, celle-ci comprise. */
  machine_sessions: number;
}

export interface CabinSessionLog {
  id: string;
  machine: number;
  finished: boolean;
  /** La cassette a bourré ; sinon, une séance pas finie a été quittée. */
  jammed: boolean;
  level: number;
  precision: number;
  best_streak: number;
  bobines: number;
  ended_at: string;
}

export interface CabinHallEntry {
  rank: number;
  username: string;
  avatar: AvatarConfig | null;
  bobines: number;
  level: number;
  precision: number;
  sessions_played: number;
  is_me: boolean;
}

/** Le carnet de cabine : les séances du joueur et le classement du village. */
export interface CabinLogbook {
  best: CabinSessionLog | null;
  my_rank: number | null;
  total_sessions: number;
  best_streak: number;
  favourite: { machine: number; sessions: number } | null;
  recent: CabinSessionLog[];
  hall_of_fame: CabinHallEntry[];
}

export interface PostalShiftLog {
  id: string;
  sorted_count: number;
  errors_count: number;
  best_combo: number;
  level: number;
  bobines: number;
  ended_at: string;
}

export interface PostalHallEntry {
  rank: number;
  username: string;
  avatar: AvatarConfig | null;
  best_sorted: number;
  best_level: number;
  total_sorted: number;
  shifts_played: number;
  is_me: boolean;
}

export interface PostalState {
  /** Floyd a donné son tampon : sans lui, pas de tournée. */
  has_stamp: boolean;
  shifts: number;
  daily_shifts: number;
  best_sorted: number;
  best_level: number;
  total_sorted: number;
  total_shifts: number;
  best_combo: number;
  my_rank: number | null;
  /** Colis triés qui ouvrent chaque niveau, et Bobines par colis à ce niveau. */
  thresholds: number[];
  pay: number[];
  recent_shifts: PostalShiftLog[];
  hall_of_fame: PostalHallEntry[];
}

export interface PostalShiftStart {
  shift_id: string;
  shifts: number;
  seed: number;
}

export interface PostalShiftResult {
  sorted_count: number;
  errors_count: number;
  best_combo: number;
  level: number;
  bobines: number;
  shards_balance: number;
  is_record: boolean;
  best_sorted: number;
}

import type { SlotBreakdownOut } from '../../api/playtestApi';
import type { UserCard } from '../../api/types';

/** Le moteur d'échange sait photographier une cassette : il lui faut juste une carte. */
export const versCarte = (sl: SlotBreakdownOut): UserCard =>
  ({
    id: `rapport-${sl.video_id}-${sl.case_finish_code}`,
    video_id: sl.video_id,
    film_id: sl.film_id,
    rarity_at_pull: sl.rarity_at_pull,
    current_rarity: sl.current_rarity,
    holo_variant: sl.case_finish_code,
    case_finish_code: sl.case_finish_code,
    stickers: [],
    short: { video_id: sl.video_id, clean_title: sl.title, poster_path: sl.poster_path, theme: '', film_status: sl.film_status },
  }) as unknown as UserCard;

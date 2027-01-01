/** Ce qu'une cassette apporte à la programmation : une ligne par effet, avec son gain à part. */
import type { UserCard } from '../../api/types';
import { formatStickerRule, STICKER_CATALOG } from '../../poc/catalog.js';
import { createSingleStickerTexture } from '../../poc/scene/CassetteTextures.js';

/** `multi` est acquis, `pari` dépend de la semaine, `trait` s'ajoute au film pour les combos. */
export type SorteApport = 'multi' | 'pari' | 'trait';

export interface Apport {
  code: string;
  nom: string;
  effet: string;
  gain: string | null;
  sorte: SorteApport;
  /** L'acteur ou le réalisateur écrit sur le sticker. */
  param: string | null;
}

interface Phrase {
  effet: string | ((param: string) => string);
  /** Absent : le gain est le multi lu dans la règle du serveur. */
  gain?: string;
}

const PHRASES: Record<string, Phrase> = {
  ticket_stub: { effet: 'Sur toute ta programmation' },
  premiere_seance: { effet: 'Si le film joue sa semaine de sortie' },
  visa_cnc: { effet: 'Le film compte aussi comme français', gain: '+FR' },
  prime_time: { effet: 'Le film compte comme plus court', gain: '−45 min' },
  prolongation: { effet: 'Si le film a plus de séances que la semaine d’avant' },
  version_us: { effet: 'Le film compte aussi comme américain', gain: '+US' },
  seance_privee: { effet: 'Si moins de 10 % des joueurs l’ont programmé, ou toi seul' },
  frisson: { effet: 'Le film compte aussi comme film d’horreur', gain: '+Horreur' },
  file_attente: { effet: 'Si le film est l’un des 3 plus programmés' },
  director_cut: { effet: 'Le film compte comme plus long', gain: '+45 min' },
  ventre_mou: { effet: 'Si le film finit entre la 11e et la 20e place' },
  echo: { effet: 'Jetons repris de la semaine d’avant', gain: '+20 %' },
  increvable: { effet: 'Si le film est en S3 ou S4. Dès la S5 : +0,5' },
  plaisir_coupable: { effet: 'Si le film, tiré Epic ou plus, reste hors du Top 10 ses 2 premières semaines' },
  outsider: { effet: 'Si le film, tiré Common ou Uncommon, entre dans le Top 20' },
  passeport: { effet: 'Le film compte aussi pour un pays absent du reste de ta programmation', gain: '+1 pays' },
  immunite_cut: { effet: 'Sur toute ta programmation. Hors du Top 20, le film marque 50 jetons' },
  marquee_cameo: { effet: (p) => `${p || 'Un acteur'} compte dans le casting`, gain: '+1 acteur' },
  label_art_essai: { effet: 'Le film compte aussi comme petite sortie', gain: '+Petit' },
  llama: { effet: 'Le meilleur sticker d’un autre film de ta programmation', gain: 'Copie' },
  cyanotype_auteur: { effet: (p) => `Compte aussi comme réalisé par ${p || 'un autre cinéaste'}`, gain: '+1 réal.' },
  copie_zero: { effet: 'Sur toute ta programmation' },
  carte_blanche: { effet: 'Sur toute ta programmation. Compte comme n’importe quel trait' },
};

/** Pour la séance du Tape Report : ce que fait un sticker, en une phrase à lire en deux secondes. */
const EN_SEANCE: Record<string, string> = {
  ticket_stub: 'Donne du multi à toute ta programmation',
  copie_zero: 'Donne du multi à toute ta programmation',
  carte_blanche: 'Donne du multi et compte comme n’importe quel trait',
  immunite_cut: 'Donne du multi et sauve un film hors du Top 20',
  echo: 'Reprend des jetons de la semaine d’avant',
  llama: 'Copie le meilleur sticker d’un autre de tes films',
  passeport: 'Compte pour un pays de plus',
  seance_privee: 'Donne du multi si presque personne n’a programmé le film',
  increvable: 'Donne du multi si le film est en salle depuis 3 semaines',
  plaisir_coupable: 'Donne du multi si une Epic ou plus reste hors du Top 10',
  outsider: 'Donne du multi si une Common ou Uncommon entre dans le Top 20',
};

export function effetEnSeance(code: string, param: string | null): string {
  if (code === 'marquee_cameo') return `Ajoute ${param || 'un acteur'} au casting, pour les combos`;
  const phrase = PHRASES[code]?.effet;
  const effet = typeof phrase === 'function' ? phrase(param || '') : (phrase ?? '');
  return EN_SEANCE[code] ?? effet.replace(/^Si /, 'Donne du multi si ');
}

const SORTES: Record<string, SorteApport> = { acquis: 'multi', joker: 'multi', pari: 'pari', surcharge: 'trait' };
const virgule = (n: number) => String(Number(n.toFixed(2))).replace('.', ',');
const multiDe = (regle: string) => regle.match(/[+×]\d+(?:,\d+)?(?= multi)/)?.[0] ?? null;

export const paramSticker = (c: UserCard, code: string): string | null => {
  const st = (c.stickers || []).find((x) => x.id === code);
  const im = (c.sticker_impacts || []).find((x) => x.code === code);
  return im?.actor_name || im?.director_name || st?.actor_name || st?.director_name || st?.param_value || null;
};

export function gainBoitier(c: UserCard): string | null {
  const i = c.case_impact;
  if (!i) return null;
  if (i.multi_times > 1) return `×${virgule(i.multi_times)}`;
  return i.multi_add > 0 ? `+${virgule(i.multi_add)}` : null;
}

export function apportsStickers(c: UserCard): Apport[] {
  const catalogue = STICKER_CATALOG as Record<string, { name?: string; family?: string }>;
  const bruts = c.sticker_impacts?.length
    ? c.sticker_impacts.filter((s) => !s.is_decorative).map((s) => ({ code: s.code, nom: s.name, regle: s.rule_text }))
    : (c.stickers || []).map((s) => ({ code: s.id, nom: catalogue[s.id]?.name || s.name || s.id, regle: s.rule_text || formatStickerRule(s.id) }));
  return bruts
    .filter((s) => s.code !== 'god_pull')
    .map((s) => {
      const param = paramSticker(c, s.code);
      const phrase = PHRASES[s.code];
      let effet = typeof phrase?.effet === 'function' ? phrase.effet(param || '') : (phrase?.effet ?? s.regle);
      let gain = phrase?.gain ?? multiDe(s.regle);
      if (s.code === 'increvable' && (c.short.week_number ?? 0) >= 5) {
        effet = 'Le film a atteint sa 5e semaine';
        gain = s.regle.match(/\+\d+(?:,\d+)?/g)?.[1] ?? gain;
      }
      return { code: s.code, nom: s.nom, effet, gain, sorte: SORTES[catalogue[s.code]?.family ?? ''] ?? 'multi', param };
    });
}

const dessins = new Map<string, string>();

/** Le sticker dessiné comme sur le boîtier 3D, rogné au plus près. */
export function dessinSticker(code: string, param: string | null): string {
  const cle = `${code}:${param ?? ''}`;
  const deja = dessins.get(cle);
  if (deja !== undefined) return deja;
  let url = '';
  try {
    const tex = createSingleStickerTexture(code, null, param ? { name: param } : null) as unknown as { image: HTMLCanvasElement; dispose(): void };
    const { width: w, height: h } = tex.image;
    const px = tex.image.getContext('2d')!.getImageData(0, 0, w, h).data;
    let [x0, y0, x1, y1] = [w, h, 0, 0];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        // L'ombre portée ne compte pas
        if (px[(y * w + x) * 4 + 3] < 150) continue;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
    }
    const [l, k] = [x1 - x0 + 3, y1 - y0 + 3];
    const net = document.createElement('canvas');
    net.width = l;
    net.height = k;
    net.getContext('2d')!.drawImage(tex.image, x0 - 1, y0 - 1, l, k, 0, 0, l, k);
    url = net.toDataURL('image/png');
    tex.dispose();
  } catch {
    url = '';
  }
  dessins.set(cle, url);
  return url;
}

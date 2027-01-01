import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { DEBARCADERE, garderPosition } from '../monde/position';

const CLE_PREFIXE = 'filmarena_ile_code:';
const CLE_ESCALE = 'filmarena_ile_destination';

export function nettoyerPseudoIle(raw: string): string {
  return raw.trim().replace(/^@/, '');
}

export function memoriserCodeIle(username: string, code: string | null | undefined): void {
  const h = nettoyerPseudoIle(username).toLowerCase();
  if (!h) return;
  try {
    if (code && code.trim()) sessionStorage.setItem(`${CLE_PREFIXE}${h}`, code.trim().toUpperCase());
  } catch {
    /* navigation privée */
  }
}

export function lireCodeIle(username: string): string | null {
  const h = nettoyerPseudoIle(username).toLowerCase();
  if (!h) return null;
  try {
    return sessionStorage.getItem(`${CLE_PREFIXE}${h}`);
  } catch {
    return null;
  }
}

/** Un lien d'invitation ouvert sans être connecté : l'île attend la fin de l'inscription. `null` l'oublie. */
export function garderEscale(chemin: string | null): void {
  try {
    if (chemin) sessionStorage.setItem(CLE_ESCALE, chemin);
    else sessionStorage.removeItem(CLE_ESCALE);
  } catch {
    /* navigation privée */
  }
}

export function lireEscale(): string | null {
  try {
    const c = sessionStorage.getItem(CLE_ESCALE);
    return c?.startsWith('/ile/') ? c : null;
  } catch {
    return null;
  }
}

/** L'île où l'on a débarqué : revenir d'une cassette ou d'un profil ne refait pas la traversée. */
let abordee: string | null = null;
export const estAborde = (username: string): boolean => abordee === nettoyerPseudoIle(username).toLowerCase();
export function aborder(username: string | null): void {
  abordee = username ? nettoyerPseudoIle(username).toLowerCase() : null;
}

export function urlVisiteIle(username: string, code?: string | null): string {
  const h = nettoyerPseudoIle(username);
  const qs = code && code.trim() ? `?code=${encodeURIComponent(code.trim().toUpperCase())}` : '';
  return `/ile/@${encodeURIComponent(h)}${qs}`;
}

/** Navigation d'une île à une autre, et retour chez soi. */
export function useVoyageIle() {
  const navigate = useNavigate();

  const visiter = useCallback(
    (username: string, code?: string | null) => {
      const h = nettoyerPseudoIle(username);
      if (!h) return;
      if (code) memoriserCodeIle(h, code);
      navigate(urlVisiteIle(h, code));
    },
    [navigate],
  );

  /** Lazare le ramène : traversée, puis débarquement sur son propre quai. */
  const rentrer = useCallback(() => {
    aborder(null);
    garderPosition({ lieu: 'village', ...DEBARCADERE });
    navigate('/', { state: { retourEnBateau: true } });
  }, [navigate]);

  const ouvrirCollection = useCallback(
    (username: string, code?: string | null) => {
      const h = nettoyerPseudoIle(username);
      if (!h) return;
      const c = code ?? lireCodeIle(h);
      const qs = c ? `?code=${encodeURIComponent(c)}` : '';
      navigate(`/ile/@${encodeURIComponent(h)}/tapes${qs}`);
    },
    [navigate],
  );

  const ouvrirCassette = useCallback(
    (username: string, cardId: string, code?: string | null, replace = false) => {
      const h = nettoyerPseudoIle(username);
      if (!h) return;
      const c = code ?? lireCodeIle(h);
      const qs = c ? `?code=${encodeURIComponent(c)}` : '';
      navigate(`/ile/@${encodeURIComponent(h)}/tape/${encodeURIComponent(cardId)}${qs}`, { replace });
    },
    [navigate],
  );

  return { visiter, rentrer, ouvrirCollection, ouvrirCassette };
}

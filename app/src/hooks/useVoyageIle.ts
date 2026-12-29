import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

const CLE_PREFIXE = 'filmarena_ile_code:';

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

export function urlVisiteIle(username: string, code?: string | null): string {
  const h = nettoyerPseudoIle(username);
  const qs = code && code.trim() ? `?code=${encodeURIComponent(code.trim().toUpperCase())}` : '';
  return `/ile/@${encodeURIComponent(h)}${qs}`;
}

/**
 * Navigation d'une île à une autre (et retour chez soi).
 * Prêt à être branché directement sur le futur embarquement du Port.
 */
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

  const rentrer = useCallback(() => {
    navigate('/');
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

/** Le club ouvert la dernière fois sur cet appareil. */
const CLE = 'filmarena.club';

export function clubRetenu(): string | null {
  try {
    return localStorage.getItem(CLE);
  } catch {
    return null;
  }
}

export function retenirClub(id: string): void {
  try {
    localStorage.setItem(CLE, id);
  } catch {
    /* navigation privée : on repart du premier club */
  }
}

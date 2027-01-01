import type { AccessoireJoueurId, ChapeauJoueurId, TenueJoueurId } from '../../../api/types';
export const TENUES: TenueJoueurId[];
export const CHAPEAUX: ChapeauJoueurId[];
export const ACCESSOIRES: AccessoireJoueurId[];
export function tenueValide(id: unknown): TenueJoueurId;
export function chapeauValide(id: unknown): ChapeauJoueurId | null;
export function accessoireValide(id: unknown): AccessoireJoueurId | null;

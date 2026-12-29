import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { HOLO_LABELS, normalizeRarity, RARITY_LABELS, rarityRank } from '../api/cardMapper';
import type { UserCard } from '../api/types';
import { FR } from '../i18n/fr';
import {
  REPLIQUES_CONFIRMATION_RECYCLAGE,
  type RepliqueConfirmationRecyclage,
} from '../i18n/repliques';
import { STICKER_CATALOG } from '../poc/catalog.js';
import { getBobyPortraitUrl, type BobyExpression } from '../poc/scene/village/portraitRenderer.js';
import { BulleBoby } from '../ui';
import s from './BobyRecycleConfirmDialog.module.css';

export interface AnalyseRecyclageSensible {
  sensible: boolean;
  rareteHaute: boolean;
  rareteCode: string;
  rareteNom: string;
  boitierSpecial: boolean;
  boitierNom: string;
  nbStickers: number;
  nomsStickers: string[];
}

const catalogueStickers = STICKER_CATALOG as Record<string, { name?: string }>;

/**
 * Détermine si une cassette demande la confirmation de Boby avant un recyclage rapide :
 * - rareté strictement au-dessus de Rare (Epic, Legendary, Mythic, Iconic)
 * - boîtier autre que Standard
 * - au moins un sticker
 */
export function analyserRecyclageSensible(card: UserCard): AnalyseRecyclageSensible {
  const rareteCode = normalizeRarity(card.current_rarity);
  const rareteNom = RARITY_LABELS[rareteCode]?.name || 'Common';
  const rareteHaute = rarityRank(rareteCode) > rarityRank('rare');

  const finishCode =
    card.case_impact?.finish_code || card.case_finish_code || card.holo_variant || 'none';
  const boitierSpecial =
    (Boolean(finishCode) && finishCode !== 'none' && finishCode !== 'standard') ||
    (card.case_impact?.tier ?? card.case_tier ?? 0) > 0;
  const boitierNom =
    card.case_impact?.display_name ||
    HOLO_LABELS[finishCode]?.name ||
    HOLO_LABELS[card.holo_variant]?.name ||
    'Spécial';

  const impactsBonus = (card.sticker_impacts || []).filter(
    (st) => !st.is_decorative && st.code !== 'god_pull',
  );
  const brutsBonus = (card.stickers || []).filter(
    (st) => !st.is_decorative && st.id !== 'god_pull',
  );
  const nomsStickers =
    impactsBonus.length > 0
      ? impactsBonus.map((st) => st.name || catalogueStickers[st.code]?.name || st.code)
      : brutsBonus.map((st) => catalogueStickers[st.id]?.name || st.name || st.id);
  const nbStickers = nomsStickers.length;

  return {
    sensible: rareteHaute || boitierSpecial || nbStickers > 0,
    rareteHaute,
    rareteCode,
    rareteNom,
    boitierSpecial,
    boitierNom,
    nbStickers,
    nomsStickers,
  };
}

let piocheIndices: number[] = [];
let dernierIndex = -1;

/** Pioche la réplique suivante dans un cycle mélangé, sans jamais répéter deux fois de suite. */
function tirerRepliqueSuivante(): RepliqueConfirmationRecyclage {
  const total = REPLIQUES_CONFIRMATION_RECYCLAGE.length;
  if (piocheIndices.length === 0) {
    piocheIndices = Array.from({ length: total }, (_, i) => i);
    for (let i = total - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [piocheIndices[i], piocheIndices[j]] = [piocheIndices[j], piocheIndices[i]];
    }
    if (total > 1 && piocheIndices[0] === dernierIndex) {
      [piocheIndices[0], piocheIndices[total - 1]] = [piocheIndices[total - 1], piocheIndices[0]];
    }
  }
  const idx = piocheIndices.shift() ?? 0;
  dernierIndex = idx;
  return REPLIQUES_CONFIRMATION_RECYCLAGE[idx];
}

function usePortraitBoby(actif: boolean, expression: BobyExpression): string {
  const [url, setUrl] = useState('/ile-c/boby-portrait.png');
  useEffect(() => {
    if (!actif) return;
    const id = window.requestAnimationFrame(() => {
      const u = getBobyPortraitUrl(expression);
      if (u) setUrl(u);
    });
    return () => window.cancelAnimationFrame(id);
  }, [actif, expression]);
  return url;
}

export interface BobyRecycleConfirmDialogProps {
  card: UserCard | null;
  onAnnuler: () => void;
  onConfirmer: (card: UserCard) => void;
}

export function BobyRecycleConfirmDialog({
  card,
  onAnnuler,
  onConfirmer,
}: BobyRecycleConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const [replique, setReplique] = useState<RepliqueConfirmationRecyclage>(
    REPLIQUES_CONFIRMATION_RECYCLAGE[0],
  );

  const cardRef = useRef(card);
  cardRef.current = card;
  const onAnnulerRef = useRef(onAnnuler);
  onAnnulerRef.current = onAnnuler;
  const onConfirmerRef = useRef(onConfirmer);
  onConfirmerRef.current = onConfirmer;

  useEffect(() => {
    if (card) {
      setReplique(tirerRepliqueSuivante());
    }
  }, [card?.id]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (card && !dialog.open) {
      dialog.showModal();
    } else if (!card && dialog.open) {
      dialog.close();
    }
  }, [card]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      const action = dialog.returnValue;
      dialog.returnValue = '';
      if (action === 'confirm' && cardRef.current) {
        onConfirmerRef.current(cardRef.current);
      } else {
        onAnnulerRef.current();
      }
    };

    dialog.addEventListener('close', handleClose);

    // Fallback Safari lorsque closedby="any" n'est pas encore disponible
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const handlePointerDown = (e: PointerEvent) => {
      if ('closedBy' in HTMLDialogElement.prototype) return;
      pressedOutside = isOutside(e);
    };
    const handlePointerUp = (e: PointerEvent) => {
      if ('closedBy' in HTMLDialogElement.prototype) return;
      if (pressedOutside && isOutside(e)) dialog.close();
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  const analyse = useMemo(() => (card ? analyserRecyclageSensible(card) : null), [card]);
  const portrait = usePortraitBoby(Boolean(card), replique.expression);
  const montant = card ? Math.max(0, Math.round(card.recycle_value_shards)).toLocaleString('fr-FR') : '0';

  const etiquetteStickers =
    analyse && analyse.nbStickers > 0
      ? analyse.nbStickers === 1
        ? `Sticker ${analyse.nomsStickers[0]}`
        : `${analyse.nbStickers} stickers`
      : null;

  return (
    <dialog
      ref={dialogRef}
      className={s.dialog}
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      {card && analyse && (
        <div className={s.cadre}>
          <div className={s.teteWrap} aria-hidden="true">
            <img src={portrait} alt="" className={s.tete} draggable={false} />
          </div>

          <BulleBoby
            className={s.bulle}
            texte={replique.texte}
            expression={replique.expression}
            pointe={{ vers: 'haut' }}
          >
            <div className={s.resume}>
              <h1 id={titleId} className={s.titreFilm}>
                {card.short.clean_title}
              </h1>
              <div className={s.pastilles}>
                <span className={`ilec-pill ilec-pill--${analyse.rareteCode}`}>
                  {analyse.rareteNom}
                </span>
                {analyse.boitierSpecial && (
                  <span className={`ilec-pill ${s.pastilleBoitier}`}>
                    Boîtier {analyse.boitierNom}
                  </span>
                )}
                {etiquetteStickers && (
                  <span className={`ilec-pill ${s.pastilleSticker}`}>{etiquetteStickers}</span>
                )}
              </div>
            </div>

            <form method="dialog" className={s.actions}>
              <button
                type="submit"
                value="keep"
                className="ilec-btn ilec-btn--s ilec-btn--block"
                autoFocus
              >
                Garder la cassette
              </button>
              <button
                type="submit"
                value="confirm"
                className={s.boutonRecycler}
                aria-label={`Confirmer le recyclage de ${card.short.clean_title} pour ${montant} ${FR.bobines}`}
              >
                <span className={s.boutonRecyclerLibelle}>
                  <Trash2 size={16} aria-hidden="true" />
                  <span>Recycler quand même</span>
                </span>
                <span className={s.boutonRecyclerGain} aria-hidden="true">
                  <img src="/ile-c/bobine.svg" alt="" width={18} height={18} draggable={false} />
                  <span>+{montant}</span>
                </span>
              </button>
            </form>
          </BulleBoby>
        </div>
      )}
    </dialog>
  );
}

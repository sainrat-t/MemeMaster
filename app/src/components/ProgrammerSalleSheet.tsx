import React from 'react';
import { Clapperboard, Trash2 } from 'lucide-react';
import type { RoomNumber, UserCard } from '../api/types';
import type { SalleFixe } from '../hooks/useProgrammation';
import { resolveStatutFilm } from '../hooks/useVideotheque';
import { FR } from '../i18n/fr';
import { formatStickerRule, STICKER_CATALOG } from '../poc/catalog.js';
import {
  CASE_TIERS,
  getCaseRevealRuleText,
  getCaseTier,
  STICKER_FAMILIES,
  type StickerFamilyMeta,
} from '../poc/cinemaMeta.js';
import { sound } from '../poc/sound.js';
import { Bouton, Carte, Etiquette, Feuille, LigneCarte } from '../ui';
import { rarityName } from './ui';
import s from '../pages/V0Screens.module.css';

type StickerFamilyId = StickerFamilyMeta['id'];

export interface ProgrammerSalleSheetProps {
  card: UserCard | null;
  ouverte: boolean;
  salles: SalleFixe[];
  enregistrement: boolean;
  onAssigner: (salle: RoomNumber, cardId: string, libererSalle?: RoomNumber, cardHint?: UserCard) => Promise<boolean>;
  onRetirer: (salle: RoomNumber) => Promise<boolean>;
  onFermer: () => void;
}

export function extractCardCaseAndStickers(card: UserCard) {
  const tier = card.case_tier ?? getCaseTier(card.case_finish_code || card.holo_variant);
  const tierMeta = (CASE_TIERS as Record<number, { label: string; multiText: string }>)[tier] || CASE_TIERS[0];
  const caseName = card.case_impact?.display_name || tierMeta.label;
  const caseRule = card.case_impact?.rule_text || getCaseRevealRuleText(tier);
  const caseMultiLabel = tier > 0 ? tierMeta.multiText : '+0';

  const stickers =
    card.sticker_impacts && card.sticker_impacts.length > 0
      ? card.sticker_impacts
          .filter((st) => !st.is_decorative)
          .map((st) => {
            const fam = st.family
              ? STICKER_FAMILIES[st.family as StickerFamilyId]?.name || st.family
              : null;
            return {
              code: st.code,
              name: st.name,
              familyName: fam,
              ruleText: st.rule_text,
            };
          })
      : (card.stickers || [])
          .filter((st) => st.id !== 'god_pull')
          .map((st) => {
            const def = (
              STICKER_CATALOG as Record<string, { name?: string; family?: string }>
            )[st.id];
            const famCode = st.family || def?.family || null;
            const fam = famCode
              ? STICKER_FAMILIES[famCode as StickerFamilyId]?.name || famCode
              : null;
            const param = st.actor_name || st.director_name || st.name || null;
            return {
              code: st.id,
              name: def?.name || st.id,
              familyName: fam,
              ruleText: st.rule_text || formatStickerRule(st.id, param),
            };
          });

  return { tier, caseName, caseRule, caseMultiLabel, stickers };
}

export function ProgrammerSalleSheet({
  card,
  ouverte,
  salles,
  enregistrement,
  onAssigner,
  onRetirer,
  onFermer,
}: ProgrammerSalleSheetProps) {
  if (!card) return null;

  const statut = resolveStatutFilm(card);
  const alignable = statut !== 'ARCHIVED' && statut !== 'POSTPONED';
  const { tier, caseName, caseMultiLabel, stickers } = extractCardCaseAndStickers(card);

  const salleMemeFilm = salles.find((r) => r.slot?.video_id === card.video_id) || null;
  const salleMemeExemplaire = salles.find((r) => r.cardId === card.id) || null;

  const handleChoisirSalle = async (salle: RoomNumber) => {
    sound.click(1.06);
    const liberer = salleMemeFilm && salleMemeFilm.salle !== salle ? salleMemeFilm.salle : undefined;
    const ok = await onAssigner(salle, card.id, liberer, card);
    if (ok) onFermer();
  };

  return (
    <Feuille
      ouverte={ouverte}
      titre={FR.prochaineProgrammation.toUpperCase()}
      onFermer={onFermer}
    >
      <Carte
        categorie="CASSETTE SÉLECTIONNÉE"
        action={<Etiquette rarete={card.current_rarity}>{rarityName(card.current_rarity)}</Etiquette>}
      >
        <LigneCarte libelle={<strong>{card.short.clean_title}</strong>} />
        <div className={s.pucesLigne}>
          <Etiquette ton={tier > 0 ? 'or' : 'neutre'}>
            Boîtier {caseName} ({caseMultiLabel})
          </Etiquette>
          {stickers.map((st) => (
            <Etiquette key={st.code} ton="accent">
              {st.name}
            </Etiquette>
          ))}
          {stickers.length === 0 && <Etiquette ton="neutre">Sans sticker</Etiquette>}
        </div>
      </Carte>

      {!alignable ? (
        <Carte categorie="NON PROGRAMMABLE">
          <LigneCarte
            dim
            libelle={
              statut === 'ARCHIVED'
                ? 'Ce film est ARCHIVED : il reste dans ta vidéothèque mais ne peut plus être programmé.'
                : 'Sortie reportée : ce film ne marque rien cette semaine.'
            }
          />
        </Carte>
      ) : (
        <div className={s.listeSallesSheet}>
          {salles.map((r) => {
            const estCetteCopie = r.cardId === card.id;
            const estMemeFilmAutreCopie = !estCetteCopie && r.slot?.video_id === card.video_id;
            const occupeeParAutre = Boolean(r.slot) && !estCetteCopie && !estMemeFilmAutreCopie;

            return (
              <div
                key={r.salle}
                className={`${s.salleChoixLigne}${estCetteCopie ? ` ${s.salleChoixActuel}` : ''}`}
              >
                <button
                  type="button"
                  className={s.salleChoixBtn}
                  disabled={enregistrement || estCetteCopie}
                  onClick={() => void handleChoisirSalle(r.salle)}
                >
                  <span className={s.salleChoixNum}>
                    <Clapperboard size={14} aria-hidden="true" />
                    {FR.salle(r.salle)}
                  </span>
                  <span className={s.salleChoixTexte}>
                    {estCetteCopie
                      ? 'Déjà programmée ici'
                      : estMemeFilmAutreCopie
                        ? 'Remplacer par cet exemplaire'
                        : occupeeParAutre
                          ? `Remplacer · ${r.slot?.title}`
                          : 'Libre · Programmer ici'}
                  </span>
                </button>

                {estCetteCopie && (
                  <button
                    type="button"
                    className={s.salleChoixRetirer}
                    disabled={enregistrement}
                    aria-label={FR.a11y.retirerFilmSalle(r.salle)}
                    onClick={async () => {
                      sound.click(0.92);
                      const ok = await onRetirer(r.salle);
                      if (ok) onFermer();
                    }}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {salleMemeExemplaire && (
        <Bouton variante="secondaire" plein to="/programme" onClick={onFermer}>
          Voir ma prochaine programmation ({FR.salle(salleMemeExemplaire.salle)})
        </Bouton>
      )}
    </Feuille>
  );
}

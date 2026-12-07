// Composant d'affichage d'un exemplaire précis (EPIC-08 · 0 couleur hex, 100 % jetons B3)
import React from 'react';
import { Lock } from 'lucide-react';
import type { UserCard } from '../api/types';
import { CATEGORIES, FR } from '../i18n/fr';
import { rarityName } from '../components/ui';
import { Carte, Etiquette, LigneCarte } from '../ui';
import s from '../pages/V0Screens.module.css';

export interface ExemplarImpactCardProps {
  card: UserCard;
  categorie?: string;
  action?: React.ReactNode;
  compact?: boolean;
}

function formatDateFr(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function isCardFrozenInProgrammation(card: UserCard): boolean {
  return Boolean(card.locked_in_top5_week);
}

/**
 * Affiche l'exemplaire précis d'une cassette :
 * film, boîtier + multi, 0–3 stickers bonus + paramètres (acteur/réalisateur) + lignes de règle,
 * stickers décoratifs (UPGRADED, DERNIÈRE SÉANCE, Champion du Ciné-Club, étiquette orange avant-sortie),
 * rareté au tirage, provenance « Échangé avec @pseudo » et état gelé en programmation.
 */
export function ExemplarImpactCard({
  card,
  categorie = CATEGORIES.impact,
  action,
  compact = false,
}: ExemplarImpactCardProps) {
  const title = card.short?.clean_title || 'Film';
  const poster = card.short?.poster_path || card.short?.thumbnail_url || null;
  const caseName = card.case_impact?.display_name || 'Standard';
  const caseRule = card.case_impact?.rule_text || '+0 multi';
  const bonusStickers = (card.sticker_impacts || []).filter((st) => !st.is_decorative);
  const decorative = card.decorative_stickers || [];
  const hasUpgradedDeco = decorative.some((d) => d.code === 'upgraded');
  const hasDerniereSeanceDeco = decorative.some((d) => d.code === 'derniere_seance');
  const frozen = isCardFrozenInProgrammation(card);
  const tradedFrom = card.traded_from_username?.replace(/^@/, '') || null;
  const filmStatus = String(card.short?.film_status || '').toUpperCase();
  const isArchived = Boolean(card.is_lost_media || filmStatus === 'ARCHIVED');
  const releaseDateFr = formatDateFr(card.short?.release_date);

  return (
    <Carte
      categorie={categorie}
      action={
        action ?? (
          <Etiquette rarete={card.current_rarity}>{rarityName(card.current_rarity)}</Etiquette>
        )
      }
    >
      <div className={s.carteChoix} style={{ cursor: 'default', border: 'none', padding: 0, background: 'transparent' }}>
        <div className={s.carteChoixPosterWrap}>
          {poster ? (
            <img src={poster} alt={title} className={s.carteChoixPoster} loading="lazy" />
          ) : (
            <span className={s.sceneSousTitre}>VHS</span>
          )}
        </div>
        <div className={s.carteChoixCorps}>
          <div className={s.carteChoixEntete}>
            <span className={s.carteChoixTitre}>{title}</span>
          </div>
          <div className={s.pucesLigne}>
            <Etiquette ton={card.case_tier && card.case_tier > 0 ? 'or' : 'neutre'}>
              Boîtier {caseName}
            </Etiquette>
            {isArchived && <Etiquette ton="danger">ARCHIVED</Etiquette>}
            {filmStatus === 'UPCOMING' && (
              <Etiquette ton="accent">{FR.statuts.UPCOMING}</Etiquette>
            )}
            {frozen && (
              <Etiquette ton="danger">
                <Lock size={10} aria-hidden="true" /> Gelée ({card.locked_in_top5_week})
              </Etiquette>
            )}
          </div>
          <span className={s.sceneSousTitre}>
            {caseRule}
            {card.rarity_at_pull && card.rarity_at_pull !== card.current_rarity
              ? ` · Tirée ${rarityName(card.rarity_at_pull)}`
              : ''}
          </span>
        </div>
      </div>

      {!compact && (
        <>
          {bonusStickers.length > 0 ? (
            bonusStickers.map((st) => (
              <LigneCarte
                key={`${st.code}-${st.actor_name || st.director_name || ''}`}
                libelle={
                  st.actor_name
                    ? `${st.name} · ${st.actor_name}`
                    : st.director_name
                      ? `${st.name} · ${st.director_name}`
                      : st.name
                }
                sousTexte={st.rule_text}
              />
            ))
          ) : (
            <LigneCarte dim libelle="0 sticker bonus sur cet exemplaire" />
          )}

          {card.pulled_before_release && (
            <LigneCarte
              dim
              libelle="Étiquette avant-sortie"
              valeur={releaseDateFr ? `Tirée avant le ${releaseDateFr}` : 'Tirée avant sortie'}
            />
          )}

          {decorative.map((d, idx) => (
            <LigneCarte
              key={`${String(d.code || 'deco')}-${idx}`}
              dim
              libelle="Sticker décoratif"
              valeur={String(d.label || d.code || 'Décoratif')}
            />
          ))}

          {card.is_early_pull && !hasUpgradedDeco && (
            <LigneCarte
              dim
              libelle="Sticker décoratif"
              valeur={`UPGRADED — was ${rarityName(card.rarity_at_pull)}`}
            />
          )}

          {isArchived && !hasDerniereSeanceDeco && card.short?.last_showing_date && (
            <LigneCarte
              dim
              libelle="Sticker décoratif"
              valeur={`DERNIÈRE SÉANCE ${formatDateFr(card.short.last_showing_date)}`}
            />
          )}

          {tradedFrom && (
            <LigneCarte dim libelle="Provenance" valeur={`Échangé avec @${tradedFrom}`} />
          )}

          {frozen && (
            <div className={s.alerteCarte}>
              Cassette gelée dans une programmation verrouillée jusqu’à la publication du Tape Report.
            </div>
          )}
        </>
      )}
    </Carte>
  );
}

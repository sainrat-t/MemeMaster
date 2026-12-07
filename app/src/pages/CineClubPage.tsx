// Lieu village (B3) : Le tableau en liège du hall
import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useCineClub } from '../hooks/useCineClub';
import { useSemaine } from '../hooks/useSemaine';
import { CATEGORIES, FR } from '../i18n/fr';
import { REPLIQUES } from '../i18n/repliques';
import { sound } from '../poc/sound.js';
import {
  Avatar,
  Carte,
  Etiquette,
  Feuille,
  LieuScreen,
  LigneCarte,
  PlaceSalle,
  Replique,
  Segment,
} from '../ui';
import s from './V0Screens.module.css';

type OngletTableau = 'cine-club' | 'box-office' | 'hall-of-fame';

/**
 * En v0, l'onglet CINÉMA s'ouvre directement sur le tableau du Ciné-Club
 * (le hall, Décorer, la visite et Mon villageois arrivent après la v0 — M§22.2).
 */
export function CineClubPage() {
  const club = useCineClub();
  const semaine = useSemaine();
  const [onglet, setOnglet] = useState<OngletTableau>('cine-club');
  const [adversaireOuvert, setAdversaireOuvert] = useState(false);

  const duel = club.duel;

  return (
    <LieuScreen
      scene={
        <div className={s.bandeauSceneVideotheque} data-moment={semaine.moment}>
          <div>
            <span className={s.sceneTitre}>{club.data?.club_name || 'CINÉ-CLUB'}</span>
            <div className={s.sceneSousTitre}>
              {club.data
                ? `${club.data.season_name} · Semaine ${club.data.season_week}/${club.data.season_total_weeks}`
                : 'Saison en cours'}
            </div>
          </div>
          {club.data && <Etiquette ton="accent">{club.data.members_count} membres</Etiquette>}
        </div>
      }
      panneau={
        <>
          <Segment
            ariaLabel="Tableau du Ciné-Club"
            valeur={onglet}
            options={[
              { value: 'cine-club', label: FR.segments.cineClub },
              { value: 'box-office', label: FR.segments.boxOffice },
              { value: 'hall-of-fame', label: FR.segments.hallOfFame },
            ]}
            onChange={setOnglet}
          />

          {club.chargement ? (
            <div className={s.centreVide}>Chargement du tableau…</div>
          ) : onglet === 'cine-club' ? (
            <>
              {duel && (
                <Carte
                  categorie={`${CATEGORIES.duel} · SEMAINE ${duel.season_week}/${duel.season_total_weeks}`}
                  action={
                    duel.outcome === 'win' ? (
                      <Etiquette ton="succes">{FR.duel.victoire}</Etiquette>
                    ) : duel.outcome === 'draw' ? (
                      <Etiquette ton="or">{FR.duel.nul}</Etiquette>
                    ) : duel.outcome === 'loss' ? (
                      <Etiquette ton="danger">{FR.duel.defaite}</Etiquette>
                    ) : (
                      <Etiquette ton="neutre">En cours</Etiquette>
                    )
                  }
                >
                  <div className={s.duelFace}>
                    <div className={s.duelJoueur}>
                      <Avatar playerId="me" pseudo="Toi" taille="md" />
                      <span className={s.duelPseudo}>Toi</span>
                      {duel.my_score != null && (
                        <span className={s.duelScore}>{duel.my_score.toLocaleString('fr-FR')}</span>
                      )}
                    </div>

                    <Etiquette ton="or">VS</Etiquette>

                    <div className={s.duelJoueur}>
                      <Avatar playerId={duel.opponent_player_id} pseudo={duel.opponent_handle} taille="md" />
                      <span className={s.duelPseudo}>@{duel.opponent_handle}</span>
                      {duel.opponent_score != null && (
                        <span className={s.duelScore}>{duel.opponent_score.toLocaleString('fr-FR')}</span>
                      )}
                    </div>
                  </div>

                  <LigneCarte
                    dim
                    libelle={`${FR.tapeReportPrefix} ${semaine.libelleTapeReport}`}
                  />

                  <button
                    type="button"
                    className={`${s.ligneAction} ${s.ligneActionBouton}`}
                    disabled={!duel.fog_lifted}
                    onClick={() => {
                      sound.click(1.0);
                      setAdversaireOuvert(true);
                    }}
                  >
                    <span>
                      {duel.fog_lifted
                        ? `${FR.duel.saProgrammation} (@${duel.opponent_handle})`
                        : FR.duel.cacheJusqua}
                    </span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </Carte>
              )}

              <Carte categorie={`${CATEGORIES.classement} · ${club.data?.club_name || 'CINÉ-CLUB'}`}>
                {club.classement.map((row) => (
                  <div
                    key={row.player_id}
                    className={`${s.rangLigne}${row.is_me ? ` ${s.rangLigneMoi}` : ''}`}
                  >
                    <div className={s.rangGauche}>
                      <span className={s.rangNumero}>{row.rank}.</span>
                      <Avatar playerId={row.player_id} pseudo={row.handle} taille="sm" />
                      <span>
                        <strong>{row.is_me ? 'Toi' : `@${row.handle}`}</strong>
                        <small style={{ display: 'block', opacity: 0.72, fontSize: '11px' }}>
                          {row.cumulative_score.toLocaleString('fr-FR')} pts cumulés
                        </small>
                      </span>
                    </div>
                    <Etiquette ton={row.is_me ? 'accent' : 'neutre'}>{row.points} pts</Etiquette>
                  </div>
                ))}
              </Carte>

              <Replique
                qui={REPLIQUES.cineClubAccueil.qui}
                texte={REPLIQUES.cineClubAccueil.texte}
              />
            </>
          ) : onglet === 'box-office' ? (
            <>
              <Carte
                categorie="BOX-OFFICE HEBDO"
                action={
                  club.boxOffice?.my_percentile != null ? (
                    <Etiquette ton="or">Top {club.boxOffice.my_percentile} %</Etiquette>
                  ) : null
                }
              >
                <LigneCarte
                  libelle="Ton dernier score"
                  valeur={
                    club.boxOffice?.my_score != null
                      ? `${club.boxOffice.my_score.toLocaleString('fr-FR')} pts`
                      : '—'
                  }
                />
                {club.boxOffice?.my_rank != null && (
                  <LigneCarte
                    dim
                    libelle="Position hebdomadaire"
                    valeur={`#${club.boxOffice.my_rank} / ${club.boxOffice.active_players_count}`}
                  />
                )}
              </Carte>

              <Carte categorie="PALIERS EN PERCENTILES">
                {(club.boxOffice?.tiers || []).map((tier) => (
                  <LigneCarte
                    key={tier.label}
                    libelle={tier.label}
                    valeur={`≥ ${tier.min_score.toLocaleString('fr-FR')} pts`}
                  />
                ))}
              </Carte>

              <Replique
                qui="staff"
                texte="Remis à zéro chaque mercredi au Tape Report. Récompenses cosmétiques uniquement, jamais de packs ni de Bobines au rang."
              />
            </>
          ) : (
            <>
              {club.hallOfFame.map((entry) => (
                <Carte
                  key={entry.category}
                  categorie={entry.category_label}
                  action={<Etiquette ton="or">{entry.score_label}</Etiquette>}
                >
                  <LigneCarte
                    libelle={`@${entry.handle}`}
                    sousTexte={`${entry.subtitle} · ${entry.detail}`}
                  />
                </Carte>
              ))}
            </>
          )}

          <Feuille
            ouverte={adversaireOuvert}
            titre={duel ? `${FR.duel.saProgrammation} · @${duel.opponent_handle}` : FR.duel.saProgrammation}
            onFermer={() => setAdversaireOuvert(false)}
          >
            <div className={s.grille5}>
              {(duel?.opponent_rooms || []).map((room) => (
                <PlaceSalle
                  key={room.room_number}
                  salle={room.room_number}
                  etat="verrouillee"
                  film={{
                    title: room.title,
                    posterPath: room.poster_path,
                    rarity: room.rarity,
                    caseDisplayName: room.case_display_name,
                  }}
                />
              ))}
            </div>
          </Feuille>
        </>
      }
    />
  );
}

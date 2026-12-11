// Lieu village (B3) : Le tableau en liège du hall
import React, { useEffect, useState } from 'react';
import { ChevronRight, Copy, Plus, Trophy, UserPlus, Users } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useCineClub } from '../hooks/useCineClub';
import { useSemaine } from '../hooks/useSemaine';
import { CATEGORIES, FR } from '../i18n/fr';
import { REPLIQUES } from '../i18n/repliques';
import { sound } from '../poc/sound.js';
import {
  Avatar,
  Bouton,
  Carte,
  Etiquette,
  Feuille,
  LieuScreen,
  LigneCarte,
  PlaceSalle,
  Replique,
  Segment,
  Toast,
} from '../ui';
import s from './V0Screens.module.css';

type OngletTableau = 'cine-club' | 'box-office' | 'hall-of-fame';

/**
 * Onglet CINÉMA (v0) — Tableau du Ciné-Club :
 *   - Ligue privée entre amis au cumul (6 meilleures semaines sur 8, arbitrage 07/12)
 *   - Création & adhésion par code/lien d'invitation (4–20 membres)
 *   - Programmation des membres consultable dès mardi 17h01 (masquée avant)
 *   - Box-Office Hebdo en percentiles (excluant les reconduites auto)
 *   - Hall of Fame hebdo (Box-Office King · Meilleur Coup Indé · Plus Gros Braquage)
 */
export function CineClubPage() {
  const { inviteCode: routeInviteCode } = useParams<{ inviteCode?: string }>();
  const navigate = useNavigate();
  const club = useCineClub(routeInviteCode);
  const semaine = useSemaine();

  const [onglet, setOnglet] = useState<OngletTableau>('cine-club');
  const [creerOuvert, setCreerOuvert] = useState(false);
  const [rejoindreOuvert, setRejoindreOuvert] = useState(Boolean(routeInviteCode));
  const [nomClub, setNomClub] = useState('');
  const [codeInvite, setCodeInvite] = useState((routeInviteCode || '').toUpperCase());
  const [membreSelectionne, setMembreSelectionne] = useState<{
    player_id: string;
    handle: string;
  } | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    if (routeInviteCode) {
      setCodeInvite(routeInviteCode.toUpperCase());
      setRejoindreOuvert(true);
    }
  }, [routeInviteCode]);

  const afficherToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2600);
  };

  const copierLienInvitation = async () => {
    if (!club.data?.invite_code) return;
    const url = `${window.location.origin}/cinema/rejoindre/${club.data.invite_code}`;
    try {
      await navigator.clipboard.writeText(url);
      sound.click(1.06);
      afficherToast(FR.cineClub.lienCopie);
    } catch {
      afficherToast(`Code : ${club.data.invite_code}`);
    }
  };

  const handleCreer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nomClub.trim().length < 2) return;
    try {
      await club.creerClub(nomClub);
      sound.click(1.08);
      setNomClub('');
      setCreerOuvert(false);
      afficherToast('Ciné-Club créé ! Partage le lien à tes amis.');
    } catch {
      // erreur affichée via club.erreur
    }
  };

  const handleRejoindre = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = codeInvite.trim().toUpperCase();
    if (clean.length < 4) return;
    try {
      await club.rejoindreClub(clean);
      sound.click(1.08);
      setRejoindreOuvert(false);
      setCodeInvite('');
      if (routeInviteCode) {
        navigate('/cinema', { replace: true });
      }
      afficherToast('Bienvenue dans le Ciné-Club !');
    } catch {
      // erreur affichée via club.erreur
    }
  };

  const ouvrirMembre = (playerId: string, handle: string) => {
    sound.click(1.0);
    setMembreSelectionne({ player_id: playerId, handle });
    void club.consulterProgrammationMembre(playerId);
  };

  const fermerMembre = () => {
    setMembreSelectionne(null);
    club.fermerProgrammationMembre();
  };

  const minMembres = club.data?.min_members ?? 4;
  const maxMembres = club.data?.max_members ?? 20;
  const bestN = club.data?.best_weeks_count ?? 6;
  const totalWeeks = club.data?.season_total_weeks ?? 8;

  const statutSaisonBadge =
    club.data?.season_status === 'completed' ? (
      <Etiquette ton="or">{FR.cineClub.saisonTerminee}</Etiquette>
    ) : club.data?.season_status === 'recruiting' ? (
      <Etiquette ton="accent">{FR.cineClub.inscriptionsOuvertes}</Etiquette>
    ) : (
      <Etiquette ton="succes">{FR.cineClub.saisonEnCours}</Etiquette>
    );

  return (
    <LieuScreen
      scene={
        <div className={s.bandeauSceneVideotheque} data-moment={semaine.moment}>
          <div>
            <span className={s.sceneTitre}>
              {club.hasClub && club.data?.club_name ? club.data.club_name : 'CINÉ-CLUB'}
            </span>
            <div className={s.sceneSousTitre}>
              {club.hasClub && club.data
                ? club.data.season_status === 'recruiting'
                  ? `${club.data.season_name || 'Saison 1'} · ${club.data.members_count}/${minMembres} min pour démarrer`
                  : `${club.data.season_name || 'Saison 1'} · Semaine ${club.data.season_week}/${totalWeeks}`
                : `Ligue privée entre amis (${minMembres}–${maxMembres} membres)`}
            </div>
          </div>
          {club.hasClub && club.data ? (
            <Etiquette ton="accent">
              <Users size={11} aria-hidden="true" /> {club.data.members_count}/{maxMembres}
            </Etiquette>
          ) : null}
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

          <Toast message={toastMsg} />

          {club.erreur && <div className={s.alerteCarte}>{club.erreur}</div>}

          {club.chargement ? (
            <div className={s.centreVide}>Chargement du tableau…</div>
          ) : onglet === 'cine-club' ? (
            !club.hasClub ? (
              <>
                <Replique
                  qui={REPLIQUES.cineClubVide.qui}
                  expression={REPLIQUES.cineClubVide.expression}
                  texte={REPLIQUES.cineClubVide.texte}
                />

                <Carte categorie="LIGUE PRIVÉE ENTRE AMIS">
                  <LigneCarte
                    libelle="Format de saison"
                    valeur={`${bestN} meilleures sem. / ${totalWeeks}`}
                  />
                  <LigneCarte
                    dim
                    libelle="Taille du club"
                    valeur={`${minMembres} à ${maxMembres} amis`}
                  />
                  <LigneCarte
                    dim
                    libelle="Brouillard levé"
                    valeur="Mardi 17h01"
                  />
                  <LigneCarte
                    dim
                    libelle="Récompense de saison"
                    valeur={FR.cineClub.champion}
                  />
                </Carte>

                <div className={s.grille2}>
                  <Bouton
                    variante="principal"
                    plein
                    onClick={() => {
                      sound.click(1.04);
                      setCreerOuvert(true);
                    }}
                  >
                    <Plus size={15} aria-hidden="true" /> {FR.cineClub.creer}
                  </Bouton>
                  <Bouton
                    variante="secondaire"
                    plein
                    onClick={() => {
                      sound.click(1.0);
                      setRejoindreOuvert(true);
                    }}
                  >
                    <UserPlus size={15} aria-hidden="true" /> Rejoindre
                  </Bouton>
                </div>
              </>
            ) : (
              <>
                {club.clubs.length > 1 && (
                  <div className={s.pucesLigne}>
                    {club.clubs.map((c) => (
                      <button
                        key={c.club_id}
                        type="button"
                        className={`${s.filtrePuce}${
                          c.club_id === club.data?.club_id ? ` ${s.filtrePuceActif}` : ''
                        }`}
                        onClick={() => {
                          sound.click(1.0);
                          void club.selectionnerClub(c.club_id);
                        }}
                      >
                        {c.club_name}
                      </button>
                    ))}
                  </div>
                )}

                <Carte
                  categorie={`${club.data?.season_name || 'SAISON 1'} · CUMUL ${bestN}/${totalWeeks}`}
                  action={statutSaisonBadge}
                >
                  <LigneCarte
                    libelle="Code d'invitation"
                    valeur={<strong>{club.data?.invite_code || '—'}</strong>}
                    sousTexte={
                      club.data?.registrations_open
                        ? `Inscriptions ouvertes jusqu'au verrouillage S1 (${minMembres}–${maxMembres} amis)`
                        : 'Inscriptions closes pour cette saison'
                    }
                  />
                  <LigneCarte
                    dim
                    libelle={`${FR.tapeReportPrefix} ${semaine.libelleTapeReport}`}
                    valeur={club.fogLifted ? 'Programmations visibles' : FR.duel.cacheJusqua}
                  />
                  <div className={s.pucesLigne}>
                    {club.data?.invite_code && (
                      <Bouton variante="secondaire" compact onClick={copierLienInvitation}>
                        <Copy size={13} aria-hidden="true" /> {FR.cineClub.copierLien}
                      </Bouton>
                    )}
                    <Bouton
                      variante="fantome"
                      compact
                      onClick={() => {
                        sound.click(1.0);
                        setCreerOuvert(true);
                      }}
                    >
                      <Plus size={13} aria-hidden="true" /> Créer
                    </Bouton>
                    <Bouton
                      variante="fantome"
                      compact
                      onClick={() => {
                        sound.click(1.0);
                        setRejoindreOuvert(true);
                      }}
                    >
                      <UserPlus size={13} aria-hidden="true" /> Rejoindre
                    </Bouton>
                  </div>
                </Carte>

                <Carte
                  categorie={`${CATEGORIES.classement} · ${club.data?.club_name || 'CINÉ-CLUB'}`}
                  action={<Etiquette ton="or">Top {bestN}/{totalWeeks}</Etiquette>}
                >
                  {club.classement.map((row) => (
                    <button
                      key={row.player_id}
                      type="button"
                      className={`${s.rangLigne} ${s.ligneActionBouton}${
                        row.is_me ? ` ${s.rangLigneMoi}` : ''
                      }`}
                      onClick={() => ouvrirMembre(row.player_id, row.is_me ? 'Toi' : row.handle)}
                    >
                      <div className={s.rangGauche}>
                        <span className={s.rangNumero}>{row.rank}.</span>
                        <Avatar
                          playerId={row.player_id}
                          pseudo={row.handle}
                          avatar={row.avatar ?? null}
                          taille="sm"
                        />
                        <span>
                          <strong>
                            {row.is_me ? 'Toi' : `@${row.handle}`}
                            {row.is_champion ? ' 🏆' : ''}
                          </strong>
                          <small className={s.sceneSousTitre} style={{ display: 'block' }}>
                            {row.weeks_played > 0
                              ? `${row.weeks_played} sem. · cumul brut ${row.cumulative_score.toLocaleString('fr-FR')} pts`
                              : club.fogLifted
                                ? FR.cineClub.voirProgrammation
                                : FR.duel.cacheJusqua}
                          </small>
                        </span>
                      </div>
                      <div className={s.ligneActionDroite}>
                        <Etiquette ton={row.is_me ? 'accent' : 'neutre'}>
                          {row.best_n_score.toLocaleString('fr-FR')} pts
                        </Etiquette>
                        <ChevronRight size={15} aria-hidden="true" />
                      </div>
                    </button>
                  ))}
                </Carte>

                <Replique
                  qui={REPLIQUES.cineClubAccueil.qui}
                  expression={REPLIQUES.cineClubAccueil.expression}
                  texte={REPLIQUES.cineClubAccueil.texte}
                />
              </>
            )
          ) : onglet === 'box-office' ? (
            <>
              <Carte
                categorie="BOX-OFFICE HEBDO"
                action={
                  club.boxOffice?.my_tier_label ? (
                    <Etiquette ton="or">{club.boxOffice.my_tier_label}</Etiquette>
                  ) : club.boxOffice?.my_percentile != null ? (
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
                {club.boxOffice?.is_auto_renewed ? (
                  <div className={s.alerteCarte}>
                    Ta programmation était reconduite automatiquement : elle compte dans ton Ciné-Club mais n’entre pas dans les percentiles du Box-Office Hebdo.
                  </div>
                ) : (
                  club.boxOffice?.my_rank != null && (
                    <LigneCarte
                      dim
                      libelle="Position hebdomadaire"
                      valeur={`#${club.boxOffice.my_rank} / ${club.boxOffice.active_players_count}`}
                    />
                  )
                )}
              </Carte>

              <Carte categorie="PALIERS EN PERCENTILES">
                {(club.boxOffice?.tiers || []).map((tier) => (
                  <LigneCarte
                    key={tier.label}
                    libelle={tier.label}
                    valeur={
                      tier.min_score > 0
                        ? `≥ ${tier.min_score.toLocaleString('fr-FR')} pts`
                        : 'En attente du Tape Report'
                    }
                  />
                ))}
              </Carte>

              <Replique
                qui="boby"
                expression="calcul"
                texte="Remis à zéro chaque mercredi au Tape Report. Récompenses cosmétiques uniquement, jamais de packs ni de Bobines au rang."
              />
            </>
          ) : (
            <>
              {club.hallOfFame.length === 0 ? (
                <Replique
                  qui="staff"
                  texte="Le Hall of Fame hebdomadaire s'allume dès la publication du prochain Tape Report."
                />
              ) : (
                club.hallOfFame.map((entry) => (
                  <Carte
                    key={entry.category}
                    categorie={entry.category_label}
                    action={
                      <Etiquette ton="or">
                        <Trophy size={11} aria-hidden="true" /> {entry.score_label}
                      </Etiquette>
                    }
                  >
                    <LigneCarte
                      libelle={`@${entry.handle}`}
                      sousTexte={`${entry.subtitle} · ${entry.detail}`}
                    />
                  </Carte>
                ))
              )}
            </>
          )}

          {/* Feuille : Programmation d'un membre du Ciné-Club (levée du brouillard mardi 17h01) */}
          <Feuille
            ouverte={Boolean(membreSelectionne)}
            titre={
              membreSelectionne
                ? `${FR.duel.saProgrammation} · ${
                    membreSelectionne.handle === 'Toi' ? 'Toi' : `@${membreSelectionne.handle}`
                  }`
                : FR.duel.saProgrammation
            }
            onFermer={fermerMembre}
          >
            {club.membreChargement ? (
              <div className={s.centreVide}>Chargement de la programmation…</div>
            ) : club.membreErreur ? (
              <div className={s.alerteCarte}>{club.membreErreur}</div>
            ) : club.membreLineup && club.membreLineup.rooms.length > 0 ? (
              <>
                <div className={s.grille5}>
                  {club.membreLineup.rooms.map((room) => (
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
                <LigneCarte
                  dim
                  libelle={FR.aucunChiffreAvantReport}
                  valeur={club.membreLineup.week_key}
                />
              </>
            ) : (
              <div className={s.centreVide}>Aucune programmation verrouillée cette semaine.</div>
            )}
          </Feuille>

          {/* Feuille : Créer un Ciné-Club */}
          <Feuille
            ouverte={creerOuvert}
            titre={FR.cineClub.creer}
            onFermer={() => setCreerOuvert(false)}
          >
            <form onSubmit={handleCreer} className={s.listeChoix}>
              <label className={s.kpiLabel} htmlFor="cineclub-nom">
                Nom du Ciné-Club
              </label>
              <input
                id="cineclub-nom"
                type="text"
                className={s.rechercheChamp}
                placeholder="Ex. Les Projos du 11e"
                minLength={2}
                maxLength={64}
                required
                value={nomClub}
                onChange={(e) => setNomClub(e.target.value)}
              />
              <LigneCarte
                dim
                libelle="Saison de 8 semaines · 6 meilleures retenues"
                valeur={`${minMembres}–${maxMembres} amis`}
              />
              <Bouton
                type="submit"
                variante="principal"
                plein
                disabled={club.actionEnCours || nomClub.trim().length < 2}
              >
                {club.actionEnCours ? 'Création…' : FR.cineClub.creer}
              </Bouton>
            </form>
          </Feuille>

          {/* Feuille : Rejoindre un Ciné-Club par code ou lien */}
          <Feuille
            ouverte={rejoindreOuvert}
            titre={FR.cineClub.rejoindre}
            onFermer={() => {
              setRejoindreOuvert(false);
              if (routeInviteCode) navigate('/cinema', { replace: true });
            }}
          >
            <form onSubmit={handleRejoindre} className={s.listeChoix}>
              <label className={s.kpiLabel} htmlFor="cineclub-code">
                Code d'invitation
              </label>
              <input
                id="cineclub-code"
                type="text"
                className={s.rechercheChamp}
                placeholder="EX. AB12CD34"
                minLength={4}
                maxLength={16}
                required
                value={codeInvite}
                onChange={(e) => setCodeInvite(e.target.value.toUpperCase())}
                onBlur={() => {
                  if (codeInvite.trim().length >= 4) {
                    void club.chargerInvitation(codeInvite);
                  }
                }}
              />

              {club.inviteChargement && (
                <div className={s.centreVide}>Vérification du lien d'invitation…</div>
              )}
              {club.inviteErreur && <div className={s.alerteCarte}>{club.inviteErreur}</div>}
              {club.invitePreview && (
                <Carte
                  categorie={club.invitePreview.club_name}
                  action={
                    <Etiquette ton={club.invitePreview.registrations_open ? 'succes' : 'danger'}>
                      {club.invitePreview.members_count}/{club.invitePreview.max_members}
                    </Etiquette>
                  }
                >
                  <LigneCarte
                    libelle={`Fondé par @${club.invitePreview.owner_handle}`}
                    valeur={club.invitePreview.season_name}
                  />
                  {!club.invitePreview.registrations_open && (
                    <div className={s.alerteCarte}>
                      Inscriptions closes pour cette saison ou club complet.
                    </div>
                  )}
                </Carte>
              )}

              <Bouton
                type="submit"
                variante="principal"
                plein
                disabled={
                  club.actionEnCours ||
                  codeInvite.trim().length < 4 ||
                  (club.invitePreview != null && !club.invitePreview.registrations_open)
                }
              >
                {club.actionEnCours ? 'Adhésion…' : 'Rejoindre ce Ciné-Club'}
              </Bouton>
            </form>
          </Feuille>
        </>
      }
    />
  );
}

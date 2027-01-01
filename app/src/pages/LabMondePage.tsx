// Labo du monde explorable : même scène que La Place, avec des données factices (?moment=jour|soir|nuit, ?canne=1 pour pêcher, ?tampon=1 pour trier, ?casque=1 pour projeter, ?sieste=1 ou 0 pour que Joseph dorme ou non, avec ?canne=1, ?cinema=grand pour l'ancien grand cinéma, ?boby=1 pour le croiser comme la première fois, ?tuto=1 pour la première visite, ou ?tuto=programme, collection, telephone pour la prendre en route, ?tuto=film pour le film d'Erickson).
import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Peche } from '../hooks/usePeche';
import type { Cabine } from '../hooks/useCabine';
import type { AtelierSource } from '../components/cabine/AtelierEmile';
import type { CraftCardResult, CraftFilmOption } from '../api/types';
import type { Poste } from '../hooks/usePoste';
import type { Rencontres } from '../hooks/useRencontres';
import { RENCONTRES, type RencontreId } from '../monde/rencontres';
import * as reglesCabine from '../components/cabine/regles';
import { PAIE_DEFAUT, bobinesPour, niveauPour } from '../components/poste/regles';
import type { MomentDuJour } from '../domain/semaine';
import { libelleAction } from '../monde/libelles';
import { VisiteCinema } from '../components/ui/onboarding/VisiteCinema';
import type { EtapeAccueil } from '../monde/accueil';
import { SeanceErickson } from '../monde/SeanceErickson';
import { MondeStage } from '../monde/MondeStage';
import type { FilmSalle, Gagnant, Personnage } from '../monde/types';
import { BoutonTelephone, PhoneNavProvider, Telephone, usePhoneNav } from '../ui';

const TITRES = ['La Dernière Bobine', null, 'Minuit au Palace', 'Le Groom', null];
const OFFRES = ['Le Phare', 'Minuit au Palace', 'Ruy Blas'].map((titre) => ({ titre, url: null }));
const POST_ITS = [
  { x: 260, y: 250, tilt: -5, paper: 0, message: 'Qui a vu Le Phare ?' },
  { x: 420, y: 330, tilt: 4, paper: 2, message: 'Moi ! Trois fois.' },
  { x: 900, y: 480, tilt: 7, paper: 1, message: 'Séance mercredi, je ramène le popcorn' },
  { x: 1280, y: 700, tilt: -3, paper: 13, message: 'Bravo Tom' },
];
const AMIS: Personnage[] = [
  { id: 'lea', nom: '@lea', avatar: { espece: 'chat', fourrure: 1, tenue: 'confiseur', chapeau: 'beret' } },
  { id: 'tom', nom: '@tom', avatar: { espece: 'ours', fourrure: 0, tenue: 'projectionniste', chapeau: 'casquette' } },
];

const INVITE: Gagnant = { id: 'lea', avatar: { espece: 'chat', fourrure: 1, tenue: 'confiseur', chapeau: 'beret' } };

/** La pêche sans serveur : la canne vient de Joseph, ou tout de suite avec ?canne=1. */
function usePecheFactice(canneDeja: boolean): Peche {
  const [canne, setCanne] = useState(canneDeja);
  const [vers, setVers] = useState(3);
  return useMemo(
    () => ({
      canne, vers, versParJour: 3,
      recevoir: async () => setCanne(true),
      lancer: async () => {
        setVers((n) => n - 1);
        return { id: 'labo', rares: [] };
      },
      finir: async (_, { espece }) => espece && { espece, cm: Math.round((espece.cm[0] + espece.cm[1]) / 2), premiere: true, record: true, bobines: 5 * (1 + espece.niveau), solde: 1240 + 5 * (1 + espece.niveau) },
    }),
    [canne, vers],
  );
}

/** Le tri de la Poste sans serveur, pour essayer dans `/lab/monde`. */
function usePosteFactice(tamponDeja: boolean): Poste {
  const [tampon, setTampon] = useState(tamponDeja);
  const [tournees, setTournees] = useState(3);
  return useMemo(
    () => ({
      tampon,
      recevoir: async () => setTampon(true),
      tournees,
      tourneesParJour: 3,
      paie: PAIE_DEFAUT,
      lancer: async () => {
        setTournees((n) => Math.max(0, n - 1));
        return { id: 'labo', graine: Math.floor(Math.random() * 2 ** 31) };
      },
      finir: async (_, f) => {
        const bobines = bobinesPour(f.sorted_count);
        return {
          colis: f.sorted_count,
          erreurs: f.errors_count,
          combo: f.best_combo,
          niveau: niveauPour(f.sorted_count) + 1,
          bobines,
          solde: 1240 + bobines,
          record: f.sorted_count > 0,
          meilleur: f.sorted_count,
        };
      },
    }),
    [tampon, tournees],
  );
}

/** La cabine d'Émile sans serveur, pour essayer dans `/lab/monde`. */
function useCabineFactice(casqueDeja: boolean): Cabine {
  const [casque, setCasque] = useState(casqueDeja);
  const [seances, setSeances] = useState(3);
  return useMemo(
    () => ({
      casque,
      recevoir: async () => setCasque(true),
      seances,
      seancesParJour: 3,
      paie: reglesCabine.PAIE_DEFAUT,
      lancer: async () => {
        setSeances((n) => Math.max(0, n - 1));
        return { id: 'labo', graine: Math.floor(Math.random() * 2 ** 31) };
      },
      finir: async (_, f) => {
        const bobines = reglesCabine.bobinesPour(f.reussis, f.notes, f.finie);
        return {
          finie: f.finie,
          niveau: reglesCabine.niveauAtteint(f.reussis),
          precision: Math.round(reglesCabine.precision(f.notes) * 100),
          serie: f.serie,
          bobines,
          solde: 1240 + bobines,
          record: bobines > 0,
          avecElle: 3 - seances,
        };
      },
    }),
    [casque, seances],
  );
}

const FILMS_ATELIER_LABO: CraftFilmOption[] = [
  { film_id: 'lab-1', video_id: 'lab-1', title: 'Le Petit Matin', current_rarity: 'common', status: 'IN_THEATERS', cost_shards: 100, owned: false },
  { film_id: 'lab-2', video_id: 'lab-2', title: 'Les Voisins du 4e', current_rarity: 'uncommon', status: 'UPCOMING', cost_shards: 200, owned: false },
  { film_id: 'lab-3', video_id: 'lab-3', title: 'Minuit au Palace', current_rarity: 'rare', status: 'IN_THEATERS', cost_shards: 400, owned: true },
  { film_id: 'lab-4', video_id: 'lab-4', title: 'La Dernière Bobine', current_rarity: 'epic', status: 'IN_THEATERS', cost_shards: 750, owned: false },
  { film_id: 'lab-5', video_id: 'lab-5', title: 'Le Phare du Bout du Monde', current_rarity: 'legendary', status: 'IN_THEATERS', cost_shards: 1500, owned: false },
  { film_id: 'lab-6', video_id: 'lab-6', title: 'Ruy Blas : Le Retour', current_rarity: 'mythic', status: 'UPCOMING', cost_shards: 3000, owned: false },
  { film_id: 'lab-7', video_id: 'lab-7', title: 'Odyssée 35 mm', current_rarity: 'iconic', status: 'IN_THEATERS', cost_shards: 5000, owned: false },
];

function useAtelierFactice(): AtelierSource {
  const [solde, setSolde] = useState(6500);
  const [possedes, setPossedes] = useState<Set<string>>(() => new Set(['lab-3']));
  return useMemo(
    () => ({
      charger: async () => ({
        can_craft_today: true,
        has_met_emile: true,
        daily_limit: null,
        cost_multiplier: 0,
        allowed_rarities: ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'iconic'],
        costs_by_rarity: { common: 100, uncommon: 200, rare: 400, epic: 750, legendary: 1500, mythic: 3000, iconic: 5000 },
        shards_balance: solde,
        films: FILMS_ATELIER_LABO.map((f) => ({ ...f, owned: possedes.has(f.film_id) })),
      }),
      fabriquer: async (filmId: string) => {
        const film = FILMS_ATELIER_LABO.find((f) => f.film_id === filmId) ?? FILMS_ATELIER_LABO[0];
        const nouveauSolde = Math.max(0, solde - film.cost_shards);
        setSolde(nouveauSolde);
        setPossedes((prev) => new Set(prev).add(film.film_id));
        return {
          cost_shards: film.cost_shards,
          new_shards_balance: nouveauSolde,
          card: {
            id: `lab-card-${Date.now()}`,
            video_id: film.video_id,
            rarity_at_pull: film.current_rarity,
            current_rarity: film.current_rarity,
            is_early_pull: false,
            is_lost_media: false,
            holo_variant: 'none',
            stickers: [],
            edition_id: null,
            edition_name: null,
            serial_number: null,
            edition_max_supply: null,
            locked_by_trade_id: null,
            decorative_stickers: [{ code: 'sub_badger', label: 'Sticker promo SubBadger™' }],
            pulled_before_release: false,
            acquisition_source: 'craft',
            is_recycled: false,
            pulled_at: new Date().toISOString(),
            recycle_value_shards: 25,
            short: {
              video_id: film.video_id,
              channel_id: null,
              channel_title: 'Atelier d’Émile',
              clean_title: film.title,
              theme: 'drama',
              status: film.status ?? 'IN_THEATERS',
              current_rarity: film.current_rarity,
              view_count: 0,
              like_count: 0,
              comment_count: 0,
              engagement_rate: 0,
              duration_sec: 5400,
              published_at: null,
              embed_url: '',
              thumbnail_url: '',
            },
          },
        } satisfies CraftCardResult;
      },
    }),
    [solde, possedes],
  );
}

/** Les rencontres avec Boby, oubliées à chaque rechargement. */
function useRencontresFactices(actif: boolean, club: boolean): Rencontres {
  const [reste, setReste] = useState<readonly RencontreId[]>(actif ? RENCONTRES : []);
  return useMemo(() => ({ reste, club, faire: (id) => setReste((l) => l.filter((r) => r !== id)) }), [reste, club]);
}

const ETAPES: readonly EtapeAccueil[] = ['boite', 'programme', 'collection', 'telephone'];

/** La première visite sans compte : le pack, l'ordinateur et le carton passent aussitôt à la suite. */
function LabVisite({ depart }: { depart: EtapeAccueil }) {
  const [q] = useSearchParams();
  const [etape, setEtape] = useState<EtapeAccueil>(depart);
  const film = { titre: TITRES[0]!, salle: 1 };
  const films = useMemo<FilmSalle[]>(
    () => [1, 2, 3, 4, 5].map((salle) => ({ salle, titre: salle === 1 && ETAPES.indexOf(etape) > 1 ? TITRES[0] : null, url: null })),
    [etape],
  );
  return (
    <div style={{ position: 'fixed', inset: 0 }}>
      <VisiteCinema
        cle="labo"
        accueil={{ etape, film, verrou: 'dimanche, 20 h', packs: 4, fini: () => window.location.assign('/lab/monde') }}
        avatar={null}
        pseudo="labo"
        moment="jour"
        films={films}
        mouvementReduit={q.has('fixe')}
        onOuvrirPack={() => setEtape('programme')}
        onOrdinateur={() => setEtape('collection')}
        onCassettes={() => setEtape('telephone')}
      />
    </div>
  );
}

function LabMondeContent() {
  const [q] = useSearchParams();
  const m = q.get('moment');
  const moment: MomentDuJour = m === 'soir' || m === 'nuit' ? m : 'jour';
  const films = useMemo<FilmSalle[]>(() => TITRES.map((titre, i) => ({ salle: i + 1, titre, url: null })), []);
  const vides = useMemo<FilmSalle[]>(() => [1, 2, 3, 4, 5].map((salle) => ({ salle, titre: null, url: null })), []);
  const { isOpen, closePhone, launchApp } = usePhoneNav();
  const peche = usePecheFactice(q.has('canne'));
  const poste = usePosteFactice(q.has('tampon'));
  const cabine = useCabineFactice(q.has('casque'));
  const atelier = useAtelierFactice();
  const rencontres = useRencontresFactices(q.has('boby'), q.get('boby') === 'club');

  return (
    <div style={{ position: 'fixed', inset: 0 }}>
      <MondeStage
        moment={moment}
        avatar={null}
        pseudo="Thibaut"
        enCours={vides}
        prochaines={films}
        amis={AMIS}
        offres={OFFRES}
        postIts={POST_ITS}
        gagnant={q.has('neige') ? null : INVITE}
        mouvementReduit={false}
        cinema={q.get('cinema') === 'grand' ? 'grand' : undefined}
        sieste={q.has('sieste') ? q.get('sieste') !== '0' : undefined}
        libelle={(id) =>
          libelleAction(id, { packsPrets: 2, sallesRemplies: 3, semaineVerrouillee: false, aLaffiche: false, nonLus: 1, offres: OFFRES.length, vers: peche.vers, tournees: poste.tournees, tampon: poste.tampon, seances: cabine.seances, casque: cabine.casque })
        }
        rencontres={rencontres}
        peche={peche}
        poste={poste}
        cabine={cabine}
        atelier={atelier}
        onRegistrePoste={() => console.info('[labo] registre de la Poste')}
        onCarnetCabine={() => console.info('[labo] carnet de cabine')}
        onAction={(id) => console.info('[labo] action', id)}
        onBoby={(r) => r?.line ?? null}
        onAmi={(id) => console.info('[labo] ami', id)}
      />
      <BoutonTelephone />
      <Telephone
        open={isOpen}
        soldeBobines={1240}
        onClose={closePhone}
        onSelectApp={launchApp}
      />
    </div>
  );
}

export function LabMondePage() {
  const [q] = useSearchParams();
  const tuto = q.get('tuto');
  return (
    <PhoneNavProvider>
      {tuto === 'film' ? <SeanceErickson mouvementReduit={q.has('fixe')} onFin={() => window.location.reload()} /> : tuto ? <LabVisite depart={ETAPES.find((e) => e === tuto) ?? 'boite'} /> : <LabMondeContent />}
    </PhoneNavProvider>
  );
}

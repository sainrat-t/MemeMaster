/**
 * Le carnet de pêche, ouvert par Joseph (manifeste §22.9) : chaque espèce avec son prix et ton record, tes dernières
 * prises, et la fiche d'un poisson (`/peche/:espece`). Rien ne s'y vend : une prise est payée quand on la remonte.
 */
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/api';
import type { FishingLogEntry, FishingState } from '../api/types';
import { ESPECES, NOMS_RARETES, RARETES, especeDe, rareteDe, tailleLisible, type Espece } from '../components/peche/poissons';
import { OuvertureCarnet } from '../components/peche/OuvertureCarnet';
import { useApp } from '../context/AppContext';
import { vignettePoisson } from '../monde/vignettePoisson';
import { sound } from '../poc/sound.js';
import { EnTeteAppli, formatEntierFr } from '../ui';
import s from './CarnetPeche.module.css';
import { quand } from './swapUtils';

const pluriel = (n: number, mot: string) => `${formatEntierFr(n)} ${mot}${n > 1 ? 's' : ''}`;

function Poisson({ espece, ombre = false }: { espece: Espece; ombre?: boolean }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let actif = true;
    void vignettePoisson(espece).then((url) => actif && setSrc(url));
    return () => {
      actif = false;
    };
  }, [espece]);
  return <span className={s.image}>{src && <img src={src} alt="" draggable={false} data-ombre={ombre} />}</span>;
}

/** Le prix reste au second plan : une petite ligne grise, jamais une pastille. */
function Prix({ montant, signe = '', suite = '' }: { montant: number; signe?: '' | '+'; suite?: string }) {
  return (
    <span className={s.prix}>
      <img src="/ile-c/bobine.svg" alt="Bobines : " width={13} height={13} draggable={false} />
      {signe}
      {formatEntierFr(montant)}
      {suite}
    </span>
  );
}

function Prises({ prises, avecNom }: { prises: FishingLogEntry[]; avecNom: boolean }) {
  const now = Date.now();
  return (
    <ul className={s.liste}>
      {prises.map((p) => (
        <li key={p.caught_at} className="ilec-row">
          <span className="ilec-row__text">
            <span className={`ilec-row__title ${s.titre}`}>
              {avecNom && `${especeDe(p.species)?.nom ?? p.species} · `}
              {tailleLisible(p.size_cm)}
              {(p.is_first || p.is_record) && <span className={s.marque}>{p.is_first ? 'Première' : 'Record'}</span>}
            </span>
            <span className={`ilec-row__meta ${s.meta}`}>{quand(p.caught_at, now)} · {p.depth} m de fond</span>
          </span>
          {p.bobines ? <Prix montant={p.bobines} signe="+" /> : null}
        </li>
      ))}
    </ul>
  );
}

function Collection({ etat, onOuvrir }: { etat: FishingState; onOuvrir: (id: string) => void }) {
  return (
    <>
      {RARETES.map((rarete) => {
        const especes = ESPECES.filter((e) => rareteDe(e) === rarete);
        return (
          <section key={rarete} className={s.groupe}>
            <div className="ilec-section">
              <h2 className={`ilec-pill ilec-pill--${rarete}`}>{NOMS_RARETES[rarete]}</h2>
              <span className="ilec-section__count">{especes.filter((e) => etat.catches.some((c) => c.species === e.id)).length}/{especes.length}</span>
            </div>
            <div className={s.grille}>
              {especes.map((e) => {
                const prise = etat.catches.find((c) => c.species === e.id);
                const contenu = (
                  <>
                    <Poisson espece={e} ombre={!prise} />
                    <span className={s.nom}>{prise ? e.nom : '?'}</span>
                    {prise && <strong className={s.taille}>{tailleLisible(prise.best_cm)}</strong>}
                    <span className={s.bas}>
                      {prise && <span className={s.meta}>×{formatEntierFr(prise.count)}</span>}
                      <Prix montant={etat.prices[e.id]} />
                    </span>
                  </>
                );
                return prise ? (
                  <button
                    key={e.id}
                    type="button"
                    className={s.carte}
                    onClick={() => {
                      sound.click(1.05);
                      onOuvrir(e.id);
                    }}
                  >
                    {contenu}
                  </button>
                ) : (
                  <div key={e.id} className={s.carte} data-inconnu="true">{contenu}</div>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}

/** La partie remplie de la jauge : la queue et la tête gardent leur taille, seul le corps s'allonge. */
function PoissonJauge({ part }: { part: number }) {
  return (
    <span className={s.rempli} style={{ width: `${Math.min(1, Math.max(0, part)) * 100}%` }}>
      <svg viewBox="0 0 18 24" width={18} height={24}>
        <path d="M18 8.500C13 8 8 4 3.200.7 1.500-.4-.2.700.2 2.600 1 6 2.400 9 2.400 12s-1.400 6-2.200 9.400c-.4 1.900 1.300 3 3 1.900C8 20 13 16 18 15.500Z" />
      </svg>
      <svg className={s.ventre} viewBox="0 0 100 24" preserveAspectRatio="none">
        <path d="M0 8.500C12 6.500 26 2 48 2H100V22H48C26 22 12 17.500 0 15.500Z" />
      </svg>
      <svg viewBox="0 0 20 24" width={20} height={24}>
        <path d="M0 2C9 2 20 6.500 20 12.500 20 18 9 22 0 22Z" />
        <path className={s.trait} d="M3 7.500c2.200 2.800 2.200 6.200 0 9M18.300 15.600c-1.700.9-3.500.9-4.900.1" />
        <circle className={s.oeil} cx="11" cy="9.600" r="2.700" />
        <circle className={s.pupille} cx="11.700" cy="9.600" r="1.400" />
      </svg>
    </span>
  );
}

function Fiche({ espece, etat, prises }: { espece: Espece; etat: FishingState; prises: FishingLogEntry[] }) {
  const rarete = rareteDe(espece);
  const record = etat.catches.find((c) => c.species === espece.id)!.best_cm;
  const [petit, grand] = espece.cm;
  return (
    <>
      <section className={s.fiche}>
        <span className={`ilec-pill ilec-pill--${rarete}`}>{NOMS_RARETES[rarete]}</span>
        <Poisson espece={espece} />
        {espece.exceptionnel && <span className={s.meta}>Absent de la plupart des parties</span>}
        <span className={s.meta}>Ton record</span>
        <strong className={s.record}>{tailleLisible(record)}</strong>
        <div className={s.jauge} aria-hidden="true">
          <PoissonJauge part={(record - petit) / (grand - petit)} />
        </div>
        <div className={`${s.bornes} ${s.meta}`}>
          <span>{tailleLisible(petit)}</span>
          <span>{tailleLisible(grand)}</span>
        </div>
        <Prix montant={etat.prices[espece.id]} suite=" par prise" />
      </section>
      <h2 className="ilec-section">Tes prises</h2>
      <Prises prises={prises} avecNom={false} />
    </>
  );
}

/** Les poissons visibles dès l'ouverture : la couverture attend leurs images, mais pas plus que ce délai (en ms). */
const PREMIERS = ESPECES.slice(0, 12);
const ATTENTE_IMAGES = 1800;

/** `essai` : des données toutes prêtes, pour le labo. */
export function CarnetPechePage({ essai }: { essai?: { etat: FishingState; prises: FishingLogEntry[] } }) {
  const { prefs } = useApp();
  const { espece: id } = useParams<{ espece?: string }>();
  const navigate = useNavigate();
  const espece = id ? especeDe(id) : undefined;
  const [etat, setEtat] = useState<FishingState | null>(null);
  const [prises, setPrises] = useState<{ de?: string; liste: FishingLogEntry[] } | null>(null);
  const [panne, setPanne] = useState(false);
  const [onglet, setOnglet] = useState<'poissons' | 'historique'>('poissons');

  // La couverture ne se joue qu'en arrivant sur la liste, pas au retour d'une fiche
  const [avecOuverture] = useState(() => !id && !prefs.reduced_motion && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const [imagesPretes, setImagesPretes] = useState(!avecOuverture);
  const charge = Boolean(etat);
  useEffect(() => {
    if (!charge || imagesPretes) return;
    const finir = () => setImagesPretes(true);
    const minuteur = window.setTimeout(finir, ATTENTE_IMAGES);
    void Promise.all(PREMIERS.map(vignettePoisson)).then(finir);
    return () => window.clearTimeout(minuteur);
  }, [charge, imagesPretes]);

  const charger = useCallback(async () => {
    setPanne(false);
    try {
      const [e, liste] = essai ? [essai.etat, essai.prises.filter((p) => !id || p.species === id)] : await Promise.all([api.getFishing(), api.getFishingCatches(id)]);
      setEtat(e);
      setPrises({ de: id, liste });
    } catch {
      setPanne(true);
    }
  }, [id, essai]);
  useEffect(() => {
    void charger();
  }, [charger]);
  // Une fiche s'ouvre en haut ; la liste revient là où on l'avait laissée
  const page = useRef<HTMLDivElement>(null);
  const hauteur = useRef(0);
  useLayoutEffect(() => {
    const ecran = page.current?.closest('.mm-main');
    if (ecran) ecran.scrollTop = id ? 0 : hauteur.current;
  }, [id]);
  const ouvrir = (e: string) => {
    hauteur.current = page.current?.closest('.mm-main')?.scrollTop ?? 0;
    navigate(`/peche/${e}`);
  };

  const prise = etat?.catches.find((c) => c.species === id);
  // Une espèce inconnue, ou pas encore pêchée, n'a pas de fiche
  if (id && (!espece || (etat && !prise))) return <Navigate to="/peche" replace />;

  const total = etat?.catches.reduce((n, c) => n + c.count, 0) ?? 0;
  const liste = prises && prises.de === id ? prises.liste : null;
  let corps: React.ReactNode;
  if (panne)
    corps = (
      <>
        <p className={s.message}>Ton carnet ne se charge pas.</p>
        <button type="button" className="ilec-chip" onClick={() => void charger()}>Réessayer</button>
      </>
    );
  else if (!etat || (!liste && (espece || onglet === 'historique'))) corps = <p className={s.message}>Chargement…</p>;
  else if (espece) corps = <Fiche espece={espece} etat={etat} prises={liste!} />;
  else
    corps = (
      <>
        <div className={s.filtres}>
          {(['poissons', 'historique'] as const).map((o) => (
            <button
              key={o}
              type="button"
              className="ilec-chip"
              aria-pressed={onglet === o}
              onClick={() => {
                sound.click(1.02);
                setOnglet(o);
              }}
            >
              {o === 'poissons' ? 'Poissons' : 'Historique'}
            </button>
          ))}
        </div>
        {onglet === 'poissons' ? <Collection etat={etat} onOuvrir={ouvrir} /> : total ? <Prises prises={liste!} avecNom /> : <p className={s.message}>Aucune prise.</p>}
      </>
    );

  return (
    <OuvertureCarnet jouer={avecOuverture} pret={panne || (charge && imagesPretes)}>
      <div ref={page} className={s.page}>
        <EnTeteAppli
          titre={espece?.nom ?? 'Carnet de pêche'}
          sousTitre={espece ? prise && pluriel(prise.count, 'prise') : etat && `${etat.catches.length} espèce${etat.catches.length > 1 ? 's' : ''} sur ${ESPECES.length} · ${pluriel(total, 'prise')}`}
          onRetour={espece ? () => navigate('/peche') : undefined}
          retourLabel="Revenir au carnet"
        />
        <main className={s.corps}>{corps}</main>
      </div>
    </OuvertureCarnet>
  );
}

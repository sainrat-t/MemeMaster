// L'ordinateur du bureau : un vieux système à fenêtres qui ouvre Programme, Tape Report et Le Piquant.
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Power, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import { normalizeRarity, RARITY_LABELS } from '../api/cardMapper';
import type { PublishedWeekSummary } from '../api/playtestApi';
import type { HallOfFameEntry } from '../api/types';
import { useApp } from '../context/AppContext';
import { useSemaine } from '../hooks/useSemaine';
import { sound } from '../poc/sound.js';
import { formatEntierFr, ILEC_APP_BY_ID, usePhoneNav } from '../ui';
import { FenetreProgrammation } from './OrdinateurProgrammation';
import s from './OrdinateurRetro.module.css';

type Appli = 'programme' | 'tapereport' | 'boxoffice';

const APPLIS: { id: Appli; nom: string }[] = [
  { id: 'programme', nom: 'Programmation' },
  { id: 'tapereport', nom: 'Tape Report' },
  { id: 'boxoffice', nom: 'Le Piquant' },
];
const DEMARRAGE_MS = 1800;

/** Reste allumé pendant qu'on passe par une appli : au retour, on retrouve la même fenêtre. */
const session: { allume: boolean; fenetre: Appli | null } = { allume: false, fenetre: 'programme' };
export const ordinateurAllume = () => session.allume;
export const eteindreOrdinateur = () => void Object.assign(session, { allume: false, fenetre: 'programme' });

const heure = () => new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const jour = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
const icone = (id: Appli) => ILEC_APP_BY_ID[id].iconSrc;

export interface OrdinateurRetroProps {
  onEteindre: () => void;
  /** Une affiche est touchée dans la fenêtre Programmation. */
  onChoisirSalle: (salle: number) => void;
  /** Une seule appli installée : pendant la première visite, les autres n'ont encore rien à montrer. */
  seule?: Appli;
}

export function OrdinateurRetro({ onEteindre, onChoisirSalle, seule }: OrdinateurRetroProps) {
  const { prefs } = useApp();
  const applis = seule ? APPLIS.filter((a) => a.id === seule) : APPLIS;
  const [dejaAllume] = useState(session.allume);
  const racine = useRef<HTMLDivElement>(null);
  const [demarre, setDemarre] = useState(
    () => session.allume || prefs.reduced_motion || Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
  );
  const [fenetre, setFenetre] = useState<Appli | null>(seule ?? session.fenetre);
  const [menu, setMenu] = useState(false);
  const [horloge, setHorloge] = useState(heure);

  useEffect(() => {
    session.fenetre = fenetre;
  }, [fenetre]);

  useEffect(() => {
    session.allume = true;
    racine.current?.focus();
    const t = window.setTimeout(() => setDemarre(true), DEMARRAGE_MS);
    const h = window.setInterval(() => setHorloge(heure()), 10_000);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(h);
    };
  }, []);

  const eteindre = () => {
    sound.click(0.9);
    eteindreOrdinateur();
    onEteindre();
  };
  const ouvrir = (id: Appli) => {
    sound.click(1.06);
    setMenu(false);
    setFenetre(id);
  };

  return createPortal(
    <div
      ref={racine}
      className={s.poste}
      data-allume={dejaAllume}
      role="dialog"
      aria-modal="true"
      aria-label="L'ordinateur du bureau"
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        if (menu) setMenu(false);
        else eteindre();
      }}
    >
      <div className={s.tube}>
        {!demarre ? (
          <button type="button" className={s.demarrage} onClick={() => setDemarre(true)} aria-label="Démarrage, toucher pour passer">
            <img src="/ile-c/bobyos-logo.svg" alt="" className={s.logo} draggable={false} />
            <img src="/ile-c/bobyos-mot.svg" alt="BobyOS" className={s.marque} draggable={false} />
            <span className={s.charge} aria-hidden="true">
              <span />
            </span>
          </button>
        ) : (
          <>
            <div className={s.bureau}>
              <div className={s.icones}>
                {applis.map((a) => (
                  <button key={a.id} type="button" className={s.icone} aria-pressed={fenetre === a.id} onClick={() => ouvrir(a.id)}>
                    <img src={icone(a.id)} alt="" draggable={false} />
                    <span>{a.nom}</span>
                  </button>
                ))}
              </div>
              {fenetre && (
                <section key={fenetre} className={s.fenetre} aria-label={APPLIS.find((a) => a.id === fenetre)!.nom}>
                  <header className={s.titre}>
                    <img src={icone(fenetre)} alt="" draggable={false} />
                    <h2>{APPLIS.find((a) => a.id === fenetre)!.nom}</h2>
                    <button
                      type="button"
                      className={s.croix}
                      aria-label="Fermer la fenêtre"
                      onClick={() => {
                        sound.click(0.95);
                        setFenetre(null);
                      }}
                    >
                      <span>
                        <X size={16} strokeWidth={3.4} aria-hidden="true" />
                      </span>
                    </button>
                  </header>
                  {fenetre === 'programme' && <FenetreProgrammation onChoisirSalle={onChoisirSalle} />}
                  {fenetre === 'tapereport' && <FenetreTapeReport />}
                  {fenetre === 'boxoffice' && <FenetreBoxOffice />}
                </section>
              )}
            </div>

            <div className={s.barre}>
              <button type="button" className={s.demarrer} aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
                <img src="/ile-c/bobyos-tete.svg" alt="" draggable={false} />
                Démarrer
              </button>
              <span className={s.horloge}>{horloge}</span>
            </div>
            {menu && (
              <div className={s.menu}>
                {applis.map((a) => (
                  <button key={a.id} type="button" onClick={() => ouvrir(a.id)}>
                    <img src={icone(a.id)} alt="" draggable={false} />
                    {a.nom}
                  </button>
                ))}
                <button type="button" onClick={eteindre}>
                  <Power size={22} strokeWidth={2.8} aria-hidden="true" />
                  Éteindre
                </button>
              </div>
            )}
          </>
        )}
        <span className={s.reflet} aria-hidden="true" />
      </div>
      <div className={s.socle}>
        <span className={s.fentes} aria-hidden="true" />
        <button type="button" className={s.marche} onClick={eteindre}>
          <Power size={20} strokeWidth={3} aria-hidden="true" />
          Éteindre
        </button>
      </div>
    </div>,
    document.querySelector('.mm-shell') ?? document.body,
  );
}

function OuvrirAppli({ id }: { id: Appli }) {
  const { launchApp } = usePhoneNav();
  const app = ILEC_APP_BY_ID[id];
  return (
    <button type="button" className={s.bouton} onClick={() => launchApp(app)}>
      Ouvrir {app.nom}
    </button>
  );
}

/** `null` : en cours de chargement. */
function useListe<T>(charger: () => Promise<T[]>): { liste: T[] | null; erreur: boolean } {
  const [liste, setListe] = useState<T[] | null>(null);
  const [erreur, setErreur] = useState(false);
  useEffect(() => {
    let actif = true;
    charger().then(
      (l) => actif && setListe(l),
      () => actif && setErreur(true),
    );
    return () => {
      actif = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { liste, erreur };
}

function FenetreTapeReport() {
  const navigate = useNavigate();
  const semaine = useSemaine();
  const { liste, erreur } = useListe<PublishedWeekSummary>(() => api.listPublishedWeeks());
  const jouees = (liste ?? []).filter((w) => w.played);
  return (
    <div className={s.contenu}>
      <p className={s.info}>Prochain Tape Report : {semaine.libelleTapeReportCourt}</p>
      <ul className={s.liste}>
        {jouees.map((w) => (
          <li key={w.week_key}>
            <button
              type="button"
              onClick={() => {
                sound.click(1.04);
                navigate(`/tape-report/${w.week_key}`);
              }}
            >
              <span>Semaine du {jour(w.week_start_date)}</span>
              <strong>{w.final_score === null ? '' : formatEntierFr(Math.round(w.final_score))}</strong>
            </button>
          </li>
        ))}
        {(erreur || (liste && jouees.length === 0)) && (
          <li className={s.vide}>{erreur ? 'Tape Reports indisponibles. Vérifie ta connexion.' : 'Aucun Tape Report pour le moment.'}</li>
        )}
      </ul>
    </div>
  );
}

function FenetreBoxOffice() {
  const { liste, erreur } = useListe<HallOfFameEntry>(() => api.getHallOfFame('pulls'));
  return (
    <div className={s.contenu}>
      <p className={s.info}>Derniers tirages Mythic et Iconic</p>
      <ul className={s.liste}>
        {(liste ?? []).slice(0, 5).map((e) => (
          <li key={e.id} className={s.tirage}>
            <span>
              {e.card_title}
              <small>@{e.username.replace(/^@/, '')}</small>
            </span>
            <strong>{RARITY_LABELS[normalizeRarity(e.rarity)]?.name}</strong>
          </li>
        ))}
        {(erreur || (liste && liste.length === 0)) && (
          <li className={s.vide}>{erreur ? 'Le Piquant est hors ligne. Vérifie ta connexion.' : 'Aucun tirage Mythic ou Iconic pour le moment.'}</li>
        )}
      </ul>
      <OuvrirAppli id="boxoffice" />
    </div>
  );
}

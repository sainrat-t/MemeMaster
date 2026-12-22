import React, { useEffect, useState } from 'react';
import type { UserCard } from '../../api/types';
import { useApp } from '../../context/AppContext';
import { rarityRank } from '../../api/cardMapper';
import { DecorMonde } from '../../monde/DecorMonde';
import { EricksonComptoir } from '../../monde/EricksonComptoir';
import { sound } from '../../poc/sound.js';
import { Avatar, EnTeteAppli, type AvatarProps } from '../../ui';
import s from './Comptoir.module.css';

export interface EchangeJoue {
  donnee: UserCard | null;
  recue: UserCard;
  avec: string | null;
  avatar?: AvatarProps['avatar'];
  bonus: number;
}

export interface ComptoirProps {
  titre: string;
  sousTitre?: React.ReactNode;
  avatar?: React.ReactNode;
  onRetour?: () => void;
  /** Haut de la feuille et décalage du décor, en px de la maquette 390 × 844. */
  sommet: number;
  decale: number;
  gauche?: UserCard | null;
  droite?: UserCard | null;
  /** Ce qui occupe un tapis sans cassette. */
  videGauche?: React.ReactNode;
  videDroite?: React.ReactNode;
  bandeau?: React.ReactNode;
  pied?: React.ReactNode;
  /** L'échange conclu : il se joue en plein écran. */
  echange?: EchangeJoue | null;
  onRanger?: () => void;
  children?: React.ReactNode;
}

/** Tous les écrans de l'échange : Erickson, les deux cassettes, et une feuille dessous. */
export function Comptoir(p: ComptoirProps) {
  const { prefs } = useApp();
  const reduit =
    prefs.reduced_motion || Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const [arrivee, setArrivee] = useState(false);
  const joue = Boolean(p.echange);
  useEffect(() => {
    setArrivee(false);
    if (joue) sound.tapeSlide(true);
  }, [joue]);

  return (
    <div className={`${s.page}${joue ? ` ${s.joue}` : ''}`}>
      {!joue && (
        <EnTeteAppli
          appId="videotheque"
          avatar={p.avatar}
          conversation={Boolean(p.avatar)}
          titre={p.titre}
          sousTitre={p.sousTitre}
          onRetour={p.onRetour}
        />
      )}
      <div className={s.zone}>
        <div className={s.scene} style={{ '--sommet': p.sommet, '--decale': p.decale } as React.CSSProperties}>
          <div className={s.decor}>
            <DecorMonde vue="echange" secours="/scenes/le-hall.jpg" />
            <EricksonComptoir
              gauche={p.echange ? p.echange.donnee : p.gauche}
              droite={p.echange ? p.echange.recue : p.droite}
              echange={joue}
              reducedMotion={reduit}
              onEchange={() => {
                setArrivee(true);
                if (p.echange) sound.cassetteReveal(rarityRank(p.echange.recue.current_rarity));
              }}
            />
            {!joue && !p.gauche && p.videGauche}
            {!joue && !p.droite && p.videDroite}
          </div>
          {!joue && p.bandeau}
          {!joue && <main className={s.feuille}>{p.children}</main>}
          {!joue && p.pied && <div className={s.pied}>{p.pied}</div>}
          {p.echange && arrivee && (
            <main className={s.carton}>
              <div className={s.recue}>
                <div>
                  <h1>{p.echange.recue.short.clean_title}</h1>
                  {p.echange.avec && (
                    <p className={s.joueur}>
                      <Avatar pseudo={p.echange.avec} avatar={p.echange.avatar} taille="sm" />
                      <span>Échangé avec @{p.echange.avec}</span>
                    </p>
                  )}
                </div>
                {p.echange.bonus > 0 && (
                  <div className={s.gain}>
                    <span>
                      <img src="/ile-c/bobine.svg" alt="Bobines" />+{p.echange.bonus}
                    </span>
                    bonus du jour
                  </div>
                )}
              </div>
              <button type="button" className="ilec-btn ilec-btn--block" onClick={p.onRanger} autoFocus>
                Ranger dans la Vidéothèque
              </button>
            </main>
          )}
        </div>
      </div>
    </div>
  );
}

/** Un tapis libre. Avec `onClick`, il se touche. */
export function TapisVide({ cote, label, onClick, children }: { cote: 'gauche' | 'droite'; label?: string; onClick?: () => void; children?: React.ReactNode }) {
  const cls = `${s.vide} ${s[cote]}`;
  if (!onClick) return <div className={cls}>{children}</div>;
  return (
    <button type="button" className={cls} aria-label={label} onClick={onClick}>
      {children ?? <Plus />}
    </button>
  );
}

export function Plus() {
  return (
    <span className={s.plus} aria-hidden="true">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        <path d="M12 5v14M5 12h14" />
      </svg>
    </span>
  );
}

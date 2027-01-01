import React, { useEffect, useState } from 'react';
import { LogoSubBadger } from '../components/cabine/LogoSubBadger';
import { getBobyPortraitUrl, type BobyExpression } from '../poc/scene/village/portraitRenderer.js';

/**
 * La bulle de dialogue de l'app, la même partout : coussin crème, étiquette inclinée au nom de
 * celui qui parle. En option : un titre, une pointe vers ce dont il parle, des boutons dessous.
 */
export interface BulleBobyProps {
  texte: React.ReactNode;
  titre?: string;
  /** Celui qui parle. Seul Boby a un portrait. */
  nom?: string;
  expression?: BobyExpression;
  /** Petit triangle doré en bas, seulement s'il y a une suite au dialogue. */
  aUneSuite?: boolean;
  /** Pointe vers le haut ou le bas ; `x` : sa position en px depuis la gauche (centrée sinon). */
  pointe?: { vers: 'haut' | 'bas'; x?: number };
  onClick?: () => void;
  ariaLabel?: string;
  className?: string;
  style?: React.CSSProperties;
  /** Boutons ou données, sous le texte. */
  children?: React.ReactNode;
}

const HIGHLIGHT_RE =
  /(SubBadger™|\b\d+\s+(?:cassettes?|packs?(?:\s+gratuits?)?|salles?|bobines?)\b|\b(?:dimanche|dim\.|mercredi|mer\.)\s+\d{1,2}h\d{2}\b|\bTape Report\b|\bCiné-Club\b|\bLe Piquant\b|\bVidéothèque\b|\bBobines?\b)/gi;

function surligner(brut: string): React.ReactNode {
  // Un « ! » ou un « ? » ne passe jamais seul à la ligne
  const texte = brut.replace(/ (?=[!?:;»])/g, '\u00a0').replace(/« /g, '«\u00a0');
  const parts = texte.split(HIGHLIGHT_RE);
  if (parts.length === 1) return texte;
  return parts.map((part, i) => (part === 'SubBadger™' ? <LogoSubBadger key={texte + i} /> : i % 2 === 1 ? <strong key={i}>{part}</strong> : part));
}

function usePortrait(actif: boolean, expression: BobyExpression): string {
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

export function BulleBoby({
  texte,
  titre,
  nom = 'Boby',
  expression = 'accueil',
  aUneSuite = false,
  pointe,
  onClick,
  ariaLabel,
  className = '',
  style,
  children,
}: BulleBobyProps) {
  const estBoby = nom === 'Boby';
  const portrait = usePortrait(estBoby, expression);
  const classe = `ilec-dialogue${className ? ` ${className}` : ''}`;

  const contenu = (
    <>
      {pointe && (
        <span
          className={`ilec-dialogue__pointe ilec-dialogue__pointe--${pointe.vers}`}
          style={pointe.x === undefined ? undefined : { left: pointe.x }}
          aria-hidden="true"
        />
      )}
      <span className={`ilec-dialogue__tag${estBoby ? '' : ' ilec-dialogue__tag--nu'}`} aria-hidden={onClick ? true : undefined}>
        {estBoby && <img src={portrait} alt="" className="ilec-dialogue__avatar" draggable={false} />}
        <span className="ilec-dialogue__name">{nom}</span>
      </span>
      {titre && <h2 className="ilec-dialogue__titre">{titre}</h2>}
      <span className="ilec-dialogue__text">{typeof texte === 'string' ? surligner(texte) : texte}</span>
      {children && <div className="ilec-dialogue__suite">{children}</div>}
      {aUneSuite && (
        <svg className="ilec-dialogue__next" width="16" height="11" viewBox="0 0 16 11" aria-hidden="true" focusable="false">
          <path d="M 2 2 L 14 2 L 8 9.5 Z" fill="var(--gold)" stroke="var(--gold)" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      )}
    </>
  );

  if (onClick) {
    return (
      <button type="button" className={classe} style={style} onClick={onClick} aria-label={ariaLabel ?? (typeof texte === 'string' ? `${nom} : ${texte}` : undefined)}>
        {contenu}
      </button>
    );
  }
  return (
    <div className={classe} style={style} role="note">
      {contenu}
    </div>
  );
}

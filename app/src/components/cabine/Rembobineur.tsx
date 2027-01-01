import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sound } from '../../poc/sound.js';
import s from './AtelierEmile.module.css';

const TOURS_REQUIS = 3;
const RADIANS_CIBLE = TOURS_REQUIS * Math.PI * 2;
const PAS_CLIC_RAD = 0.46; // ~26° par cran mécanique

/** Couleur de la coque VHS selon la rareté du film. */
const COQUE_PAR_RARETE: Record<string, { corps: string; bord: string; bande: string }> = {
  common: { corps: '#3e3a37', bord: '#25211f', bande: '#d9d2c5' },
  uncommon: { corps: '#2d6a3e', bord: '#1d4729', bande: '#b8e3c0' },
  rare: { corps: '#235a9c', bord: '#163b69', bande: '#a7cdf7' },
  epic: { corps: '#6c32c7', bord: '#471d8a', bande: '#d7b8ff' },
  legendary: { corps: '#c99720', bord: '#87620d', bande: '#fae39c' },
  mythic: { corps: '#b81d42', bord: '#7a102a', bande: '#ffadc0' },
  iconic: { corps: '#f4f7fc', bord: '#3c6ea8', bande: '#d6e6fa' },
};

function normaliserDelta(delta: number): number {
  let d = delta;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export interface RembobineurProps {
  titre: string;
  rarete: string;
  reduit?: boolean;
  onTermine: () => void;
}

/**
 * Geste circulaire de rembobinage de bande VHS sur l'établi d'Émile.
 * Le joueur tourne son doigt (ou sa souris) en rond autour de la bobine : les deux bobines tournent,
 * le bout de bande qui dépassait rentre dans la coque, et chaque cran joue un cliquetis plastique.
 */
export function Rembobineur({ titre, rarete, reduit = false, onTermine }: RembobineurProps) {
  const zoneRef = useRef<HTMLDivElement>(null);
  const [angleVisuel, setAngleVisuel] = useState(0);
  const [progres, setProgres] = useState(0);
  const [actif, setActif] = useState(false);

  const etatRef = useRef({
    actif: false,
    dernierAngle: null as number | null,
    cumulRad: 0,
    dernierClicRad: 0,
    angleVisuel: 0,
    fini: false,
    dernierTemps: 0,
  });

  const finir = useCallback(() => {
    if (etatRef.current.fini) return;
    etatRef.current.fini = true;
    etatRef.current.actif = false;
    setActif(false);
    setProgres(1);
    sound.clacCassette();
    onTermine();
  }, [onTermine]);

  const centreBobine = (): { cx: number; cy: number } | null => {
    const el = zoneRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    // La bobine active est centrée sur la moitié droite de la fenêtre VHS (x = 67%, y = 50%)
    return {
      cx: rect.left + rect.width * 0.67,
      cy: rect.top + rect.height * 0.5,
    };
  };

  const avancerDe = useCallback(
    (deltaRad: number) => {
      const st = etatRef.current;
      if (st.fini) return;
      const absDelta = Math.abs(deltaRad);
      if (absDelta < 0.002 || absDelta > 1.4) return;

      st.cumulRad = Math.min(RADIANS_CIBLE, st.cumulRad + absDelta);
      st.angleVisuel += deltaRad;

      const maintenant = performance.now();
      const dt = Math.max(8, maintenant - (st.dernierTemps || maintenant - 16));
      st.dernierTemps = maintenant;
      const vitesse = Math.min(1, absDelta / (dt * 0.012));

      if (st.cumulRad - st.dernierClicRad >= PAS_CLIC_RAD) {
        st.dernierClicRad = st.cumulRad;
        sound.rembobinerClic(vitesse);
      }

      setAngleVisuel(st.angleVisuel);
      setProgres(st.cumulRad / RADIANS_CIBLE);

      if (st.cumulRad >= RADIANS_CIBLE) {
        finir();
      }
    },
    [finir],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (etatRef.current.fini) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const c = centreBobine();
    if (!c) return;
    const dx = e.clientX - c.cx;
    const dy = e.clientY - c.cy;
    etatRef.current.actif = true;
    etatRef.current.dernierAngle = Math.hypot(dx, dy) >= 12 ? Math.atan2(dy, dx) : null;
    etatRef.current.dernierTemps = performance.now();
    setActif(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = etatRef.current;
    if (!st.actif || st.fini) return;
    const c = centreBobine();
    if (!c) return;
    const dx = e.clientX - c.cx;
    const dy = e.clientY - c.cy;
    if (Math.hypot(dx, dy) < 12) return;
    const angle = Math.atan2(dy, dx);
    if (st.dernierAngle === null) {
      st.dernierAngle = angle;
      return;
    }
    const delta = normaliserDelta(angle - st.dernierAngle);
    st.dernierAngle = angle;
    avancerDe(delta);
  };

  const handlePointerUp = () => {
    etatRef.current.actif = false;
    etatRef.current.dernierAngle = null;
    setActif(false);
  };

  // Rembobinage automatique (accessibilité / mouvement réduit)
  const autoRef = useRef<number | null>(null);
  const lancerAuto = () => {
    if (etatRef.current.fini || autoRef.current !== null) return;
    const pas = () => {
      if (etatRef.current.fini) {
        autoRef.current = null;
        return;
      }
      avancerDe(reduit ? 0.52 : 0.24);
      autoRef.current = window.requestAnimationFrame(pas);
    };
    autoRef.current = window.requestAnimationFrame(pas);
  };

  useEffect(
    () => () => {
      if (autoRef.current !== null) window.cancelAnimationFrame(autoRef.current);
    },
    [],
  );

  const pal = COQUE_PAR_RARETE[rarete.toLowerCase()] ?? COQUE_PAR_RARETE.common;
  const deg = (angleVisuel * 180) / Math.PI;
  // La bobine de gauche se vide, celle de droite se remplit
  const rayonBandeGauche = 34 - progres * 13;
  const rayonBandeDroite = 20 + progres * 15;
  // La boucle de bande lâche qui pendouille hors de la cassette rentre complètement à 100 %
  const mou = Math.max(0, 1 - progres);
  const boucleY = 202 + mou * 46;
  const pourcent = Math.round(progres * 100);
  const circonference = 2 * Math.PI * 52;

  return (
    <div className={s.rembobineurWrap}>
      <p className={s.rembobineurConsigne}>
        Fais tourner ton doigt en rond sur la bobine pour rembobiner la bande.
      </p>

      <div
        ref={zoneRef}
        className={`${s.rembobineurZone}${actif ? ` ${s.rembobineurZoneActif}` : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        role="slider"
        tabIndex={0}
        aria-label={`Rembobiner la bande de ${titre}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pourcent}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === ' ') {
            e.preventDefault();
            avancerDe(0.95);
          }
        }}
      >
        <svg viewBox="0 0 360 264" className={s.vhsSvg} aria-hidden="true">
          {/* Boucle de bande magnétique souple qui dépasse tant qu'on n'a pas fini */}
          {mou > 0.02 && (
            <path
              d={`M 122 198 C 110 ${boucleY}, 250 ${boucleY + mou * 10}, 238 198`}
              fill="none"
              stroke="#2a1e24"
              strokeWidth={7}
              strokeLinecap="round"
              opacity={0.95}
            />
          )}

          {/* Ombre posée sur l'établi */}
          <rect x="20" y="26" width="320" height="184" rx="18" fill="rgba(42, 26, 14, 0.24)" />

          {/* Coque de la cassette VHS (couleur de rareté) */}
          <rect x="16" y="18" width="328" height="186" rx="16" fill={pal.corps} stroke={pal.bord} strokeWidth="4" />

          {/* Rainure supérieure + vis de coin */}
          <rect x="26" y="26" width="308" height="22" rx="6" fill={pal.bord} opacity="0.35" />
          {[
            [32, 34],
            [328, 34],
            [32, 190],
            [328, 190],
          ].map(([vx, vy]) => (
            <circle key={`${vx}-${vy}`} cx={vx} cy={vy} r="3.5" fill={pal.bord} opacity="0.65" />
          ))}

          {/* Étiquette papier en haut */}
          <rect x="64" y="28" width="232" height="36" rx="6" fill="#fffdf7" stroke={pal.bord} strokeWidth="2" />
          <rect x="64" y="28" width="232" height="8" rx="4" fill={pal.bande} />
          <text
            x="180"
            y="53"
            textAnchor="middle"
            fontFamily="var(--font-display)"
            fontSize="14"
            fontWeight="700"
            fill="#33261c"
          >
            {titre.length > 26 ? `${titre.slice(0, 25)}…` : titre}
          </text>

          {/* Fenêtre centrale des deux bobines */}
          <rect x="52" y="76" width="256" height="108" rx="14" fill="#1e171c" stroke={pal.bord} strokeWidth="3" />

          {/* Bande tendue entre les deux bobines */}
          <line x1="118" y1="162" x2="242" y2="162" stroke="#3c2b33" strokeWidth="5" />

          {/* Bobine de gauche */}
          <g transform="translate(118 130)">
            <circle r={rayonBandeGauche} fill="#3c2b33" />
            <g transform={`rotate(${deg})`}>
              <circle r="17" fill="#fff6e2" stroke="#4c3c33" strokeWidth="2.5" />
              {[0, 60, 120, 180, 240, 300].map((a) => (
                <rect
                  key={a}
                  x="-2.4"
                  y="-16"
                  width="4.8"
                  height="6"
                  rx="1.5"
                  fill="#4c3c33"
                  transform={`rotate(${a})`}
                />
              ))}
              <circle r="6" fill="#1e171c" />
            </g>
          </g>

          {/* Bobine de droite (cible du geste circulaire) */}
          <g transform="translate(242 130)">
            {/* Anneau de progression */}
            <circle r="52" fill="none" stroke="rgba(255, 246, 226, 0.16)" strokeWidth="6" />
            <circle
              r="52"
              fill="none"
              stroke="var(--gold)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circonference}
              strokeDashoffset={circonference * (1 - progres)}
              transform="rotate(-90)"
            />

            <circle r={rayonBandeDroite} fill="#3c2b33" />
            <g transform={`rotate(${deg})`}>
              <circle r="19" fill="#fff6e2" stroke="#4c3c33" strokeWidth="2.5" />
              {[0, 60, 120, 180, 240, 300].map((a) => (
                <rect
                  key={a}
                  x="-2.6"
                  y="-18"
                  width="5.2"
                  height="6.5"
                  rx="1.5"
                  fill="#4c3c33"
                  transform={`rotate(${a})`}
                />
              ))}
              <circle r="6.5" fill="#1e171c" />
            </g>

            {/* Guide visuel discret tant qu'on n'a pas encore lancé le mouvement */}
            {progres < 0.08 && (
              <g className={s.guideFleche} opacity="0.92">
                <path
                  d="M 24 -34 A 42 42 0 0 1 40 10"
                  fill="none"
                  stroke="#fff6e2"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeDasharray="6 6"
                />
                <path d="M 35 6 L 41 13 L 46 4" fill="none" stroke="#fff6e2" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            )}
          </g>
        </svg>
      </div>

      <div className={s.rembobineurPied}>
        <div className={s.jaugePiste} aria-hidden="true">
          <div className={s.jaugeRemplie} style={{ width: `${pourcent}%` }} />
        </div>
        <span className={s.jaugeTexte}>{pourcent} %</span>
      </div>

      <button type="button" className={s.lienAccessibilite} onClick={lancerAuto}>
        Rembobiner automatiquement
      </button>
    </div>
  );
}

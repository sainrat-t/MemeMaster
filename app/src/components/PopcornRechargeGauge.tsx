import React, { useId, useState } from 'react';
import { sound } from '../poc/sound.js';
import s from './PopcornRechargeGauge.module.css';

export interface PopcornRechargeGaugeProps {
  /** Progression de 0 (vide) à 1 (boîte pleine = pack gratuit prêt). */
  progression: number;
  /** Nombre de charges gratuites actuellement disponibles (0..maxCharges). */
  charges: number;
  /** Stock maximal de charges gratuites (2 par défaut). */
  maxCharges: number;
  /** Stock plein (charges >= maxCharges). */
  estPlein: boolean;
  /** Texte compact affiché sur la plaquette (`2h14`, `42:18`, ou `PRÊT`). */
  countdownCourt: string;
  /** Texte accessible décrivant l'état exact de la recharge. */
  ariaLabel: string;
  /** Respecte la préférence de réduction des animations. */
  reducedMotion?: boolean;
  /** Action optionnelle au clic/tap sur la boîte de pop-corn. */
  onTap?: () => void;
}

interface KernelSpec {
  cx: number;
  cy: number;
  r: number;
}

// Lit de grains de pop-corn étagés du fond (y=102) jusqu'au rebord (y=40)
const INNER_KERNELS: KernelSpec[] = [
  // Rangée fond
  { cx: 31, cy: 99, r: 6.2 },
  { cx: 42, cy: 100, r: 6.6 },
  { cx: 54, cy: 99, r: 6.5 },
  { cx: 65, cy: 99, r: 6.1 },
  // Rangée 2
  { cx: 29, cy: 90, r: 6.5 },
  { cx: 39, cy: 91, r: 6.8 },
  { cx: 49, cy: 90, r: 6.7 },
  { cx: 59, cy: 91, r: 6.6 },
  { cx: 68, cy: 89, r: 6.0 },
  // Rangée 3
  { cx: 28, cy: 80, r: 6.6 },
  { cx: 38, cy: 82, r: 6.9 },
  { cx: 48, cy: 80, r: 6.8 },
  { cx: 58, cy: 81, r: 6.9 },
  { cx: 68, cy: 80, r: 6.4 },
  // Rangée 4
  { cx: 26, cy: 70, r: 6.7 },
  { cx: 36, cy: 72, r: 7.0 },
  { cx: 47, cy: 70, r: 7.1 },
  { cx: 58, cy: 71, r: 6.8 },
  { cx: 69, cy: 70, r: 6.6 },
  // Rangée 5
  { cx: 25, cy: 60, r: 6.8 },
  { cx: 36, cy: 61, r: 7.0 },
  { cx: 47, cy: 60, r: 7.1 },
  { cx: 58, cy: 61, r: 7.0 },
  { cx: 70, cy: 60, r: 6.6 },
  // Rangée 6
  { cx: 24, cy: 50, r: 6.9 },
  { cx: 35, cy: 51, r: 7.1 },
  { cx: 47, cy: 49, r: 7.2 },
  { cx: 59, cy: 51, r: 7.0 },
  { cx: 71, cy: 50, r: 6.7 },
  // Rangée haute
  { cx: 23, cy: 41, r: 6.8 },
  { cx: 34, cy: 42, r: 7.1 },
  { cx: 47, cy: 40, r: 7.2 },
  { cx: 60, cy: 42, r: 7.0 },
  { cx: 72, cy: 41, r: 6.7 },
];

// Dôme débordant au-dessus du rebord quand la boîte atteint le plein
const OVERFLOW_KERNELS: KernelSpec[] = [
  { cx: 26, cy: 33, r: 6.8 },
  { cx: 37, cy: 29, r: 7.4 },
  { cx: 48, cy: 24, r: 7.8 },
  { cx: 60, cy: 29, r: 7.3 },
  { cx: 70, cy: 33, r: 6.7 },
  { cx: 42, cy: 34, r: 6.8 },
  { cx: 55, cy: 34, r: 6.8 },
];

function PopcornKernel({ cx, cy, r }: KernelSpec) {
  return (
    <g>
      <circle cx={cx - r * 0.42} cy={cy + r * 0.14} r={r * 0.66} fill="var(--surface-2)" />
      <circle cx={cx + r * 0.42} cy={cy + r * 0.12} r={r * 0.64} fill="var(--bobines-bg)" />
      <circle cx={cx} cy={cy - r * 0.34} r={r * 0.72} fill="var(--surface-2)" />
      <circle cx={cx} cy={cy + r * 0.18} r={r * 0.56} fill="var(--brass-light)" />
      <circle cx={cx + r * 0.08} cy={cy + r * 0.24} r={r * 0.26} fill="var(--brass)" />
      <circle cx={cx - r * 0.28} cy={cy - r * 0.36} r={r * 0.22} fill="var(--on-accent)" opacity="0.7" />
    </g>
  );
}

/**
 * Petite boîte de pop-corn posée sur le comptoir à côté de Boby (Guichet `/open`).
 * Se remplit progressivement de grains de pop-corn jusqu'au débordement (100 % = 1 pack gratuit).
 */
export function PopcornRechargeGauge({
  progression,
  charges,
  maxCharges,
  estPlein,
  countdownCourt,
  ariaLabel,
  reducedMotion = false,
  onTap,
}: PopcornRechargeGaugeProps) {
  const uid = useId();
  const [popped, setPopped] = useState(false);

  const clamped = Math.max(0, Math.min(1, progression));
  const pct = Math.round(clamped * 100);

  // Géométrie de la fenêtre intérieure du pot (y=38 haut -> y=104 bas)
  const innerBottom = 104;
  const innerTop = 38;
  const innerHeight = innerBottom - innerTop;
  const fillY = innerBottom - clamped * innerHeight;

  // Le dôme de pop-corn au-dessus du pot apparaît entre 78 % et 100 %
  const domeScale = clamped <= 0.78 ? 0 : Math.min(1, (clamped - 0.78) / 0.22);

  const tubClipId = `${uid}-tub-clip`;
  const levelClipId = `${uid}-level-clip`;
  const windowClipId = `${uid}-win-clip`;
  const rimGradId = `${uid}-rim-grad`;
  const glassGradId = `${uid}-glass-grad`;

  const handleClick = () => {
    sound.click(1.08);
    if (!reducedMotion) {
      setPopped(true);
      window.setTimeout(() => setPopped(false), 320);
    }
    onTap?.();
  };

  return (
    <button
      type="button"
      className={`${s.gaugeBtn} ${estPlein ? s.isFull : ''} ${popped ? s.isPopped : ''} ${reducedMotion ? s.reduced : ''}`}
      onClick={handleClick}
      aria-label={ariaLabel}
      title={ariaLabel}
    >
      <svg
        className={s.bucketSvg}
        viewBox="0 0 96 116"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          {/* Silhouette intérieure du pot de pop-corn */}
          <clipPath id={tubClipId}>
            <polygon points="18,38 78,38 71,105 25,105" />
          </clipPath>
          {/* Niveau de remplissage dynamique (monte du fond y=104 vers le rebord y=38) */}
          <clipPath id={levelClipId}>
            <rect x="14" y={fillY} width="68" height={innerBottom - fillY + 4} />
          </clipPath>
          {/* Fenêtre vitrée frontale façon distributeur de cinéma */}
          <clipPath id={windowClipId}>
            <path d="M 31 46 H 65 L 61.5 97 Q 61 100 58 100 H 38 Q 35 100 34.5 97 Z" />
          </clipPath>
          <linearGradient id={rimGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="var(--brass-light)" />
            <stop offset="55%" stopColor="var(--brass)" />
            <stop offset="100%" stopColor="var(--brass-deep)" />
          </linearGradient>
          <linearGradient id={glassGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--on-accent)" stopOpacity="0.34" />
            <stop offset="45%" stopColor="var(--on-accent)" stopOpacity="0.06" />
            <stop offset="100%" stopColor="var(--brass-light)" stopOpacity="0.16" />
          </linearGradient>
        </defs>

        {/* Ombre de contact douce sur le comptoir en noyer */}
        <ellipse cx="48" cy="108" rx="28" ry="5.5" fill="var(--wood-shadow)" opacity="0.52" />

        {/* Dôme de pop-corn qui déborde au sommet quand le pot approche de 100 % */}
        {domeScale > 0.01 && (
          <g
            className={s.overflowDome}
            transform={`translate(48 38) scale(${(0.35 + 0.65 * domeScale).toFixed(3)}) translate(-48 -38)`}
            opacity={Math.min(1, domeScale * 1.2)}
          >
            {OVERFLOW_KERNELS.map((k, idx) => (
              <PopcornKernel key={idx} cx={k.cx} cy={k.cy} r={k.r} />
            ))}
          </g>
        )}

        {/* Corps du pot rayé rouge & crème */}
        <g clipPath={`url(#${tubClipId})`}>
          {/* Fond crème du pot */}
          <rect x="16" y="37" width="64" height="70" fill="var(--surface)" />
          {/* Rayures verticales cinéma */}
          <polygon points="18,37 28,37 31,106 23,106" fill="var(--danger)" />
          <polygon points="38,37 48,37 48,106 39,106" fill="var(--danger)" />
          <polygon points="58,37 68,37 64,106 55,106" fill="var(--danger)" />
          <polygon points="73,37 80,37 73,106 68,106" fill="var(--danger-deep)" />
          {/* Ombrage cylindrique subtil sur les flancs */}
          <rect x="16" y="37" width="10" height="70" fill="var(--wood-shadow)" opacity="0.18" />
          <rect x="70" y="37" width="10" height="70" fill="var(--wood-shadow)" opacity="0.22" />
        </g>

        {/* Fenêtre frontale transparente laissant voir le pop-corn monter du fond jusqu'au rebord */}
        <path
          d="M 31 46 H 65 L 61.5 97 Q 61 100 58 100 H 38 Q 35 100 34.5 97 Z"
          fill="var(--wood-dark)"
          opacity="0.82"
        />

        <g clipPath={`url(#${windowClipId})`}>
          {/* Lit de grains montant selon la progression */}
          <g clipPath={`url(#${levelClipId})`}>
            <rect x="24" y={fillY} width="48" height={innerBottom - fillY + 4} fill="var(--bobines-border)" opacity="0.35" />
            {INNER_KERNELS.map((k, idx) => (
              <PopcornKernel key={idx} cx={k.cx} cy={k.cy} r={k.r} />
            ))}
          </g>

          {/* Crête bosselée de grains juste à la surface du niveau courant */}
          {clamped > 0.02 && clamped < 0.99 && (
            <g className={s.levelCrest} transform={`translate(0 ${fillY.toFixed(1)})`}>
              <PopcornKernel cx={36} cy={1.5} r={5.6} />
              <PopcornKernel cx={45} cy={0} r={6.1} />
              <PopcornKernel cx={54} cy={1.2} r={5.8} />
              <PopcornKernel cx={61} cy={2.2} r={5.2} />
            </g>
          )}

          {/* Reflet vitré & graduations 25 / 50 / 75 % */}
          <path d="M 33 48 L 41 48 L 38 97 L 35 97 Z" fill={`url(#${glassGradId})`} />
          <line x1="58" y1="87" x2="62" y2="87" stroke="var(--brass-light)" strokeWidth="1.3" opacity="0.7" />
          <line x1="58" y1="71" x2="63" y2="71" stroke="var(--brass-light)" strokeWidth="1.5" opacity="0.85" />
          <line x1="59" y1="55" x2="64" y2="55" stroke="var(--brass-light)" strokeWidth="1.3" opacity="0.7" />
        </g>

        {/* Cadre laiton de la fenêtre vitrée */}
        <path
          d="M 31 46 H 65 L 61.5 97 Q 61 100 58 100 H 38 Q 35 100 34.5 97 Z"
          fill="none"
          stroke="var(--brass)"
          strokeWidth="2"
        />

        {/* Contour extérieur du pot */}
        <polygon
          points="18,38 78,38 71,105 25,105"
          fill="none"
          stroke="var(--wood-shadow)"
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* Rebord supérieur doré du pot */}
        <rect
          x="15"
          y="34"
          width="66"
          height="7"
          rx="3.5"
          fill={`url(#${rimGradId})`}
          stroke="var(--wood-shadow)"
          strokeWidth="1.6"
        />

        {/* Éclats dorés lorsque la boîte est pleine (pack gratuit disponible) */}
        {estPlein && (
          <g className={s.sparkles}>
            <path
              d="M 22 18 L 23.5 21.5 L 27 23 L 23.5 24.5 L 22 28 L 20.5 24.5 L 17 23 L 20.5 21.5 Z"
              fill="var(--brass-light)"
            />
            <path
              d="M 75 16 L 76.2 18.8 L 79 20 L 76.2 21.2 L 75 24 L 73.8 21.2 L 71 20 L 73.8 18.8 Z"
              fill="var(--brass-light)"
            />
            <circle cx="48" cy="11" r="2.2" fill="var(--brass-light)" />
          </g>
        )}
      </svg>

      {/* Plaquette de comptoir : pastilles de stock + compte à rebours */}
      <span className={s.plaque}>
        <span className={s.pips} aria-hidden="true">
          {Array.from({ length: Math.max(1, maxCharges) }).map((_, i) => (
            <span
              key={i}
              className={`${s.pip} ${i < charges ? s.pipReady : ''}`}
            />
          ))}
        </span>
        <span className={`${s.timer} ${estPlein ? s.timerReady : ''}`}>
          {countdownCourt}
        </span>
      </span>
    </button>
  );
}

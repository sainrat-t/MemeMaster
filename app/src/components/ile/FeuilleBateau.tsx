import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { FR } from '../../i18n/fr';
import { getLazarePortraitUrl } from '../../poc/scene/village/portraitRenderer.js';
import { sound } from '../../poc/sound.js';
import s from './FeuilleBateau.module.css';

/** Le bord de la coque : la proue remonte à droite. */
const LISSE = 'M0 146 C84 160 214 162 296 146 C342 137 374 122 390 104';
const FANIONS = ['#35508a', '#f2b53a', '#e2675a'];

/** Des fanions le long d'un cordage qui pend entre deux points. */
function Guirlande({ de, a, n }: { de: [number, number]; a: [number, number]; n: number }) {
  const milieu = [(de[0] + a[0]) / 2, (de[1] + a[1]) / 2 + 13];
  const point = (t: number) => [0, 1].map((k) => (1 - t) ** 2 * de[k] + 2 * t * (1 - t) * milieu[k] + t * t * a[k]);
  return (
    <>
      <path d={`M${de} Q${milieu} ${a}`} className={s.corde} />
      {Array.from({ length: n }, (_, i) => {
        const [x, y] = point((i + 1) / (n + 1));
        return <path key={i} d={`M${x - 5} ${y} h10 l-5 12 Z`} fill={FANIONS[i % 3]} />;
      })}
    </>
  );
}

/**
 * La feuille de Lazare : « Le Chat Mouillé » accoste en bas de l'écran.
 * Le haut est la silhouette du bateau, le contenu est posé sur sa coque.
 */
export function FeuilleBateau({ ouverte, onFermer, children }: { ouverte: boolean; onFermer: () => void; children: React.ReactNode }) {
  const dialogue = useRef<HTMLDialogElement>(null);
  const idTitre = useId();

  useEffect(() => {
    const el = dialogue.current;
    if (!el) return;
    if (ouverte && !el.open) {
      el.showModal();
      sound.chatMouille();
    } else if (!ouverte && el.open) el.close();
  }, [ouverte]);

  // Le clavier du téléphone recouvre le bas de l'écran : le bateau monte avec lui
  useEffect(() => {
    const vue = window.visualViewport;
    if (!ouverte || !vue) return;
    const caler = () => {
      const clavier = Math.max(0, Math.round(window.innerHeight - vue.height - vue.offsetTop));
      dialogue.current?.style.setProperty('--clavier', `${clavier}px`);
      dialogue.current?.toggleAttribute('data-clavier', clavier > 120);
    };
    caler();
    vue.addEventListener('resize', caler);
    vue.addEventListener('scroll', caler);
    return () => {
      vue.removeEventListener('resize', caler);
      vue.removeEventListener('scroll', caler);
    };
  }, [ouverte]);

  return (
    <dialog
      ref={dialogue}
      className={s.bateau}
      aria-labelledby={idTitre}
      onCancel={(e) => {
        e.preventDefault();
        onFermer();
      }}
      onClick={(e) => {
        if (e.target === dialogue.current) onFermer();
      }}
    >
      {ouverte && <Silhouette />}
      <div className={s.bandeau}>
        <h2 id={idTitre} className={s.nom}>Le Chat Mouillé</h2>
        <button type="button" className={s.fermer} aria-label={FR.fermer} onClick={onFermer}>
          <X size={20} strokeWidth={3} aria-hidden="true" />
        </button>
      </div>
      <div className={s.coque}>{children}</div>
    </dialog>
  );
}

function Silhouette() {
  const lazare = getLazarePortraitUrl();
  return (
    <svg className={s.silhouette} viewBox="0 0 390 176" aria-hidden="true">
      <defs>
        <clipPath id="hublot-lazare">
          <rect x="222" y="82" width="52" height="42" rx="9" />
        </clipPath>
      </defs>
      <g className={s.greement}>
        <Guirlande de={[118, 16]} a={[8, 128]} n={5} />
        <Guirlande de={[118, 16]} a={[376, 98]} n={9} />
        {/* Le mât et le parapluie que Lazare y a attaché */}
        <rect x="114" y="14" width="8" height="146" rx="4" fill="#a9713f" />
        <circle cx="118" cy="12" r="7" fill="#f2b53a" />
        <path d="M66 92 C68 58 94 46 118 46 C142 46 168 58 170 92 Q161 84 152.500 92 Q144 84 135 92 Q126.500 84 118 92 Q109.500 84 101 92 Q92 84 83.500 92 Q75 84 66 92 Z" fill="#fffaf0" />
        <path d="M83.500 92 C85 66 100 50 118 46 C108 56 101 72 101 92 Q92 84 83.500 92 Z M135 92 C135 72 128 56 118 46 C136 50 151 66 152.500 92 Q144 84 135 92 Z" fill="#f2b53a" />
        {/* La timonerie */}
        <path d="M262 30 h22 v26 h-22 Z" fill="#fffaf0" />
        <path d="M262 36 h22 v9 h-22 Z" fill="#e2675a" />
        <rect x="258" y="25" width="30" height="8" rx="4" fill="#35508a" />
        <rect x="206" y="62" width="110" height="98" rx="8" fill="#fffaf0" />
        <path d="M290 62 h18 a8 8 0 0 1 8 8 v90 h-26 Z" fill="#efe4cb" />
        <rect x="196" y="52" width="130" height="16" rx="8" fill="#35508a" />
        <rect x="216" y="76" width="64" height="54" rx="13" fill="#a9713f" />
        <rect x="222" y="82" width="52" height="42" rx="9" fill="#bfe6f4" />
        {lazare && <image href={lazare} x="220" y="80" width="56" height="56" clipPath="url(#hublot-lazare)" />}
        <circle cx="303" cy="104" r="9" fill="#bfe6f4" stroke="#a9713f" strokeWidth="4" />
        {/* La cloche du bord */}
        <path d="M200 74 h-20 v6" fill="none" stroke="#a9713f" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <g className={s.cloche}>
          <circle cx="180" cy="104" r="4.500" fill="#a8761a" />
          <path d="M180 80 c8 0 10 6 10.500 12 c.4 5 2 7 4.500 9.500 h-30 c2.500-2.500 4.100-4.500 4.500-9.500 c.5-6 2.500-12 10.500-12 Z" fill="#f2b53a" />
          <path d="M173 98 c.5-7 1-11 4-14" fill="none" stroke="#ffe7a6" strokeWidth="3" strokeLinecap="round" />
        </g>
      </g>
      <path d={`${LISSE} V177 H0 Z`} fill="#35508a" />
      <path d={LISSE} className={s.lisse} />
      {[40, 356].map((x) => (
        <g key={x} transform={`translate(${x} ${x < 100 ? 152 : 124})`}>
          <circle r="4" fill="#dcc190" />
        </g>
      ))}
    </svg>
  );
}

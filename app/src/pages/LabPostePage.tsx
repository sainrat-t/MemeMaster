/**
 * Labo du mini-jeu de tri chez Floyd (`/lab/poste`, options `?graine=…` et `?niveau=1` à `7`) : pour jouer sans compte.
 * `?planche=1` à `7` montre 24 colis de ce niveau ; `?planche=formes`, `defauts`, `timbres` ou `indices`, tout ce qui existe.
 */
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useSearchParams } from 'react-router-dom';
import { MiniJeuPoste, type FinDeTri } from '../components/poste/MiniJeuPoste';
import { fabriquerColis3D } from '../components/poste/colis3d';
import { FORMES } from '../components/poste/formes';
import { INDICES, NIVEAUX, SEUILS, bobinesPour, creerColis, niveauPour, tirage, type SpecColis } from '../components/poste/regles';
import { brasDe } from '../monde/villageois';
import { libererRendu } from '../poc/scene/rendu3d.js';
import { creerEclairageStudio } from '../poc/scene/village/eclairageStudio.js';

/** Des colis choisis, tournés vers la caméra. `quoi` : un niveau (1 à 7), « indices », « formes », « defauts » ou « timbres ». */
function specsPlanche(quoi: string): SpecColis[] {
  const r = tirage(3);
  const lot = (niveau: number, n: number) => {
    const l: SpecColis[] = [];
    for (let i = 0; i < n; i++) l.push(creerColis(i + 1, niveau, r, l[i - 1]));
    return l;
  };
  if (quoi === 'indices') return INDICES.map((indice, i) => ({ ...lot(0, 1)[0], index: i, forme: 'boite', indice, faceIndice: 3, faceTimbre: 2, defaut: null, faceDefaut: null }));
  if (quoi === 'formes') return NIVEAUX.flatMap((n, i) => (i < 5 ? n.formes.map((forme) => ({ ...lot(i, 1)[0], forme, faceIndice: 0, faceTimbre: 1, leurres: [], defaut: null, faceDefaut: null })) : []));
  if (quoi === 'timbres') {
    // Vrai, faux, faux déguisé, puis les trois façons d'oublier le timbre
    const cas = [[0, null], [3, 'faux_timbre'], [6, 'faux_timbre'], [0, 'sans_timbre'], [2, 'sans_timbre'], [6, 'sans_timbre']] as const;
    return cas.map(([niveau, defaut]) => ({ ...lot(0, 1)[0], niveau, forme: 'large', leurres: [], defaut, faceIndice: 4, faceTimbre: 3, faceDefaut: defaut && 3, decaleTimbre: [0, 0] }));
  }
  if (quoi === 'defauts') return NIVEAUX.flatMap((n, i) => [...new Set(n.defauts)].map((d) => lot(i, 400).find((c) => c.defaut === d)!));
  return lot(Math.min(7, Math.max(1, Number(quoi) || 1)) - 1, 24);
}

/** Angle qui montre la face à juger : le défaut, sinon l'autocollant. */
function versFace(c: SpecColis, timbre: boolean): THREE.Quaternion {
  const f = FORMES[c.forme].facettes[timbre ? c.faceTimbre : (c.faceDefaut ?? c.faceIndice)];
  const repere = new THREE.Matrix4().makeBasis(...([f.u, f.v, f.n].map((a) => new THREE.Vector3(...a)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3]));
  return new THREE.Quaternion().setFromRotationMatrix(repere.transpose());
}

function Planche({ quoi }: { quoi: string }) {
  const toile = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = toile.current!;
    const rendu = new THREE.WebGLRenderer({ canvas, antialias: true });
    rendu.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    rendu.toneMapping = THREE.ACESFilmicToneMapping;
    const [l, h] = [window.innerWidth, window.innerHeight];
    rendu.setSize(l, h, false);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#8a6a4c');
    creerEclairageStudio(scene, 0.62);
    const specs = specsPlanche(quoi);
    const colis = specs.map(fabriquerColis3D);
    const poses = specs.map((c) => (quoi === 'formes' ? new THREE.Quaternion() : versFace(c, quoi === 'timbres')));
    const [balance, angle] = [new THREE.Quaternion(), new THREE.Euler()];
    const colonnes = Math.max(3, Math.round(Math.sqrt((colis.length * l) / h)));
    const rangs = Math.ceil(colis.length / colonnes);
    const pas = 1.62;
    const cam = new THREE.OrthographicCamera();
    const demi = Math.max((rangs * pas) / 2, ((colonnes * pas) / 2) * (h / l));
    Object.assign(cam, { left: (-demi * l) / h, right: (demi * l) / h, top: demi, bottom: -demi, near: 0.1, far: 30 });
    cam.position.set(0, 0, 10);
    cam.updateProjectionMatrix();
    colis.forEach((c, i) => {
      c.groupe.position.set(((i % colonnes) - (colonnes - 1) / 2) * pas, ((rangs - 1) / 2 - Math.floor(i / colonnes)) * pas, 0);
      scene.add(c.groupe);
    });
    let raf = 0;
    const boucle = (ms: number) => {
      raf = requestAnimationFrame(boucle);
      balance.setFromEuler(angle.set(0.36, -0.42 + Math.sin(ms / 1400) * 0.22, 0));
      colis.forEach((c, i) => {
        c.groupe.quaternion.multiplyQuaternions(balance, poses[i]);
        c.maj(ms / 1000);
      });
      rendu.render(scene, cam);
    };
    raf = requestAnimationFrame(boucle);
    return () => {
      cancelAnimationFrame(raf);
      colis.forEach((c) => c.liberer());
      libererRendu(rendu);
    };
  }, [quoi]);
  return <canvas ref={toile} style={{ position: 'fixed', inset: 0, width: '100%', height: '100%' }} />;
}

export function LabPostePage() {
  const [q] = useSearchParams();
  const [graine, setGraine] = useState(() => Number(q.get('graine') ?? (Date.now() % 100000)));
  const [fin, setFin] = useState<FinDeTri | null>(null);

  const planche = q.get('planche');
  if (planche) return <Planche quoi={planche} />;

  if (fin) {
    return (
      <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24, background: 'var(--page)', color: 'var(--ink)' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, maxWidth: 380, width: '100%', padding: 24, border: '2px solid var(--line)', borderRadius: 24, background: 'var(--surface)', textAlign: 'center' }}>
          <h2 style={{ margin: 0, font: '600 28px/1.1 var(--font-display)' }}>
            {fin.sorted_count} colis trié{fin.sorted_count > 1 ? 's' : ''}
          </h2>
          <strong>Niveau {niveauPour(fin.sorted_count) + 1} · +{bobinesPour(fin.sorted_count)} Bobines</strong>
          <p style={{ margin: 0, font: '700 15px/1.4 var(--font-text)', color: 'var(--ink-muted)' }}>
            Meilleure série ×{fin.best_combo} · {fin.errors_count} erreur{fin.errors_count > 1 ? 's' : ''}
          </p>
          <button
            type="button"
            className="ilec-btn ilec-btn--gold ilec-btn--block"
            onClick={() => {
              setFin(null);
              setGraine((g) => g + 1);
            }}
          >
            Rejouer une tournée
          </button>
        </div>
      </div>
    );
  }

  return <MiniJeuPoste key={graine} graine={graine} bras={brasDe(null)} depart={SEUILS[Number(q.get('niveau') ?? 1) - 1] ?? 0} reduit={false} onFin={setFin} />;
}

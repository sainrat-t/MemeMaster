// Labo de la pêche : le mini-jeu seul (?etage=0 à 13, ?graine=…, ?rare=1 pour les poissons exceptionnels), ou la planche des poissons (?planche=1 en pixels, ?planche=3d en volume),
// ou l'étreinte et la remontée image par image (?fin=espadon), ou le carnet et son ouverture (?carnet=1).
import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import * as THREE from 'three';
import { MiniJeuPeche, type FinDePeche } from '../components/peche/MiniJeuPeche';
import { dessiner } from '../components/peche/dessin';
import { PAR_NIVEAU, Partie } from '../components/peche/partie';
import { ESPECES, especeDe, rareteDe } from '../components/peche/poissons';
import { PALETTES, TAILLE, spritePoisson } from '../components/peche/sprites';
import type { FishingLogEntry, FishingState } from '../api/types';
import { creerPoisson3d, longueur3d } from '../monde/poisson3d';
import { vignettePoisson } from '../monde/vignettePoisson';
import { CarnetPechePage } from './CarnetPechePage';
import { libererRendu } from '../poc/scene/rendu3d.js';
import { creerEclairageStudio } from '../poc/scene/village/eclairageStudio.js';

/** Chaque poisson en pixels, sur l'eau de son étage, à côté de sa figurine. */
function Planche() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current!.replaceChildren(
      ...ESPECES.map((e) => {
        const c = document.createElement('div');
        const eau = document.createElement('div');
        eau.style.cssText = `background:${PALETTES[e.niveau].eau[0]};display:flex;align-items:center;justify-content:center;gap:8px;height:190px`;
        for (const image of spritePoisson(e).images) {
          const cv = document.createElement('canvas');
          [cv.width, cv.height] = [image.width, image.height];
          cv.getContext('2d')!.drawImage(image, 0, 0);
          cv.style.cssText = `width:${image.width * 4}px;margin:0 -44px;image-rendering:pixelated`;
          eau.append(cv);
        }
        const img = document.createElement('img');
        img.style.cssText = 'display:block;height:120px;margin:0 auto';
        void vignettePoisson(e).then((url) => url && (img.src = url));
        c.append(`${e.nom} · ${rareteDe(e)}`, img, eau);
        return c;
      }),
    );
  }, []);
  return <div ref={ref} style={{ position: 'fixed', inset: 0, overflow: 'auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(440px, 1fr))', gap: 8, padding: 8, background: '#fffdf7', color: '#33261c', textAlign: 'center' }} />;
}

/** Tous les poissons en 3D, comme dans les mains du joueur. */
function Planche3d({ seul, angle }: { seul: string | null; angle: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = ref.current!;
    const especes = ESPECES.filter((e) => !seul || seul.split(',').includes(e.id));
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    const [l, H] = seul ? [560, 400] : [250, 190];
    r.setPixelRatio(2);
    r.setSize(l, H);
    const cam = new THREE.PerspectiveCamera(26, l / H, 0.1, 20);
    const cases = especes.map((e) => {
      const scene = new THREE.Scene();
      creerEclairageStudio(scene, 0.62);
      const p = creerPoisson3d(e);
      scene.add(p.objet);
      const c = document.createElement('canvas');
      c.width = l * 2;
      c.height = H * 2;
      c.style.width = `${l}px`;
      const d = document.createElement('div');
      d.append(c, document.createElement('br'), e.nom);
      h.append(d);
      return { scene, p, x: c.getContext('2d')!, recul: longueur3d(e) };
    });
    let raf = 0;
    const image = (ms: number) => {
      raf = requestAnimationFrame(image);
      const t = ms / 1000;
      for (const { scene, p, x, recul } of cases) {
        p.nager(t, Math.max(0, Math.sin(t * 1.3) - 0.55) * 2);
        p.objet.rotation.y = angle || Math.sin(t * 0.6) * 0.5;
        cam.position.set(0, 0.12, recul * (seul ? 2.1 : 2.3) + 0.15);
        cam.lookAt(0, 0, 0);
        r.render(scene, cam);
        x.clearRect(0, 0, l * 2, H * 2);
        x.drawImage(r.domElement, 0, 0);
      }
    };
    raf = requestAnimationFrame(image);
    return () => {
      cancelAnimationFrame(raf);
      for (const { p } of cases) p.liberer();
      libererRendu(r);
      h.replaceChildren();
    };
  }, [seul, angle]);
  return <div ref={ref} style={{ position: 'fixed', inset: 0, overflow: 'auto', display: 'flex', flexWrap: 'wrap', gap: 4, padding: 8, background: '#8FCBE0', color: '#1d3b46', font: '13px sans-serif', textAlign: 'center' }} />;
}

function Fins({ id }: { id: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current!.replaceChildren(
      ...[0.1, 0.2, 0.45, 0.75, 1.3, 2].map((fin) => {
        const espece = especeDe(id) ?? ESPECES[0];
        const p = new Partie(3, [], espece.niveau * PAR_NIVEAU);
        p.ox = p.oy = p.cx = p.cy = 10;
        p.fini = 'prise';
        p.prise = { ...p.etage.poissons[0], espece, sens: 1 };
        const c = document.createElement('canvas');
        c.width = c.height = TAILLE;
        c.style.cssText = 'width:320px;image-rendering:pixelated';
        dessiner(c.getContext('2d')!, p, 3 + fin, fin, 0, false);
        return c;
      }),
    );
  }, [id]);
  return <div ref={ref} style={{ position: 'fixed', inset: 0, overflow: 'auto', display: 'flex', flexWrap: 'wrap', gap: 8 }} />;
}

/** Un carnet à moitié rempli, sans compte. */
const essaiCarnet = (): { etat: FishingState; prises: FishingLogEntry[] } => {
  const jour = (n: number) => new Date(Date.now() - n * 864e5).toISOString();
  const prises = ESPECES.filter((_, i) => i % 3 !== 2).map((e, i) => ({ species: e.id, size_cm: Math.round((e.cm[0] + e.cm[1]) / 2), depth: e.niveau * 40 + 12, bobines: 8 + e.niveau * 20, caught_at: jour(i), is_first: true, is_record: false }));
  return {
    etat: {
      has_rod: true, baits: 3, daily_baits: 3, best_depth: 120,
      catches: prises.map((p, i) => ({ species: p.species, count: 1 + (i % 4), best_cm: p.size_cm })),
      prices: Object.fromEntries(ESPECES.map((e) => [e.id, 8 + e.niveau * 20])),
    },
    prises,
  };
};

export function LabPechePage() {
  const [carnet] = useState(essaiCarnet);
  const [q] = useSearchParams();
  const [partie, setPartie] = useState(Number(q.get('graine') ?? Date.now() % 100000));
  const [fin, setFin] = useState<FinDePeche | null>(null);
  if (q.get('planche') === '3d') return <Planche3d seul={q.get('id')} angle={Number(q.get('angle') ?? 0)} />;
  if (q.has('planche')) return <Planche />;
  if (q.has('carnet'))
    return (
      <div className="mm-shell">
        <div className="mm-main"><CarnetPechePage essai={carnet} /></div>
      </div>
    );
  if (q.has('fin')) return <Fins id={q.get('fin')!} />;
  if (fin)
    return (
      <button type="button" style={{ position: 'fixed', inset: 0, fontSize: 24 }} onClick={() => { setFin(null); setPartie((n) => n + 1); }}>
        {fin.espece?.nom ?? 'Rien'} · {fin.profondeur} m
      </button>
    );
  return <MiniJeuPeche key={partie} graine={partie} depart={Number(q.get('etage') ?? 0)} rares={q.has('rare') ? ESPECES.filter((e) => e.exceptionnel).map((e) => e.id) : []} reduit={false} onFin={setFin} />;
}

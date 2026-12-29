/**
 * Rend les images de la maquette avec le vrai monde du jeu.
 * À copier dans app/src/_maquetteSeance.ts, puis dans la console du serveur Vite :
 *   (await import('/src/_maquetteSeance.ts')).rendre()
 * Les images partent vers http://localhost:4199/<nom>.
 */
import * as THREE from 'three';
import demo from './api/demoTapeReport.json';
import type { UserCard } from './api/types';
import { dessinSticker } from './components/cassette/apports';
import { vignetteCassette } from './monde/cassettesEchange';
import { creerSalle } from './monde/interieurs';
import { hauteurAssise, versVillageois } from './monde/villageois';
import { boiteSeance } from './monde/vues';
import { resolveTmdbPosterUrl } from './poc/cinemaMeta.js';

const PORT = 'http://localhost:4199/';
const envoyer = (nom: string, b: Blob) => fetch(PORT + nom, { method: 'POST', body: b });
const blob = (c: HTMLCanvasElement, t: string, q = 0.85) => new Promise<Blob>((f) => c.toBlob((b) => f(b!), t, q));

const PUBLIC = [
  ['lea', { espece: 'chat', fourrure: 1, tenue: 'confiseur', chapeau: 'casquette' }],
  ['thibaut', { espece: 'lapin', fourrure: 0, tenue: 'ouvreur', chapeau: 'beret' }],
  ['lowres', { espece: 'chien', fourrure: 0, tenue: 'mariniere', chapeau: null }],
] as const;

export async function rendre(): Promise<string> {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  for (const n of [1, 2, 3, 4, 5] as const) {
    r.setSize(810, 1440, false);
    const v = creerSalle(n);
    v.affiches([], [1, 2, 3, 4, 5].map((k) => ({ salle: k, titre: ' ', url: null })) as never);
    v.maj(0.016, 1, new THREE.Vector3(0, 0, 6), 5);
    const cam = new THREE.PerspectiveCamera(58, 9 / 16, 0.1, 80);
    cam.position.set(0, 4.35, 13.6);
    cam.lookAt(0, 0.75, 1.2);
    cam.updateMatrixWorld();
    r.render(v.scene, cam);
    await envoyer(`salle${n}.webp`, await blob(r.domElement, 'image/webp', 0.86));
    v.detruire();
  }
  // Le public, de dos
  r.setSize(300, 360, false);
  r.setClearColor(0, 0);
  for (const [nom, avatar] of PUBLIC) {
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xfff2e0, 0x6a3a3a, 1.9));
    const l = new THREE.DirectionalLight(0xffe2b8, 1.1);
    l.position.set(-2, 4, 3);
    scene.add(l);
    const p = versVillageois(avatar as never);
    p.group.rotation.y = Math.PI;
    scene.add(p.group);
    const cam = new THREE.PerspectiveCamera(19, 300 / 360, 0.1, 30);
    cam.position.set(0, 1.75, 5.6);
    cam.lookAt(0, 0.92, 0);
    for (const [pose, duree, nom2] of [['assis', 0.6, 'assis'], ['saluer', 0.45, 'bravo1'], ['saluer', 0.62, 'bravo2'], ['danser', 0.2, 'danse1'], ['danser', 0.5, 'danse2']] as const) {
      p.play(pose as never);
      p.group.position.y = pose === 'assis' ? hauteurAssise(0.32) : 0;
      for (let t = 0; t < duree; t += 0.02) p.update(0.02);
      r.render(scene, cam);
      await envoyer(`${nom}-${nom2}.webp`, await blob(r.domElement, 'image/webp', 0.9));
    }
    // Le visage, pour la jauge finale
    p.group.rotation.y = 0;
    p.play('assis' as never);
    p.group.position.y = 0;
    for (let t = 0; t < 0.6; t += 0.02) p.update(0.02);
    const gros = new THREE.PerspectiveCamera(11, 1, 0.1, 30);
    gros.position.set(0, 1.35, 5.6);
    gros.lookAt(0, 1.2, 0);
    r.setSize(120, 120, false);
    r.render(scene, gros);
    await envoyer(`${nom}-face.webp`, await blob(r.domElement, 'image/webp', 0.9));
    r.setSize(300, 360, false);
  }
  r.dispose();
  r.forceContextLoss();
  for (const sl of demo.report.lineup_score.breakdown.slots) {
    const url = await vignetteCassette({
      id: `maquette-${sl.video_id}`, video_id: sl.video_id, film_id: sl.film_id, rarity_at_pull: sl.rarity_at_pull, current_rarity: sl.current_rarity,
      holo_variant: sl.case_finish_code, case_finish_code: sl.case_finish_code, stickers: [],
      short: { video_id: sl.video_id, clean_title: sl.title, poster_path: sl.poster_path, theme: '', film_status: sl.film_status },
    } as unknown as UserCard);
    if (url) await envoyer(`cassette${sl.room_number}.png`, await (await fetch(url)).blob());
    const a = resolveTmdbPosterUrl(sl.poster_path);
    if (a) await envoyer(`affiche${sl.room_number}.jpg`, await (await fetch(a.replace('/w500/', '/w342/'))).blob());
    for (const st of sl.stickers as { code: string; reason: string; copied_code?: string }[]) {
      const param = st.copied_code ? null : (st.reason.match(/\(([^)\d]+)\)/)?.[1] ?? null);
      const u = dessinSticker(st.code, param);
      if (u) await envoyer(`sticker-${st.code}.png`, await (await fetch(u)).blob());
    }
  }
  return JSON.stringify(boiteSeance());
}

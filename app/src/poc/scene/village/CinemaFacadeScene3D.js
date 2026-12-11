/**
 * Scène 3D toon légère « La place » pour l'Accueil (`HomePage.tsx`).
 *
 * 100 % pilotée par props (`programmationEnCours`, `momentDuJour`, `avatar`) — zéro fetch interne.
 * Tous les matériaux décor passent par `materialFactory.js` en mode toon 4 paliers `[150, 198, 232, 255]`.
 *
 * Éléments :
 *  - Pelouse village, chemin dallé, sapins & buissons toon (palette b3.html)
 *  - Façade crème du petit cinéma, toit terracotta, guichet latéral, porte cintrée, hublots
 *  - Marquise ardoise à 9 ampoules lumineuses + 5 cadres d'affiches de la programmation en cours
 *  - Boby en uniforme de groom devant le guichet (+ villageois du joueur s'il est configuré)
 *  - Ambiance ciel + lumière pilotée par `momentDuJour` (`jour` / `soir` / `nuit`)
 */

import * as THREE from 'three';
import { createStandardMaterial } from '../materialFactory.js';
import { createVillageois } from './Villageois3D.js';
import { getEspeceSpec, isEspeceLancement } from './especes.js';

const ROOM_ACCENT_HEX = ['#C8925A', '#4675A8', '#6E5A9E', '#E8879B', '#E8A825'];

function toonMat(params) {
  return createStandardMaterial(params, { mode: 'toon' });
}

function createSkyTexture(moment) {
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (moment === 'nuit') {
    g.addColorStop(0.0, '#121C33');
    g.addColorStop(0.65, '#1D2D4F');
    g.addColorStop(1.0, '#2B3D59');
  } else if (moment === 'soir') {
    g.addColorStop(0.0, '#8E6DB8');
    g.addColorStop(0.58, '#F4A97E');
    g.addColorStop(1.0, '#FBD3A4');
  } else {
    g.addColorStop(0.0, '#A9D9F2');
    g.addColorStop(0.68, '#CBE9F8');
    g.addColorStop(1.0, '#E8F6FC');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  if (moment === 'nuit') {
    // Étoiles douces & croissant de lune doré
    const stars = [
      [48, 34, 2.2], [96, 62, 1.6], [148, 28, 2.0], [212, 52, 1.5],
      [274, 30, 1.8], [336, 46, 2.2], [398, 26, 1.5], [462, 56, 1.9],
      [76, 98, 1.4], [188, 90, 1.6], [312, 84, 1.4], [438, 96, 1.7],
    ];
    ctx.fillStyle = '#FFF6D8';
    for (const [x, y, r] of stars) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FFE9A8';
    ctx.beginPath();
    ctx.arc(426, 54, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#182542';
    ctx.beginPath();
    ctx.arc(434, 49, 15, 0, Math.PI * 2);
    ctx.fill();
  } else if (moment === 'soir') {
    ctx.fillStyle = 'rgba(255, 233, 168, 0.82)';
    ctx.beginPath();
    ctx.arc(96, 154, 28, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGrassTexture() {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#7BC952';
  ctx.fillRect(0, 0, S, S);
  const drawTuft = (x, y, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r * 0.85, y + r * 0.65);
    ctx.lineTo(x - r * 0.85, y + r * 0.65);
    ctx.closePath();
    ctx.fill();
  };
  drawTuft(32, 34, 14, '#68B643');
  drawTuft(96, 98, 14, '#68B643');
  drawTuft(96, 34, 10, '#8AD662');
  drawTuft(32, 98, 10, '#8AD662');
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 10);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSignTexture(text, bgHex = '#2B3D59', fgHex = '#E8A825') {
  const W = 256;
  const H = 64;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = fgHex;
  ctx.font = '700 30px Fredoka, Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, W / 2, H / 2 + 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPosterFallbackTexture(roomNumber, title = null) {
  const W = 192;
  const H = 288;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  if (title) {
    ctx.fillStyle = ROOM_ACCENT_HEX[(roomNumber - 1) % ROOM_ACCENT_HEX.length];
    ctx.fillRect(0, 0, W, H);

    // Subtle decorative emblem
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.arc(W / 2, H * 0.38, 42, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 20px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const shortTitle = title.length > 26 ? `${title.slice(0, 24)}…` : title;
    const words = shortTitle.split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length <= 13) {
        cur = (cur + ' ' + w).trim();
      } else {
        if (cur) lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    lines.slice(0, 3).forEach((ln, idx) => {
      ctx.fillText(ln, W / 2, H * 0.36 + (idx - (Math.min(lines.length, 3) - 1) / 2) * 26);
    });
  } else {
    // Cadre vide crème pointillé (fidèle à b3.html)
    ctx.fillStyle = '#FFF5D8';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#BFB6A3';
    ctx.lineWidth = 6;
    ctx.setLineDash([12, 10]);
    ctx.strokeRect(14, 14, W - 28, H - 64);
    ctx.setLineDash([]);
    ctx.fillStyle = '#BFB6A3';
    ctx.font = '700 68px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(roomNumber), W / 2, H * 0.44);
  }

  // Bandeau numéro en bas
  ctx.fillStyle = 'rgba(43, 61, 89, 0.78)';
  ctx.fillRect(0, H - 42, W, 42);
  ctx.fillStyle = '#FEF4D6';
  ctx.font = '700 22px Fredoka, Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`SALLE ${roomNumber}`, W / 2, H - 20);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildFirTree(scale = 1.0) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.10, 0.13, 0.45, 8),
    toonMat({ color: '#7D5336' }),
  );
  trunk.position.y = 0.22;
  g.add(trunk);

  const cone1 = new THREE.Mesh(
    new THREE.ConeGeometry(0.62, 1.05, 10),
    toonMat({ color: '#3B854F' }),
  );
  cone1.position.y = 0.88;
  g.add(cone1);

  const cone2 = new THREE.Mesh(
    new THREE.ConeGeometry(0.46, 0.92, 10),
    toonMat({ color: '#46965B' }),
  );
  cone2.position.y = 1.46;
  g.add(cone2);

  g.scale.setScalar(scale);
  return g;
}

function buildBush(scale = 1.0) {
  const g = new THREE.Group();
  const mat1 = toonMat({ color: '#5FA845' });
  const mat2 = toonMat({ color: '#7BC952' });
  const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), mat1);
  s1.position.set(0, 0.22, 0);
  g.add(s1);
  const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.20, 10, 8), mat2);
  s2.position.set(-0.18, 0.18, 0.08);
  g.add(s2);
  const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), mat1);
  s3.position.set(0.18, 0.17, 0.05);
  g.add(s3);
  g.scale.setScalar(scale);
  return g;
}

function buildCloud(scale = 1.0) {
  const g = new THREE.Group();
  const mat = toonMat({ color: '#FFFFFF' });
  const parts = [
    [0, 0, 0, 0.36],
    [-0.32, -0.06, 0, 0.26],
    [0.34, -0.05, 0, 0.28],
    [0.12, 0.16, 0, 0.24],
  ];
  for (const [x, y, z, r] of parts) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat);
    m.scale.set(1.15, 0.82, 0.6);
    m.position.set(x, y, z);
    g.add(m);
  }
  g.scale.setScalar(scale);
  return g;
}

function disposeTree(obj) {
  if (!obj) return;
  obj.traverse((node) => {
    if (node.isMesh) {
      if (node.geometry) node.geometry.dispose();
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const m of mats) {
        if (!m) continue;
        if (m.map && !m.userData?.keepMap) m.map.dispose?.();
        m.dispose?.();
      }
    }
  });
}

export class CinemaFacadeScene3D {
  constructor(canvas, { programmationEnCours = [], momentDuJour = 'jour', avatar = null, reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.reducedMotion = Boolean(reducedMotion);
    this._moment = momentDuJour;
    this._disposed = false;
    this._posterLoadToken = 0;
    this._avatarKey = '';

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'low-power',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 60);
    this.camera.position.set(0.0, 2.05, 7.25);
    this.camera.lookAt(0, 1.38, 0);

    // Lumières pilotées par momentDuJour
    this.hemiLight = new THREE.HemisphereLight(0xfffef8, 0x7bc952, 1.05);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff8e8, 1.35);
    this.keyLight.position.set(-4.2, 7.2, 5.8);
    this.scene.add(this.keyLight);

    this.marqueeLight = new THREE.PointLight(0xffe9a8, 0.0, 9.0, 1.4);
    this.marqueeLight.position.set(0, 1.95, 1.85);
    this.scene.add(this.marqueeLight);

    // Ciel & nuages
    this._skyTex = null;
    this.clouds = [];
    this.bulbMats = [];
    this.windowMats = [];
    this.posterMeshes = [];
    this.posterMats = [];
    this._doorSpillMat = null;

    this._buildEnvironment();
    this._buildCinemaFacade();

    // Boby devant le guichet (toujours présent en groom !)
    this.boby = createVillageois({
      espece: 'boby',
      fourrure: 0,
      tenue: 'groom',
      chapeau: null,
      expression: 'joyeux',
      objet: 'ticket',
    });
    this.boby.group.position.set(-1.32, 0, 1.56);
    this.boby.group.rotation.y = 0.28;
    this.boby.play('saluer');
    this.scene.add(this.boby.group);

    // Villageois du joueur (optionnel, si configuré)
    this.playerVillager = null;

    this._textureLoader = new THREE.TextureLoader();
    this._textureLoader.setCrossOrigin('anonymous');

    this.applyMoment(momentDuJour);
    this.updatePosters(programmationEnCours);
    this.updatePlayerAvatar(avatar);

    this._elapsed = 0;
    this._clock = new THREE.Clock();
    this._raf = 0;
    this._animate = this._animate.bind(this);
    this.resize();
    this._animate();
  }

  _buildEnvironment() {
    // Pelouse
    const grassMat = toonMat({ map: createGrassTexture() });
    const lawn = new THREE.Mesh(new THREE.CircleGeometry(14, 36), grassMat);
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.y = 0;
    this.scene.add(lawn);

    // Chemin dallé devant la porte
    const pathGeo = new THREE.BoxGeometry(1.18, 0.03, 3.2);
    const pathMat = toonMat({ color: '#E6D3A8' });
    const path = new THREE.Mesh(pathGeo, pathMat);
    path.position.set(0, 0.015, 2.15);
    this.scene.add(path);

    // Halos lumineux de porte la nuit sur le chemin
    this._doorSpillMat = new THREE.MeshBasicMaterial({
      color: 0xffd77a,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.8), this._doorSpillMat);
    spill.rotation.x = -Math.PI / 2;
    spill.position.set(0, 0.035, 1.75);
    this.scene.add(spill);

    // Sapins & buissons encadrant la place
    const leftFir = buildFirTree(1.22);
    leftFir.position.set(-3.25, 0, -0.5);
    this.scene.add(leftFir);

    const leftFir2 = buildFirTree(0.92);
    leftFir2.position.set(-3.85, 0, 0.75);
    this.scene.add(leftFir2);

    const rightFir = buildFirTree(1.28);
    rightFir.position.set(3.32, 0, -0.35);
    this.scene.add(rightFir);

    const rightFir2 = buildFirTree(0.96);
    rightFir2.position.set(3.9, 0, 0.85);
    this.scene.add(rightFir2);

    const bushL = buildBush(0.92);
    bushL.position.set(-2.32, 0, 0.95);
    this.scene.add(bushL);

    const bushR = buildBush(0.95);
    bushR.position.set(2.26, 0, 0.92);
    this.scene.add(bushR);

    // Nuages toon doux (visibles de jour)
    const cloud1 = buildCloud(0.95);
    cloud1.position.set(-2.4, 3.55, -2.8);
    this.scene.add(cloud1);
    const cloud2 = buildCloud(0.72);
    cloud2.position.set(2.6, 3.85, -3.2);
    this.scene.add(cloud2);
    this.clouds.push(cloud1, cloud2);
  }

  _buildCinemaFacade() {
    const facadeGroup = new THREE.Group();

    // Corps principal du cinéma (crème #FFF5D8 + soubassement #F1E2BF)
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(4.36, 2.86, 2.0),
      toonMat({ color: '#FFF5D8' }),
    );
    body.position.set(0, 1.43, -0.35);
    facadeGroup.add(body);

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(4.44, 0.44, 2.08),
      toonMat({ color: '#F1E2BF' }),
    );
    plinth.position.set(0, 0.22, -0.35);
    facadeGroup.add(plinth);

    // Toit terracotta arrondi + corniche
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(4.68, 0.42, 2.34),
      toonMat({ color: '#E8866C' }),
    );
    roof.position.set(0, 3.04, -0.32);
    facadeGroup.add(roof);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(4.78, 0.22, 2.42),
      toonMat({ color: '#D86F54' }),
    );
    trim.position.set(0, 2.80, -0.30);
    facadeGroup.add(trim);

    // Marquise ardoise (#2B3D59) + fronton "CINÉMA"
    const marquee = new THREE.Mesh(
      new THREE.BoxGeometry(2.42, 0.26, 0.72),
      toonMat({ color: '#2B3D59' }),
    );
    marquee.position.set(0, 1.48, 0.92);
    facadeGroup.add(marquee);

    const signMat = toonMat({ map: createSignTexture('CINÉMA', '#2B3D59', '#E8A825') });
    const signBox = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.34, 0.16), [
      toonMat({ color: '#2B3D59' }),
      toonMat({ color: '#2B3D59' }),
      toonMat({ color: '#2B3D59' }),
      toonMat({ color: '#2B3D59' }),
      signMat,
      toonMat({ color: '#2B3D59' }),
    ]);
    signBox.position.set(0, 1.72, 1.12);
    facadeGroup.add(signBox);

    // 9 ampoules sur le bandeau avant de la marquise
    const bulbGeo = new THREE.SphereGeometry(0.055, 10, 8);
    for (let i = 0; i < 9; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xfff5d8 });
      this.bulbMats.push(mat);
      const bulb = new THREE.Mesh(bulbGeo, mat);
      const x = -1.04 + (i / 8) * 2.08;
      bulb.position.set(x, 1.46, 1.30);
      facadeGroup.add(bulb);
    }

    // Porte cintrée en bois (#7D5336) + poignée dorée
    const doorMat = toonMat({ color: '#7D5336' });
    const doorRect = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.92, 0.12), doorMat);
    doorRect.position.set(0, 0.46, 0.64);
    facadeGroup.add(doorRect);

    const doorArch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.12, 18),
      doorMat,
    );
    doorArch.rotation.x = Math.PI / 2;
    doorArch.position.set(0, 0.92, 0.64);
    facadeGroup.add(doorArch);

    const handle = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 10, 8),
      toonMat({ color: '#E8A825' }),
    );
    handle.position.set(0.24, 0.64, 0.72);
    facadeGroup.add(handle);

    // 2 fenêtres hublots (gauche & droite)
    const rimMat = toonMat({ color: '#D9A066' });
    for (const wx of [-1.42, 1.42]) {
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 18), rimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(wx, 0.88, 0.66);
      facadeGroup.add(rim);

      const winMat = new THREE.MeshBasicMaterial({ color: 0xbfe3f5 });
      this.windowMats.push(winMat);
      const pane = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.10, 18), winMat);
      pane.rotation.x = Math.PI / 2;
      pane.position.set(wx, 0.88, 0.67);
      facadeGroup.add(pane);
    }

    // Petit comptoir Guichet à gauche où Boby accueille les joueurs
    const boothGroup = new THREE.Group();
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.56, 0.44),
      toonMat({ color: '#C8925A' }),
    );
    counter.position.set(0, 0.28, 0);
    boothGroup.add(counter);

    const ledge = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.07, 0.52),
      toonMat({ color: '#A87842' }),
    );
    ledge.position.set(0, 0.58, 0);
    boothGroup.add(ledge);

    const miniSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.17, 0.06),
      [
        toonMat({ color: '#2B3D59' }),
        toonMat({ color: '#2B3D59' }),
        toonMat({ color: '#2B3D59' }),
        toonMat({ color: '#2B3D59' }),
        toonMat({ map: createSignTexture('GUICHET', '#2B3D59', '#E8A825') }),
        toonMat({ color: '#2B3D59' }),
      ],
    );
    miniSign.position.set(0, 0.36, 0.23);
    boothGroup.add(miniSign);

    boothGroup.position.set(-1.72, 0, 1.06);
    boothGroup.rotation.y = 0.24;
    facadeGroup.add(boothGroup);

    // 5 cadres d'affiches de la programmation en cours sur le haut de la façade
    const frameMat = toonMat({ color: '#2B3D59' });
    const posterXs = [-1.62, -0.81, 0, 0.81, 1.62];
    for (let i = 0; i < 5; i++) {
      const x = posterXs[i];
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.94, 0.08), frameMat);
      frame.position.set(x, 2.22, 0.66);
      facadeGroup.add(frame);

      const fallbackTex = createPosterFallbackTexture(i + 1, null);
      const pMat = toonMat({
        map: fallbackTex,
        emissive: new THREE.Color('#000000'),
        emissiveIntensity: 0.0,
      });
      this.posterMats.push(pMat);
      const pMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.86), pMat);
      pMesh.position.set(x, 2.22, 0.71);
      this.posterMeshes.push(pMesh);
      facadeGroup.add(pMesh);
    }

    this.scene.add(facadeGroup);
  }

  applyMoment(moment = 'jour') {
    const clean = moment === 'nuit' || moment === 'soir' ? moment : 'jour';
    this._moment = clean;

    if (this._skyTex) {
      this._skyTex.dispose();
    }
    this._skyTex = createSkyTexture(clean);
    this.scene.background = this._skyTex;

    const showClouds = clean === 'jour';
    for (const c of this.clouds) {
      c.visible = showClouds;
    }

    if (clean === 'nuit') {
      this.hemiLight.color.setHex(0x6b84b8);
      this.hemiLight.groundColor.setHex(0x1b2d3b);
      this.hemiLight.intensity = 0.62;
      this.keyLight.color.setHex(0x8faee0);
      this.keyLight.intensity = 0.68;
      this.keyLight.position.set(3.5, 6.8, 5.2);
      this.marqueeLight.intensity = 1.65;

      for (const m of this.windowMats) m.color.setHex(0xffd77a);
      for (const m of this.bulbMats) m.color.setHex(0xfff6d8);
      for (const m of this.posterMats) {
        m.emissive.setHex(0xffe9a8);
        m.emissiveIntensity = 0.28;
      }
      if (this._doorSpillMat) this._doorSpillMat.opacity = 0.34;
    } else if (clean === 'soir') {
      this.hemiLight.color.setHex(0xffd3a6);
      this.hemiLight.groundColor.setHex(0x6e5a78);
      this.hemiLight.intensity = 0.92;
      this.keyLight.color.setHex(0xffbe80);
      this.keyLight.intensity = 1.15;
      this.keyLight.position.set(-5.2, 4.2, 5.2);
      this.marqueeLight.intensity = 1.1;

      for (const m of this.windowMats) m.color.setHex(0xffe9a8);
      for (const m of this.bulbMats) m.color.setHex(0xffe9a8);
      for (const m of this.posterMats) {
        m.emissive.setHex(0xffe9a8);
        m.emissiveIntensity = 0.14;
      }
      if (this._doorSpillMat) this._doorSpillMat.opacity = 0.14;
    } else {
      this.hemiLight.color.setHex(0xfffef8);
      this.hemiLight.groundColor.setHex(0x7bc952);
      this.hemiLight.intensity = 1.08;
      this.keyLight.color.setHex(0xfff8eb);
      this.keyLight.intensity = 1.32;
      this.keyLight.position.set(-4.2, 7.2, 5.8);
      this.marqueeLight.intensity = 0.0;

      for (const m of this.windowMats) m.color.setHex(0xbfe3f5);
      for (const m of this.bulbMats) m.color.setHex(0xfff5d8);
      for (const m of this.posterMats) {
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0.0;
      }
      if (this._doorSpillMat) this._doorSpillMat.opacity = 0.0;
    }
  }

  updatePosters(programmationEnCours = []) {
    const token = ++this._posterLoadToken;
    const byRoom = new Map();
    if (Array.isArray(programmationEnCours)) {
      for (const item of programmationEnCours) {
        if (item && typeof item.salle === 'number') {
          byRoom.set(item.salle, item);
        }
      }
    }

    for (let i = 0; i < 5; i++) {
      const roomNum = i + 1;
      const mat = this.posterMats[i];
      if (!mat) continue;
      const entry = byRoom.get(roomNum) || null;
      const title = entry?.title || null;
      const posterUrl = entry?.posterUrl || null;

      // Applique immédiatement un fallback propre (numéroté ou titre)
      const prevMap = mat.map;
      mat.map = createPosterFallbackTexture(roomNum, title);
      mat.needsUpdate = true;
      if (prevMap) prevMap.dispose();

      if (posterUrl) {
        this._textureLoader.load(
          posterUrl,
          (loadedTex) => {
            if (this._disposed || token !== this._posterLoadToken) {
              loadedTex.dispose();
              return;
            }
            loadedTex.colorSpace = THREE.SRGBColorSpace;
            const old = mat.map;
            mat.map = loadedTex;
            mat.needsUpdate = true;
            if (old) old.dispose();
          },
          undefined,
          () => {
            // garde le fallback propre en cas d'erreur réseau
          },
        );
      }
    }
  }

  updatePlayerAvatar(avatar) {
    const valid =
      avatar &&
      typeof avatar === 'object' &&
      typeof avatar.espece === 'string' &&
      isEspeceLancement(avatar.espece);

    const key = valid
      ? `${avatar.espece}|${avatar.fourrure ?? 0}|${avatar.tenue || 'ouvreur'}|${avatar.chapeau || ''}|${avatar.accessoire || ''}`
      : 'none';

    if (key === this._avatarKey) return;
    this._avatarKey = key;

    if (this.playerVillager) {
      this.scene.remove(this.playerVillager.group);
      this.playerVillager.dispose();
      this.playerVillager = null;
    }

    if (!valid) return;

    const spec = getEspeceSpec(avatar.espece);
    const maxFur = Math.max(0, (spec.fourrures?.length || 1) - 1);
    const fourrure =
      typeof avatar.fourrure === 'number'
        ? Math.max(0, Math.min(maxFur, Math.round(avatar.fourrure)))
        : 0;
    const allowedTenues = new Set(['aucune', 'ouvreur', 'projectionniste', 'confiseur']);
    const tenue = allowedTenues.has(avatar.tenue) ? avatar.tenue : 'ouvreur';
    const allowedHats = new Set(['casquette', 'beret']);
    const chapeau = allowedHats.has(avatar.chapeau) ? avatar.chapeau : null;
    const allowedAcc = new Set(['popcorn', 'ticket', 'cassette']);
    const objet = allowedAcc.has(avatar.accessoire) ? avatar.accessoire : null;

    const v = createVillageois({
      espece: avatar.espece,
      fourrure,
      tenue,
      chapeau,
      expression: 'joyeux',
      objet,
    });
    v.group.position.set(1.16, 0, 1.62);
    v.group.rotation.y = -0.32;
    v.play(objet ? 'tenir' : 'repos');
    this.scene.add(v.group);
    this.playerVillager = v;
  }

  updateProps({ programmationEnCours, momentDuJour, avatar, reducedMotion }) {
    if (reducedMotion !== undefined) {
      this.reducedMotion = Boolean(reducedMotion);
    }
    if (momentDuJour && momentDuJour !== this._moment) {
      this.applyMoment(momentDuJour);
    }
    if (programmationEnCours !== undefined) {
      this.updatePosters(programmationEnCours);
    }
    if (avatar !== undefined) {
      this.updatePlayerAvatar(avatar);
    }
  }

  resize() {
    if (this._disposed || !this.canvas) return;
    const parent = this.canvas.parentElement;
    const w = Math.max(1, parent ? parent.clientWidth : this.canvas.clientWidth || 360);
    const h = Math.max(1, parent ? parent.clientHeight : this.canvas.clientHeight || 200);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _animate() {
    if (this._disposed) return;
    this._raf = requestAnimationFrame(this._animate);
    const dt = Math.min(this._clock.getDelta(), 0.1);

    if (!this.reducedMotion) {
      this._elapsed += dt;
      this.boby?.update(dt);
      this.playerVillager?.update(dt);

      // Doux mouvement des nuages
      if (this._moment === 'jour') {
        this.clouds.forEach((c, idx) => {
          c.position.x += dt * (idx === 0 ? 0.08 : 0.055);
          if (c.position.x > 4.2) c.position.x = -4.2;
        });
      }

      // Scintillement doux des ampoules de la marquise le soir et la nuit
      if (this._moment === 'soir' || this._moment === 'nuit') {
        this.bulbMats.forEach((mat, i) => {
          const wave = 0.72 + 0.28 * Math.sin(this._elapsed * 3.2 + i * 0.75);
          mat.color.setRGB(1.0 * wave, 0.91 * wave, 0.66 * wave);
        });
      }

      // Respirations caméra ultra subtiles
      this.camera.position.x = Math.sin(this._elapsed * 0.35) * 0.14;
      this.camera.lookAt(0, 1.38, 0);
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    cancelAnimationFrame(this._raf);
    if (this.boby) {
      this.scene.remove(this.boby.group);
      this.boby.dispose();
      this.boby = null;
    }
    if (this.playerVillager) {
      this.scene.remove(this.playerVillager.group);
      this.playerVillager.dispose();
      this.playerVillager = null;
    }
    if (this._skyTex) {
      this._skyTex.dispose();
      this._skyTex = null;
    }
    disposeTree(this.scene);
    this.renderer.dispose();
  }
}

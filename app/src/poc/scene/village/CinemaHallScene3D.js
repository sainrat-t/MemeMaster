/**
 * Scène 3D toon « Le Hall 3D » pour l'onglet CINÉMA (`CineClubPage.tsx`).
 *
 * Diorama foyer cinéma chaleureux :
 *  - Murs velours bordeaux, boiseries noyer, 2 appliques murales dorées
 *  - Tableau d'affichage Ciné-Club encadré sur le mur du fond (cliquable)
 *  - Parquet miel + tapis ovale tressé au centre
 *  - Jusqu'à 3 villageois 3D (le joueur + ses amis du Ciné-Club, ou Boby en accueil si pas encore de club)
 *  - Raycast clic sur chaque villageois ou sur le tableau + projection 2D pour étiquettes de pseudo
 */

import * as THREE from 'three';
import { ACCESSOIRES, CHAPEAUX, TENUES } from './vestiaire.js';
import { createStandardMaterial } from '../materialFactory.js';
import { createVillageois } from './Villageois3D.js';
import { getEspeceSpec, isEspeceLancement } from './especes.js';
import { libererRendu } from '../rendu3d.js';

function toonMat(params) {
  return createStandardMaterial(params, { mode: 'toon' });
}

function createFloorPlanksTexture() {
  const W = 256;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#A86E3B';
  ctx.fillRect(0, 0, W, H);
  const rows = 6;
  const rh = H / rows;
  const shades = ['#B57B45', '#A66B38', '#BC824C', '#9E6433'];
  for (let i = 0; i < rows; i++) {
    ctx.fillStyle = shades[i % shades.length];
    ctx.fillRect(0, i * rh, W, rh - 2);
    ctx.fillStyle = '#6E4429';
    ctx.fillRect(0, (i + 1) * rh - 2, W, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createOvalRugTexture() {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#C9A574';
  ctx.fillRect(0, 0, S, S);
  const rings = ['#DEC296', '#BE9764', '#D1B182', '#B58D59', '#E6CFA7'];
  for (let r = 122; r >= 12; r -= 12) {
    ctx.strokeStyle = rings[(r / 12) % rings.length | 0];
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createClubBoardTexture(clubName = 'CINÉ-CLUB', rows = []) {
  const W = 384;
  const H = 288;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Fond liège / parchemin chaud
  ctx.fillStyle = '#D8B788';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#FAF4E6';
  ctx.fillRect(14, 14, W - 28, H - 28);
  ctx.strokeStyle = '#B58152';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, W - 28, H - 28);

  // Titre du tableau
  ctx.fillStyle = '#4B2D1B';
  ctx.font = '700 22px Fredoka, Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cleanTitle = (clubName || 'CINÉ-CLUB').toUpperCase().slice(0, 22);
  ctx.fillText(cleanTitle, W / 2, 42);

  ctx.strokeStyle = '#E4B65B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(42, 62);
  ctx.lineTo(W - 42, 62);
  ctx.stroke();

  const list = rows.slice(0, 4);
  if (list.length === 0) {
    ctx.fillStyle = '#745842';
    ctx.font = '600 18px Nunito, sans-serif';
    ctx.fillText('Ligue privée entre amis', W / 2, 138);
    ctx.fillText('4 à 20 joueurs · 8 semaines', W / 2, 170);
  } else {
    list.forEach((r, idx) => {
      const y = 98 + idx * 42;
      ctx.fillStyle = idx === 0 ? '#FDF5DE' : '#F3E9D4';
      ctx.fillRect(28, y - 15, W - 56, 32);

      ctx.fillStyle = '#3C2618';
      ctx.font = '700 17px Fredoka, Nunito, sans-serif';
      ctx.textAlign = 'left';
      const label = `${r.rank || idx + 1}. ${(r.label || '').slice(0, 14)}`;
      ctx.fillText(label, 40, y + 2);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#74222C';
      ctx.fillText(`${Math.round(r.score || 0).toLocaleString('fr-FR')} pts`, W - 40, y + 2);
    });
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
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

const FALLBACK_SPECIES = ['lapin', 'chat', 'ours', 'chien', 'mouton', 'souris', 'crocodile'];

export class CinemaHallScene3D {
  constructor(
    canvas,
    {
      clubName = 'CINÉ-CLUB',
      members = [],
      reducedMotion = false,
      onSelectMember = null,
      onTapBoard = null,
      onLabelsUpdate = null,
    } = {},
  ) {
    this.canvas = canvas;
    this.reducedMotion = Boolean(reducedMotion);
    this._onSelectMember = onSelectMember;
    this._onTapBoard = onTapBoard;
    this._onLabelsUpdate = onLabelsUpdate;
    this._disposed = false;
    this._membersKey = '';
    this._boardKey = '';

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
    this.scene.background = new THREE.Color('#4E1820');

    this.camera = new THREE.PerspectiveCamera(35, 9 / 16, 0.1, 35);
    this._baseCamPos = new THREE.Vector3(0, 1.38, 4.95);
    this._lookTarget = new THREE.Vector3(0, 0.92, 0);

    // Lumières chaudes de hall de cinéma
    const hemi = new THREE.HemisphereLight(0xfff1d4, 0x5c2228, 1.12);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe8c2, 1.18);
    key.position.set(1.2, 4.5, 4.6);
    this.scene.add(key);

    for (const sx of [-1.45, 1.45]) {
      const pt = new THREE.PointLight(0xffde95, 0.95, 5.5, 1.6);
      pt.position.set(sx, 2.05, -0.75);
      this.scene.add(pt);
    }

    this.villagerEntries = [];
    this.boardMesh = null;
    this.boardMat = null;
    this.sconceMats = [];
    this._projVec = new THREE.Vector3();

    this._buildRoom();
    this.updateBoard(clubName, members);
    this.updateMembers(members);

    this._raycaster = new THREE.Raycaster();
    this._pointer = new THREE.Vector2();
    this._pointerDownPos = null;
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    canvas.addEventListener('pointerdown', this._onPointerDown);
    canvas.addEventListener('pointerup', this._onPointerUp);

    this._elapsed = 0;
    this._clock = new THREE.Clock();
    this._raf = 0;
    this._animate = this._animate.bind(this);
    this.resize();
    this._animate();
  }

  _onPointerDown(e) {
    this._pointerDownPos = { x: e.clientX, y: e.clientY };
  }

  _onPointerUp(e) {
    if (!this._pointerDownPos || this._disposed) return;
    const dx = e.clientX - this._pointerDownPos.x;
    const dy = e.clientY - this._pointerDownPos.y;
    this._pointerDownPos = null;
    if (Math.hypot(dx, dy) > 12) return;

    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this._pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this._pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this._raycaster.setFromCamera(this._pointer, this.camera);

    for (const entry of this.villagerEntries) {
      const hits = this._raycaster.intersectObject(entry.instance.group, true);
      if (hits.length > 0) {
        entry.instance.play('saluer');
        if (entry.playerId && this._onSelectMember) {
          this._onSelectMember(entry.playerId, entry.label);
        }
        return;
      }
    }

    if (this.boardMesh) {
      const bHits = this._raycaster.intersectObject(this.boardMesh, false);
      if (bHits.length > 0) {
        this._onTapBoard?.();
      }
    }
  }

  _buildRoom() {
    // Parquet miel
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 8),
      toonMat({ map: createFloorPlanksTexture() }),
    );
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    // Murs velours bordeaux (fond + côtés)
    const velvetWall = toonMat({ color: '#74222C' });
    const velvetSide = toonMat({ color: '#611C24' });
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(8, 5.2), velvetWall);
    backWall.position.set(0, 2.6, -1.45);
    this.scene.add(backWall);

    const sideL = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 5.2), velvetSide);
    sideL.rotation.y = Math.PI / 2;
    sideL.position.set(-2.4, 2.6, 1.0);
    this.scene.add(sideL);

    const sideR = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 5.2), velvetSide);
    sideR.rotation.y = -Math.PI / 2;
    sideR.position.set(2.4, 2.6, 1.0);
    this.scene.add(sideR);

    // Boiseries noyer en bas + colonnes verticales + corniche
    const wood = toonMat({ color: '#6E4429' });
    const darkWood = toonMat({ color: '#4B2D1B' });
    const wainscot = new THREE.Mesh(new THREE.BoxGeometry(8, 0.92, 0.1), wood);
    wainscot.position.set(0, 0.46, -1.42);
    this.scene.add(wainscot);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(8, 0.08, 0.14), darkWood);
    rail.position.set(0, 0.94, -1.4);
    this.scene.add(rail);

    for (const px of [-1.85, -1.05, 1.05, 1.85]) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.0, 0.1), darkWood);
      pilaster.position.set(px, 2.0, -1.41);
      this.scene.add(pilaster);
    }

    // Cadre du tableau Ciné-Club sur le mur du fond
    const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(1.78, 1.34, 0.1), wood);
    boardFrame.position.set(0, 1.92, -1.36);
    this.scene.add(boardFrame);

    this.boardMat = new THREE.MeshBasicMaterial({ map: createClubBoardTexture() });
    this.boardMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 1.18), this.boardMat);
    this.boardMesh.position.set(0, 1.92, -1.3);
    this.scene.add(this.boardMesh);

    // 2 appliques murales dorées
    const brass = toonMat({ color: '#E4B65B' });
    for (const sx of [-1.45, 1.45]) {
      const backplate = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 12), brass);
      backplate.rotation.x = Math.PI / 2;
      backplate.position.set(sx, 1.92, -1.4);
      this.scene.add(backplate);

      const shadeMat = new THREE.MeshBasicMaterial({ color: 0xfff2c6 });
      this.sconceMats.push(shadeMat);
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 0.22, 14), shadeMat);
      shade.position.set(sx, 2.06, -1.32);
      this.scene.add(shade);
    }

    // Tapis ovale tressé au centre
    const rug = new THREE.Mesh(
      new THREE.CylinderGeometry(1.38, 1.42, 0.03, 36),
      toonMat({ map: createOvalRugTexture() }),
    );
    rug.scale.set(1.05, 1, 0.65);
    rug.position.set(0, 0.015, 0.35);
    this.scene.add(rug);
  }

  updateBoard(clubName, members = []) {
    const key = `${clubName}|${(members || []).map((m) => `${m.label}:${m.score}`).join(',')}`;
    if (key === this._boardKey || !this.boardMat) return;
    this._boardKey = key;
    const prev = this.boardMat.map;
    this.boardMat.map = createClubBoardTexture(clubName, members);
    this.boardMat.needsUpdate = true;
    if (prev) prev.dispose();
  }

  updateMembers(members = []) {
    const list = Array.isArray(members) && members.length > 0 ? members.slice(0, 3) : [];
    const key = list
      .map((m) => `${m.playerId}|${m.label}|${JSON.stringify(m.avatar || null)}`)
      .join('||');
    if (key === this._membersKey) return;
    this._membersKey = key;

    for (const entry of this.villagerEntries) {
      this.scene.remove(entry.instance.group);
      entry.instance.dispose();
    }
    this.villagerEntries = [];

    // Si aucun membre fourni (pas encore de club), on met Boby en accueil + 1 villageois par défaut
    const effective =
      list.length > 0
        ? list
        : [
            {
              playerId: null,
              label: 'Boby',
              isBoby: true,
              avatar: null,
            },
          ];

    const layouts = {
      1: [[0, 0.36, 0]],
      2: [
        [-0.58, 0.34, 0.22],
        [0.58, 0.34, -0.22],
      ],
      3: [
        [-0.86, 0.32, 0.28],
        [0, 0.42, 0],
        [0.86, 0.32, -0.28],
      ],
    };
    const posArr = layouts[Math.min(3, effective.length)] || layouts[1];

    effective.forEach((m, idx) => {
      const [px, pz, ry] = posArr[idx];
      let inst;
      if (m.isBoby) {
        inst = createVillageois({
          espece: 'boby',
          fourrure: 0,
          tenue: 'groom',
          chapeau: null,
          expression: 'joyeux',
          objet: 'ticket',
        });
        inst.play('saluer');
      } else {
        const av = m.avatar && typeof m.avatar === 'object' ? m.avatar : null;
        const espece = av && isEspeceLancement(av.espece)
          ? av.espece
          : FALLBACK_SPECIES[idx % FALLBACK_SPECIES.length];
        const spec = getEspeceSpec(espece);
        const maxFur = Math.max(0, (spec.fourrures?.length || 1) - 1);
        const fourrure =
          av && typeof av.fourrure === 'number'
            ? Math.max(0, Math.min(maxFur, Math.round(av.fourrure)))
            : 0;
        const allowedTenues = new Set(TENUES);
        const tenue = av && allowedTenues.has(av.tenue) ? av.tenue : ['ouvreur', 'projectionniste', 'confiseur'][idx % 3];
        const allowedHats = new Set(CHAPEAUX);
        const chapeau = av && allowedHats.has(av.chapeau) ? av.chapeau : null;
        const allowedAcc = new Set(ACCESSOIRES);
        const objet = av && allowedAcc.has(av.accessoire) ? av.accessoire : null;

        inst = createVillageois({
          espece,
          fourrure,
          tenue,
          chapeau,
          expression: 'joyeux',
          objet,
        });
        inst.play(idx === 1 ? 'repos' : objet ? 'tenir' : 'repos');
      }
      inst.group.position.set(px, 0.02, pz);
      inst.group.rotation.y = ry;
      this.scene.add(inst.group);

      this.villagerEntries.push({
        playerId: m.playerId ?? null,
        label: m.label || '',
        instance: inst,
        anchor: new THREE.Vector3(px, 1.32, pz),
      });
    });

    this._emitLabelPositions();
  }

  _emitLabelPositions() {
    if (!this._onLabelsUpdate || !this.canvas) return;
    const w = this.canvas.clientWidth || 360;
    const h = this.canvas.clientHeight || 640;
    const projected = this.villagerEntries.map((entry) => {
      this._projVec.copy(entry.anchor).project(this.camera);
      return {
        playerId: entry.playerId,
        label: entry.label,
        x: (this._projVec.x * 0.5 + 0.5) * w,
        y: (-this._projVec.y * 0.5 + 0.5) * h,
      };
    });
    this._onLabelsUpdate(projected);
  }

  updateProps({ clubName, members, reducedMotion, onSelectMember, onTapBoard, onLabelsUpdate }) {
    if (reducedMotion !== undefined) this.reducedMotion = Boolean(reducedMotion);
    if (onSelectMember !== undefined) this._onSelectMember = onSelectMember;
    if (onTapBoard !== undefined) this._onTapBoard = onTapBoard;
    if (onLabelsUpdate !== undefined) this._onLabelsUpdate = onLabelsUpdate;
    if (clubName !== undefined || members !== undefined) {
      this.updateBoard(clubName, members);
    }
    if (members !== undefined) {
      this.updateMembers(members);
    }
  }

  resize() {
    if (this._disposed || !this.canvas) return;
    const parent = this.canvas.parentElement;
    const w = Math.max(1, parent ? parent.clientWidth : this.canvas.clientWidth || 360);
    const h = Math.max(1, parent ? parent.clientHeight : this.canvas.clientHeight || 640);
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;

    if (aspect < 0.72) {
      this.camera.fov = 38;
      this._baseCamPos.set(0, 1.48, 5.45);
      this._lookTarget.set(0, 0.96, -0.2);
    } else {
      this.camera.fov = 34;
      this._baseCamPos.set(0, 1.38, 4.5);
      this._lookTarget.set(0, 0.95, -0.2);
    }
    this.camera.position.copy(this._baseCamPos);
    this.camera.lookAt(this._lookTarget);
    this.camera.updateProjectionMatrix();
    this._emitLabelPositions();
  }

  _animate() {
    if (this._disposed) return;
    this._raf = requestAnimationFrame(this._animate);
    const dt = Math.min(this._clock.getDelta(), 0.1);
    if (!this.reducedMotion) {
      this._elapsed += dt;
      for (const entry of this.villagerEntries) {
        entry.instance.update(dt);
      }
      this.sconceMats.forEach((m, i) => {
        const w = 0.94 + 0.06 * Math.sin(this._elapsed * 2.4 + i);
        m.color.setRGB(1.0 * w, 0.93 * w, 0.74 * w);
      });
      this.camera.position.x = this._baseCamPos.x + Math.sin(this._elapsed * 0.3) * 0.08;
      this.camera.lookAt(this._lookTarget);
    }
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    cancelAnimationFrame(this._raf);
    this.canvas?.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas?.removeEventListener('pointerup', this._onPointerUp);
    for (const entry of this.villagerEntries) {
      this.scene.remove(entry.instance.group);
      entry.instance.dispose();
    }
    this.villagerEntries = [];
    disposeTree(this.scene);
    libererRendu(this.renderer);
  }
}

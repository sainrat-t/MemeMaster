/**
 * True-to-Reference 3D 5-Cassette Booster Carrying Caddy
 *
 * Fuses inspirations from:
 *  - docs/image_reference/Case-cassette.webp (ribbed mini-crate, side peek cutouts, 5 stacked cassettes)
 *  - docs/image_reference/case-cassette-2.jpeg (clamshell flip-up lid, front snap latch, top handle)
 *  - design/cassette/previews/da6-cassette-accueil.png (80s navy 5-PACK racing stripes & branding)
 */

import * as THREE from 'three';
import { createPhysicalMaterial, createStandardMaterial } from './materialFactory.js';
import { resolvePackSkin } from '../boosterSkin.js';
import { getCassetteStyleConfig, getToyOutlinesEnabled } from './cassetteStyle.js';
import {
  RoundedBoxGeometry,
  TOY_OUTLINE_DEFAULT,
  createSmoothOutlineGeometry,
  createToyOutlineMaterial,
} from './cassetteToyBuilder.js';
import {
  createBoosterLidTexture,
  createBoosterFrontPlateTexture,
} from './CassetteTextures.js';

const CADDY_W = 2.95;
const CADDY_H = 1.92;
const CADDY_D = 2.26;

function addSubtleEdges(mesh, opacity = 0.22, color = 0xffffff) {
  const edges = new THREE.EdgesGeometry(mesh.geometry, 32);
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
  );
  mesh.add(line);
}

/**
 * Adapte le skin du pack au rendu jouet/vinyle chaud (identique aux cassettes `toy_vinyl_crisp`
 * et cohérent avec Boby & le guichet en noyer).
 */
function resolveToyBoosterSkin(baseSkin, isGodPack, styleCfg) {
  const isCoffret = styleCfg?.id === 'toy_coffret';
  if (isGodPack) {
    return {
      ...baseSkin,
      body: '#EFC754',
      bodyDeep: '#DDA932',
      bodyGradient: ['#F4D46E', '#E8BC44', '#D7A32A'],
      trim: '#FFF0B2',
      accent: '#C9724B',
      stripes: ['#FFF3C4', '#D86F54', '#7A4C22'],
      inkMain: '#4A3010',
      inkSub: '#6E4918',
      plateBandInk: '#FAF8F2',
      outlineColor: '#664912',
    };
  }
  return {
    ...baseSkin,
    body: isCoffret ? '#F5ECD8' : '#EFE7D8',
    bodyDeep: '#E2D3BA',
    bodyGradient: ['#F6EFE0', '#EFE6D5', '#E5D6BE'],
    trim: isCoffret ? '#C88E55' : '#D2A672',
    accent: '#D86F54',
    stripes: ['#D86F54', '#E8A825', '#5C9E5B'],
    inkMain: '#3E271A',
    inkSub: '#7A543E',
    plateBandInk: '#FAF8F2',
    outlineColor: styleCfg?.outlineColor || TOY_OUTLINE_DEFAULT,
  };
}

export class BoosterCase3D {
  constructor({ skin, boosterType = 'global', isGodPack = false } = {}) {
    this._styleCfg = getCassetteStyleConfig();
    this._isToy = Boolean(this._styleCfg?.isToy);
    const resolved = skin || resolvePackSkin(boosterType, isGodPack);
    this.isGodPack = Boolean(resolved.metal || isGodPack);
    this.skin = this._isToy
      ? resolveToyBoosterSkin(resolved, this.isGodPack, this._styleCfg)
      : resolved;
    this.root = new THREE.Group();
    this.disposables = [];

    this.lidPivot = null;
    this.latchPivot = null;
    this.innerGlowLight = null;
    this.slotCassettes = []; // 5 mini cassettes sitting inside the caddy

    // Animation state
    this.lidAngle = 0;
    this.targetLidAngle = 0;
    this.latchAngle = 0;
    this.targetLatchAngle = 0;
    this.slotLift = [0, 0, 0, 0, 0];
    this.targetSlotLift = [0, 0, 0, 0, 0];
    this.slotFan = [0, 0, 0, 0, 0];
    this.targetSlotFan = [0, 0, 0, 0, 0];

    this._build();
  }

  _track(item) {
    this.disposables.push(item);
    return item;
  }

  _boxGeo(w, h, d, radius = 0.045) {
    if (this._isToy) {
      const r = Math.min(radius, w * 0.36, h * 0.36, d * 0.36);
      return this._track(new RoundedBoxGeometry(w, h, d, 3, r));
    }
    return this._track(new THREE.BoxGeometry(w, h, d));
  }

  _addToyOutline(mesh, thicknessScale = 1.0) {
    if (!this._isToy || !getToyOutlinesEnabled() || !mesh?.geometry) return null;
    const baseT = this._styleCfg?.outlineThickness || 0.019;
    const thickness = baseT * 1.15 * thicknessScale;
    if (thickness <= 0) return null;
    const colorHex = this.skin.outlineColor || TOY_OUTLINE_DEFAULT;
    const smoothGeo = this._track(createSmoothOutlineGeometry(mesh.geometry));
    const outlineMat = this._track(createToyOutlineMaterial(thickness, colorHex));
    const outlineMesh = new THREE.Mesh(smoothGeo, outlineMat);
    outlineMesh.name = '__toy_outline';
    mesh.add(outlineMesh);
    return outlineMesh;
  }

  _decorateMesh(mesh, edgeOpacity = 0.2, outlineScale = 1.0) {
    if (this._isToy) {
      this._addToyOutline(mesh, outlineScale);
    } else {
      addSubtleEdges(mesh, edgeOpacity);
    }
  }

  _build() {
    const isToy = this._isToy;
    const isMetal = Boolean(this.skin.metal);
    const toyRough = this._styleCfg?.shellRoughness ?? 0.8;
    const toyClearcoat = this._styleCfg?.shellClearcoat ?? 0.06;

    const plasticMat = this._track(
      isToy
        ? createStandardMaterial({
            color: this.skin.body,
            roughness: isMetal ? 0.32 : toyRough,
            metalness: isMetal ? 0.45 : 0.02,
          })
        : createPhysicalMaterial({
            color: this.skin.body,
            roughness: isMetal ? 0.24 : 0.34,
            metalness: isMetal ? 0.68 : 0.08,
            clearcoat: 0.48,
            clearcoatRoughness: 0.26,
          }),
    );

    const trimMat = this._track(
      isToy
        ? createStandardMaterial({
            color: this.skin.trim,
            roughness: isMetal ? 0.36 : Math.min(0.92, toyRough + 0.04),
            metalness: isMetal ? 0.4 : 0.02,
          })
        : createPhysicalMaterial({
            color: this.skin.trim,
            roughness: 0.32,
            metalness: isMetal ? 0.72 : 0.15,
            clearcoat: 0.35,
          }),
    );

    const latchMat = this._track(
      isToy
        ? createStandardMaterial({
            color: this.skin.accent,
            roughness: Math.max(0.55, toyRough - 0.12),
            metalness: 0.02,
          })
        : createPhysicalMaterial({
            color: this.skin.accent,
            roughness: 0.28,
            metalness: isMetal ? 0.65 : 0.12,
            clearcoat: 0.6,
          }),
    );

    const clearWindowMat = this._track(
      createPhysicalMaterial({
        color: isToy ? 0xfffdf7 : 0xdce4f0,
        transparent: true,
        opacity: isToy ? 0.24 : 0.42,
        roughness: isToy ? 0.18 : 0.36,
        metalness: isToy ? 0.03 : 0.08,
        clearcoat: isToy ? Math.max(0.35, toyClearcoat) : 0.8,
        depthWrite: false,
      }),
    );

    // -------------------------------------------------------------------------
    // 1. LOWER MOLDED CRATE / TRAY BASE (with open side peek windows!)
    // -------------------------------------------------------------------------
    const baseH = 1.04;
    const baseY = -CADDY_H / 2 + baseH / 2;

    // Solid bottom floor
    const floorGeo = this._boxGeo(CADDY_W, 0.14, CADDY_D, 0.04);
    const floor = new THREE.Mesh(floorGeo, plasticMat);
    floor.position.y = -CADDY_H / 2 + 0.07;
    this._decorateMesh(floor, 0.18, 0.95);
    this.root.add(floor);

    // Front wall with graphic plate ("CASSETTE · 5-PACK" inspired by Case-cassette.webp)
    const frontWallGeo = this._boxGeo(CADDY_W, baseH, 0.14, 0.042);
    const frontWall = new THREE.Mesh(frontWallGeo, plasticMat);
    frontWall.position.set(0, baseY, CADDY_D / 2 - 0.07);
    this._decorateMesh(frontWall, 0.18, 0.95);
    this.root.add(frontWall);

    const frontPlateTex = this._track(
      createBoosterFrontPlateTexture({ skin: this.skin }),
    );
    const frontPlateGeo = this._track(new THREE.PlaneGeometry(CADDY_W - 0.34, baseH - 0.24));
    const frontPlateMat = this._track(
      createStandardMaterial({
        map: frontPlateTex,
        roughness: isToy ? 0.78 : 0.45,
        metalness: isToy ? 0.0 : isMetal ? 0.35 : 0.05,
      }),
    );
    const frontPlate = new THREE.Mesh(frontPlateGeo, frontPlateMat);
    frontPlate.position.set(0, baseY, CADDY_D / 2 + 0.008);
    this.root.add(frontPlate);

    // Back wall
    const backWall = new THREE.Mesh(frontWallGeo, plasticMat);
    backWall.position.set(0, baseY, -CADDY_D / 2 + 0.07);
    this._decorateMesh(backWall, 0.16, 0.95);
    this.root.add(backWall);

    // Molded Side Walls with OPEN CRATE PEEK CUTOUTS (inspired by Case-cassette.webp!)
    // Built from bottom rail + top rail + corner pillars so the 5 cassettes peek through!
    [-1, 1].forEach((dir) => {
      const sx = dir * (CADDY_W / 2 - 0.07);
      // Lower side skirt
      const lowRail = new THREE.Mesh(
        this._boxGeo(0.14, 0.36, CADDY_D - 0.24, 0.036),
        plasticMat,
      );
      lowRail.position.set(sx, -CADDY_H / 2 + 0.24, 0);
      this._decorateMesh(lowRail, 0.16, 0.85);
      this.root.add(lowRail);

      // Upper side rim bar
      const topRail = new THREE.Mesh(
        this._boxGeo(0.14, 0.18, CADDY_D - 0.24, 0.036),
        plasticMat,
      );
      topRail.position.set(sx, baseY + baseH / 2 - 0.09, 0);
      this._decorateMesh(topRail, 0.22, 0.85);
      this.root.add(topRail);

      // Front & Back molded corner ribs/pillars
      [-1, 1].forEach((zDir) => {
        const pillar = new THREE.Mesh(
          this._boxGeo(0.18, baseH, 0.24, 0.048),
          trimMat,
        );
        pillar.position.set(dir * (CADDY_W / 2 - 0.06), baseY, zDir * (CADDY_D / 2 - 0.1));
        this._decorateMesh(pillar, 0.2, 0.95);
        this.root.add(pillar);
      });
    });

    // 4 subtle internal slot dividers separating the 5 cassettes
    const divGeo = this._track(new THREE.BoxGeometry(0.03, baseH * 0.65, CADDY_D - 0.42));
    for (let i = 0; i < 4; i++) {
      const dx = -1.04 + (i + 0.5) * 0.52;
      const div = new THREE.Mesh(divGeo, trimMat);
      div.position.set(dx, baseY - 0.1, 0);
      this.root.add(div);
    }

    // -------------------------------------------------------------------------
    // 2. FRONT MECHANICAL SNAP LATCH CLASP (case-cassette-2.jpeg!)
    // -------------------------------------------------------------------------
    const latchPivot = new THREE.Group();
    latchPivot.position.set(0, baseY + baseH / 2 - 0.08, CADDY_D / 2 + 0.04);
    this.latchPivot = latchPivot;
    this.root.add(latchPivot);

    const claspMesh = new THREE.Mesh(
      this._boxGeo(0.56, 0.42, 0.13, 0.048),
      latchMat,
    );
    claspMesh.position.set(0, 0.04, 0.02);
    this._decorateMesh(claspMesh, 0.35, 0.85);
    latchPivot.add(claspMesh);

    // Molded finger grip ridges on the clasp
    const gripGeo = this._boxGeo(0.36, 0.036, 0.035, 0.012);
    for (let r = -1; r <= 1; r++) {
      const ridge = new THREE.Mesh(gripGeo, trimMat);
      ridge.position.set(0, 0.04 + r * 0.09, 0.085);
      latchPivot.add(ridge);
    }

    // -------------------------------------------------------------------------
    // 3. FIVE MYSTERY SEALED CASSETTES SEATED IN THE 5 SLOTS (ZERO SPOILER!)
    //    All 5 look uniformly sealed inside smoked mystery sleeves so the user
    //    cannot guess rarities before pulling & revealing them 1 by 1!
    // -------------------------------------------------------------------------
    const smokedSleeveMat = this._track(
      createPhysicalMaterial({
        color: isToy ? 0x6b5648 : 0x262a34,
        transparent: true,
        opacity: isToy ? 0.32 : 0.52,
        roughness: isToy ? 0.45 : 0.28,
        metalness: isToy ? 0.02 : 0.12,
        clearcoat: isToy ? 0.2 : 0.7,
        depthWrite: false,
      }),
    );

    for (let i = 0; i < 5; i++) {
      const slotGroup = new THREE.Group();
      const xPos = -1.04 + i * 0.52;
      slotGroup.position.set(xPos, -0.1, 0);

      // Smoked sealed mystery outer case
      const caseGeo = this._boxGeo(0.38, 1.56, 1.84, 0.04);
      const caseMesh = new THREE.Mesh(caseGeo, smokedSleeveMat);
      if (!isToy) {
        addSubtleEdges(caseMesh, 0.36, this.isGodPack ? 0xffd43b : 0xaab2c4);
      }
      slotGroup.add(caseMesh);

      // Uniform dark mystery inner cassette body (no rarity spoiler!)
      const coreMat = this._track(
        isToy
          ? createStandardMaterial({
              color: this.isGodPack ? 0x6b4e1e : 0x3b312d,
              roughness: 0.78,
              metalness: this.isGodPack ? 0.3 : 0.02,
            })
          : createPhysicalMaterial({
              color: this.isGodPack ? 0x3b2f16 : 0x1a1c22,
              roughness: 0.42,
              metalness: this.isGodPack ? 0.55 : 0.14,
              clearcoat: 0.35,
            }),
      );
      const coreMesh = new THREE.Mesh(
        this._boxGeo(0.26, 1.42, 1.66, 0.032),
        coreMat,
      );
      slotGroup.add(coreMesh);

      // Uniform neutral archival spine strip (zero color spoiler through top window!)
      const spineMat = this._track(
        createStandardMaterial({
          color: this.isGodPack ? 0xf7e09a : isToy ? 0xf4ead8 : 0xd8d5cc,
          roughness: 0.78,
        }),
      );
      const spineMesh = new THREE.Mesh(
        this._boxGeo(0.2, 0.045, 1.54, 0.014),
        spineMat,
      );
      spineMesh.position.y = 0.72;
      slotGroup.add(spineMesh);

      // Dark reel cutout detail on side of first & last cassettes (visible through crate windows)
      if (i === 0 || i === 4) {
        const winMesh = new THREE.Mesh(
          this._track(new THREE.BoxGeometry(0.28, 0.44, 0.86)),
          this._track(new THREE.MeshBasicMaterial({ color: isToy ? 0x241c18 : 0x0e0f13 })),
        );
        winMesh.position.y = -0.18;
        slotGroup.add(winMesh);
      }

      this.root.add(slotGroup);
      this.slotCassettes.push({
        group: slotGroup,
        coreMat,
        baseX: xPos,
        baseY: -0.1,
      });
    }

    // Internal rarity point light (hidden when closed, glows dramatically on open!)
    this.innerGlowLight = new THREE.PointLight(0xffd43b, 0, 8, 1.8);
    this.innerGlowLight.position.set(0, 0.15, 0.2);
    this.root.add(this.innerGlowLight);

    // -------------------------------------------------------------------------
    // 4. HINGED CLAMSHELL TOP LID + CARRY HANDLE + CLEAR PEEK WINDOW
    //    Pivots along back top edge (-Z) just like case-cassette-2.jpeg!
    // -------------------------------------------------------------------------
    const lidH = CADDY_H - baseH;
    const hingeY = baseY + baseH / 2;
    const hingeZ = -CADDY_D / 2 + 0.04;

    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, hingeY, hingeZ);
    this.lidPivot = lidPivot;
    this.root.add(lidPivot);

    // Lid walls relative to hinge (front = +CADDY_D)
    const lidMidY = lidH / 2;
    const lidMidZ = CADDY_D / 2 - 0.04;

    // Lid perimeter collar (front, back, left, right)
    const lidFront = new THREE.Mesh(
      this._boxGeo(CADDY_W, lidH, 0.13, 0.04),
      plasticMat,
    );
    lidFront.position.set(0, lidMidY, CADDY_D - 0.11);
    this._decorateMesh(lidFront, 0.22, 0.92);
    lidPivot.add(lidFront);

    const lidBack = new THREE.Mesh(
      this._boxGeo(CADDY_W, lidH, 0.13, 0.04),
      plasticMat,
    );
    lidBack.position.set(0, lidMidY, 0.025);
    this._decorateMesh(lidBack, 0.18, 0.92);
    lidPivot.add(lidBack);

    const lidSideGeo = this._boxGeo(0.13, lidH, CADDY_D - 0.14, 0.04);
    [-1, 1].forEach((dir) => {
      const side = new THREE.Mesh(lidSideGeo, plasticMat);
      side.position.set(dir * (CADDY_W / 2 - 0.065), lidMidY, lidMidZ);
      this._decorateMesh(side, 0.22, 0.92);
      lidPivot.add(side);
    });

    // Lid Top Deck: Back half has retro 5-PACK graphic print, front strip has a clear viewing window!
    const topDeckBack = new THREE.Mesh(
      this._boxGeo(CADDY_W, 0.12, CADDY_D * 0.62, 0.042),
      plasticMat,
    );
    topDeckBack.position.set(0, lidH - 0.06, CADDY_D * 0.31 - 0.04);
    this._decorateMesh(topDeckBack, 0.22, 0.92);
    lidPivot.add(topDeckBack);

    // Graphic cover decal on top deck (MM-DV 60 · 5-PACK with retro stripes!)
    const lidTex = this._track(
      createBoosterLidTexture({ skin: this.skin }),
    );
    const lidArt = new THREE.Mesh(
      this._track(new THREE.PlaneGeometry(CADDY_W - 0.28, CADDY_D * 0.54)),
      this._track(
        createStandardMaterial({
          map: lidTex,
          roughness: isToy ? 0.78 : 0.36,
          metalness: isToy ? 0.0 : isMetal ? 0.35 : 0.08,
        }),
      ),
    );
    lidArt.rotation.x = -Math.PI / 2;
    lidArt.position.set(0, lidH + 0.008, CADDY_D * 0.31 - 0.04);
    lidPivot.add(lidArt);

    // Front rim bar on top deck framing the clear inspection window
    const topFrontRim = new THREE.Mesh(
      this._boxGeo(CADDY_W, 0.12, 0.18, 0.04),
      plasticMat,
    );
    topFrontRim.position.set(0, lidH - 0.06, CADDY_D - 0.13);
    this._decorateMesh(topFrontRim, 0.24, 0.9);
    lidPivot.add(topFrontRim);

    // Clear polycarbonate viewing window showing the 5 cassettes lined up inside!
    const peekWindow = new THREE.Mesh(
      this._boxGeo(CADDY_W - 0.28, 0.05, CADDY_D * 0.28, 0.015),
      clearWindowMat,
    );
    peekWindow.position.set(0, lidH - 0.05, CADDY_D * 0.76 - 0.04);
    if (!isToy) {
      addSubtleEdges(peekWindow, 0.55);
    }
    lidPivot.add(peekWindow);

    // Molded Retro Top Carry Handle (exact signature detail from case-cassette-2.jpeg!)
    const handleGroup = new THREE.Group();
    handleGroup.position.set(0, lidH, 0.06);
    lidPivot.add(handleGroup);

    const handlePostGeo = this._boxGeo(0.14, 0.26, 0.12, 0.036);
    [-0.58, 0.58].forEach((hx) => {
      const post = new THREE.Mesh(handlePostGeo, latchMat);
      post.position.set(hx, 0.12, 0);
      this._decorateMesh(post, 0.28, 0.8);
      handleGroup.add(post);
    });
    const handleBar = new THREE.Mesh(
      this._boxGeo(1.32, 0.14, 0.15, 0.045),
      latchMat,
    );
    handleBar.position.set(0, 0.28, 0);
    this._decorateMesh(handleBar, 0.3, 0.82);
    handleGroup.add(handleBar);
  }

  /** Keep all 5 cassettes mystery-dark during unboxing so rarities are never spoiled early! */
  prepareMysteryUnboxing({ isGodPack = false } = {}) {
    if (this.innerGlowLight) {
      this.innerGlowLight.color.set(isGodPack ? '#FFD43B' : '#FFF1CC');
    }
  }

  popLatch() {
    this.targetLatchAngle = 0.85;
  }

  openLid(glowIntensity = 4.5) {
    this.targetLidAngle = -Math.PI * 0.66;
    if (this.innerGlowLight) {
      this._targetGlow = glowIntensity;
    }
  }

  popTapeSlot(index, lift = 1.45, fanOffset = 0) {
    if (index >= 0 && index < 5) {
      this.targetSlotLift[index] = lift;
      this.targetSlotFan[index] = fanOffset;
    }
  }

  resetClosed() {
    this.targetLidAngle = 0;
    this.targetLatchAngle = 0;
    this._targetGlow = 0;
    this.targetSlotLift = [0, 0, 0, 0, 0];
    this.targetSlotFan = [0, 0, 0, 0, 0];
  }

  update(dt) {
    const k = Math.min(1, dt * 9.5);
    this.lidAngle += (this.targetLidAngle - this.lidAngle) * k;
    this.latchAngle += (this.targetLatchAngle - this.latchAngle) * Math.min(1, dt * 16);

    if (this.lidPivot) this.lidPivot.rotation.x = this.lidAngle;
    if (this.latchPivot) this.latchPivot.rotation.x = this.latchAngle;

    if (this.innerGlowLight && this._targetGlow !== undefined) {
      this.innerGlowLight.intensity += (this._targetGlow - this.innerGlowLight.intensity) * Math.min(1, dt * 7);
    }

    for (let i = 0; i < 5; i++) {
      this.slotLift[i] += (this.targetSlotLift[i] - this.slotLift[i]) * Math.min(1, dt * 8.5);
      this.slotFan[i] += (this.targetSlotFan[i] - this.slotFan[i]) * Math.min(1, dt * 8.5);
      const slot = this.slotCassettes[i];
      if (slot) {
        slot.group.position.y = slot.baseY + this.slotLift[i];
        slot.group.position.x = slot.baseX + this.slotFan[i] * 0.24;
        slot.group.rotation.z = -this.slotFan[i] * 0.14;
      }
    }
  }

  dispose() {
    this.disposables.forEach((d) => {
      if (d && typeof d.dispose === 'function') d.dispose();
    });
    this.disposables = [];
  }
}

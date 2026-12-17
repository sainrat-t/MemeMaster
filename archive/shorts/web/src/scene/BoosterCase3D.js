/**
 * True-to-Reference 3D 5-Cassette Booster Carrying Caddy
 *
 * Fuses inspirations from:
 *  - docs/image_reference/Case-cassette.webp (ribbed mini-crate, side peek cutouts, 5 stacked cassettes)
 *  - docs/image_reference/case-cassette-2.jpeg (clamshell flip-up lid, front snap latch, top handle)
 *  - design/cassette/previews/da6-cassette-accueil.png (80s navy 5-PACK racing stripes & branding)
 */

import * as THREE from 'three';
import {
  createBoosterLidTexture,
  createBoosterFrontPlateTexture,
} from './CassetteTextures.js?v=10';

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

export class BoosterCase3D {
  constructor({ style = 'navy', isGodPack = false } = {}) {
    this.style = style; // 'navy' | 'crate'
    this.isGodPack = isGodPack;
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

  _build() {
    const isCrate = this.style === 'crate' && !this.isGodPack;

    const bodyHex = this.isGodPack ? 0x261c0a : (isCrate ? 0xf2c600 : 0x162044);
    const accentHex = this.isGodPack ? 0xffd43b : (isCrate ? 0xd62828 : 0xff453a);
    const trimHex = this.isGodPack ? 0xf7df91 : (isCrate ? 0x1a1c22 : 0x243366);

    const plasticMat = this._track(
      new THREE.MeshPhysicalMaterial({
        color: bodyHex,
        roughness: this.isGodPack ? 0.24 : 0.34,
        metalness: this.isGodPack ? 0.68 : 0.08,
        clearcoat: 0.48,
        clearcoatRoughness: 0.26,
      }),
    );

    const trimMat = this._track(
      new THREE.MeshPhysicalMaterial({
        color: trimHex,
        roughness: 0.32,
        metalness: this.isGodPack ? 0.72 : 0.15,
        clearcoat: 0.35,
      }),
    );

    const latchMat = this._track(
      new THREE.MeshPhysicalMaterial({
        color: accentHex,
        roughness: 0.28,
        metalness: this.isGodPack ? 0.65 : 0.12,
        clearcoat: 0.6,
      }),
    );

    const clearWindowMat = this._track(
      new THREE.MeshPhysicalMaterial({
        color: 0xdce4f0,
        transparent: true,
        opacity: 0.42,
        roughness: 0.36,
        metalness: 0.08,
        clearcoat: 0.8,
        depthWrite: false,
      }),
    );

    // -------------------------------------------------------------------------
    // 1. LOWER MOLDED CRATE / TRAY BASE (with open side peek windows!)
    // -------------------------------------------------------------------------
    const baseH = 1.04;
    const baseY = -CADDY_H / 2 + baseH / 2;

    // Solid bottom floor
    const floorGeo = this._track(new THREE.BoxGeometry(CADDY_W, 0.14, CADDY_D));
    const floor = new THREE.Mesh(floorGeo, plasticMat);
    floor.position.y = -CADDY_H / 2 + 0.07;
    addSubtleEdges(floor, 0.18);
    this.root.add(floor);

    // Front wall with graphic plate ("CASSETTE · 5-PACK" inspired by Case-cassette.webp)
    const frontWallGeo = this._track(new THREE.BoxGeometry(CADDY_W, baseH, 0.14));
    const frontWall = new THREE.Mesh(frontWallGeo, plasticMat);
    frontWall.position.set(0, baseY, CADDY_D / 2 - 0.07);
    addSubtleEdges(frontWall, 0.18);
    this.root.add(frontWall);

    const frontPlateTex = this._track(
      createBoosterFrontPlateTexture({ style: this.style, isGodPack: this.isGodPack }),
    );
    const frontPlateGeo = this._track(new THREE.PlaneGeometry(CADDY_W - 0.28, baseH - 0.22));
    const frontPlateMat = this._track(
      new THREE.MeshStandardMaterial({
        map: frontPlateTex,
        roughness: 0.45,
        metalness: this.isGodPack ? 0.35 : 0.05,
      }),
    );
    const frontPlate = new THREE.Mesh(frontPlateGeo, frontPlateMat);
    frontPlate.position.set(0, baseY, CADDY_D / 2 + 0.005);
    this.root.add(frontPlate);

    // Back wall
    const backWall = new THREE.Mesh(frontWallGeo, plasticMat);
    backWall.position.set(0, baseY, -CADDY_D / 2 + 0.07);
    addSubtleEdges(backWall, 0.16);
    this.root.add(backWall);

    // Molded Side Walls with OPEN CRATE PEEK CUTOUTS (inspired by Case-cassette.webp!)
    // Built from bottom rail + top rail + corner pillars so the 5 cassettes peek through!
    [-1, 1].forEach((dir) => {
      const sx = dir * (CADDY_W / 2 - 0.07);
      // Lower side skirt
      const lowRail = new THREE.Mesh(
        this._track(new THREE.BoxGeometry(0.14, 0.36, CADDY_D - 0.24)),
        plasticMat,
      );
      lowRail.position.set(sx, -CADDY_H / 2 + 0.24, 0);
      addSubtleEdges(lowRail, 0.16);
      this.root.add(lowRail);

      // Upper side rim bar
      const topRail = new THREE.Mesh(
        this._track(new THREE.BoxGeometry(0.14, 0.18, CADDY_D - 0.24)),
        plasticMat,
      );
      topRail.position.set(sx, baseY + baseH / 2 - 0.09, 0);
      addSubtleEdges(topRail, 0.22);
      this.root.add(topRail);

      // Front & Back molded corner ribs/pillars
      [-1, 1].forEach((zDir) => {
        const pillar = new THREE.Mesh(
          this._track(new THREE.BoxGeometry(0.18, baseH, 0.24)),
          trimMat,
        );
        pillar.position.set(dir * (CADDY_W / 2 - 0.06), baseY, zDir * (CADDY_D / 2 - 0.1));
        addSubtleEdges(pillar, 0.2);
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
      this._track(new THREE.BoxGeometry(0.56, 0.42, 0.13)),
      latchMat,
    );
    claspMesh.position.set(0, 0.04, 0.02);
    addSubtleEdges(claspMesh, 0.35);
    latchPivot.add(claspMesh);

    // Molded finger grip ridges on the clasp
    const gripGeo = this._track(new THREE.BoxGeometry(0.38, 0.035, 0.03));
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
      new THREE.MeshPhysicalMaterial({
        color: 0x262a34,
        transparent: true,
        opacity: 0.52,
        roughness: 0.28,
        metalness: 0.12,
        clearcoat: 0.7,
        depthWrite: false,
      }),
    );

    for (let i = 0; i < 5; i++) {
      const slotGroup = new THREE.Group();
      const xPos = -1.04 + i * 0.52;
      slotGroup.position.set(xPos, -0.1, 0);

      // Smoked sealed mystery outer case
      const caseGeo = this._track(new THREE.BoxGeometry(0.38, 1.56, 1.84));
      const caseMesh = new THREE.Mesh(caseGeo, smokedSleeveMat);
      addSubtleEdges(caseMesh, 0.36, this.isGodPack ? 0xffd43b : 0xaab2c4);
      slotGroup.add(caseMesh);

      // Uniform dark mystery inner cassette body (no rarity spoiler!)
      const coreMat = this._track(
        new THREE.MeshPhysicalMaterial({
          color: this.isGodPack ? 0x3b2f16 : 0x1a1c22,
          roughness: 0.42,
          metalness: this.isGodPack ? 0.55 : 0.14,
          clearcoat: 0.35,
        }),
      );
      const coreMesh = new THREE.Mesh(
        this._track(new THREE.BoxGeometry(0.26, 1.42, 1.66)),
        coreMat,
      );
      slotGroup.add(coreMesh);

      // Uniform neutral archival spine strip (zero color spoiler through top window!)
      const spineMat = this._track(
        new THREE.MeshStandardMaterial({
          color: this.isGodPack ? 0xf2d88a : 0xd8d5cc,
          roughness: 0.72,
        }),
      );
      const spineMesh = new THREE.Mesh(
        this._track(new THREE.BoxGeometry(0.2, 0.04, 1.54)),
        spineMat,
      );
      spineMesh.position.y = 0.72;
      slotGroup.add(spineMesh);

      // Dark reel cutout detail on side of first & last cassettes (visible through crate windows)
      if (i === 0 || i === 4) {
        const winMesh = new THREE.Mesh(
          this._track(new THREE.BoxGeometry(0.28, 0.44, 0.86)),
          this._track(new THREE.MeshBasicMaterial({ color: 0x0e0f13 })),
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
      this._track(new THREE.BoxGeometry(CADDY_W, lidH, 0.13)),
      plasticMat,
    );
    lidFront.position.set(0, lidMidY, CADDY_D - 0.11);
    addSubtleEdges(lidFront, 0.22);
    lidPivot.add(lidFront);

    const lidBack = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(CADDY_W, lidH, 0.13)),
      plasticMat,
    );
    lidBack.position.set(0, lidMidY, 0.025);
    addSubtleEdges(lidBack, 0.18);
    lidPivot.add(lidBack);

    const lidSideGeo = this._track(new THREE.BoxGeometry(0.13, lidH, CADDY_D - 0.14));
    [-1, 1].forEach((dir) => {
      const side = new THREE.Mesh(lidSideGeo, plasticMat);
      side.position.set(dir * (CADDY_W / 2 - 0.065), lidMidY, lidMidZ);
      addSubtleEdges(side, 0.22);
      lidPivot.add(side);
    });

    // Lid Top Deck: Back half has retro 5-PACK graphic print, front strip has a clear viewing window!
    const topDeckBack = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(CADDY_W, 0.12, CADDY_D * 0.62)),
      plasticMat,
    );
    topDeckBack.position.set(0, lidH - 0.06, CADDY_D * 0.31 - 0.04);
    addSubtleEdges(topDeckBack, 0.22);
    lidPivot.add(topDeckBack);

    // Graphic cover decal on top deck (MM-DV 60 · 5-PACK with 80s stripes!)
    const lidTex = this._track(
      createBoosterLidTexture({ style: this.style, isGodPack: this.isGodPack }),
    );
    const lidArt = new THREE.Mesh(
      this._track(new THREE.PlaneGeometry(CADDY_W - 0.22, CADDY_D * 0.56)),
      this._track(
        new THREE.MeshStandardMaterial({
          map: lidTex,
          roughness: 0.36,
          metalness: this.isGodPack ? 0.35 : 0.08,
        }),
      ),
    );
    lidArt.rotation.x = -Math.PI / 2;
    lidArt.position.set(0, lidH + 0.005, CADDY_D * 0.31 - 0.04);
    lidPivot.add(lidArt);

    // Front rim bar on top deck framing the clear inspection window
    const topFrontRim = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(CADDY_W, 0.12, 0.18)),
      plasticMat,
    );
    topFrontRim.position.set(0, lidH - 0.06, CADDY_D - 0.13);
    addSubtleEdges(topFrontRim, 0.24);
    lidPivot.add(topFrontRim);

    // Clear polycarbonate viewing window showing the 5 cassettes lined up inside!
    const peekWindow = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(CADDY_W - 0.28, 0.05, CADDY_D * 0.28)),
      clearWindowMat,
    );
    peekWindow.position.set(0, lidH - 0.05, CADDY_D * 0.76 - 0.04);
    addSubtleEdges(peekWindow, 0.55);
    lidPivot.add(peekWindow);

    // Molded Retro Top Carry Handle (exact signature detail from case-cassette-2.jpeg!)
    const handleGroup = new THREE.Group();
    handleGroup.position.set(0, lidH, 0.06);
    lidPivot.add(handleGroup);

    const handlePostGeo = this._track(new THREE.BoxGeometry(0.14, 0.26, 0.12));
    [-0.58, 0.58].forEach((hx) => {
      const post = new THREE.Mesh(handlePostGeo, latchMat);
      post.position.set(hx, 0.12, 0);
      addSubtleEdges(post, 0.28);
      handleGroup.add(post);
    });
    const handleBar = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(1.3, 0.13, 0.14)),
      latchMat,
    );
    handleBar.position.set(0, 0.28, 0);
    addSubtleEdges(handleBar, 0.3);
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

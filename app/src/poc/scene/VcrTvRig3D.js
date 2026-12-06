/**
 * VcrTvRig3D — Procedural 3D 90s VCR Deck + 4:3 Cathode-Ray Television (Piste D)
 *
 * Lives inside the SAME Three.js StudioScene as Cassette3D so the bare mini-cassette
 * physically tilts flat (poster up) and slides straight into the hinged VCR slot.
 * Exposes exact world-space corner markers for the 4:3 CRT screen & VCR button bay
 * so DOM YouTube iframe + tactile SON / INFOS / EJECT keys align pixel-for-pixel.
 */

import * as THREE from 'three';

export const VCR_FRONT_Z = 1.08;
export const TV_SCREEN_W = 3.14;
export const TV_SCREEN_H = 2.355; // exact 4:3 (3.14 / 2.355 = 1.3333)
export const TV_SCREEN_CY = 1.1;
export const RIG_CENTER_Y = 0.29;
export const RIG_TOTAL_H = 4.32;
export const RIG_TOTAL_W = 3.56;

function createVcrLcdTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 76;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { canvas, tex };
}

function paintVcrLcd(canvas, tex, text = '--:--', active = false, accentColor = '#9df28b') {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#0b1209';
  ctx.fillRect(0, 0, 256, 76);

  ctx.strokeStyle = '#233322';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 72);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '400 48px "VT323", monospace';
  if (active) {
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 12;
    ctx.fillStyle = accentColor;
  } else {
    ctx.fillStyle = '#2c4a2a';
  }
  ctx.fillText(String(text || '--:--'), 128, 40, 236);
  ctx.restore();

  tex.needsUpdate = true;
}

export class VcrTvRig3D {
  constructor() {
    this.root = new THREE.Group();
    this.root.visible = false;
    this._disposables = [];

    this.vcrGroup = new THREE.Group();
    this.tvGroup = new THREE.Group();
    this.root.add(this.vcrGroup);
    this.root.add(this.tvGroup);

    this.flapPivot = null;
    this.vcrLedMat = null;
    this.tvLedMat = null;
    this._lcdCanvas = null;
    this._lcdTex = null;
    this._lastLcdKey = '';

    this._vcrY = -3.6;
    this._tvY = 5.8;
    this._flapOpen = 0;

    this._buildVcr();
    this._buildTv();

    this.setVcrOffset(-3.6);
    this.setTvOffset(5.8);
    this.setFlapOpen(0);
    this.setVcrPower(false);
    this.setTvPower(false);
    this.setLcd('--:--', false);
  }

  _track(res) {
    this._disposables.push(res);
    return res;
  }

  _buildVcr() {
    const vcrW = RIG_TOTAL_W; // 3.56
    const vcrH = 1.18;
    const vcrD = 2.28;
    const vcrCy = -1.27; // top at -0.68, bottom at -1.86
    const vcrCz = VCR_FRONT_Z - vcrD / 2;

    const bodyMat = this._track(
      new THREE.MeshStandardMaterial({
        color: 0x1e2026,
        roughness: 0.42,
        metalness: 0.24,
      }),
    );
    const topDeckMat = this._track(
      new THREE.MeshStandardMaterial({
        color: 0x33363e,
        roughness: 0.36,
        metalness: 0.32,
      }),
    );
    const trimMat = this._track(
      new THREE.MeshStandardMaterial({
        color: 0x4b4f59,
        roughness: 0.3,
        metalness: 0.45,
      }),
    );
    const cavityMat = this._track(
      new THREE.MeshBasicMaterial({ color: 0x050507 }),
    );

    // Main VCR lower body (split around the cassette slot so the slot is genuinely recessed)
    // Back & bottom solid chassis
    const mainChassis = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(vcrW, vcrH - 0.14, vcrD - 0.12)),
      bodyMat,
    );
    mainChassis.position.set(0, vcrCy - 0.07, vcrCz - 0.06);
    this.vcrGroup.add(mainChassis);

    // Top brushed deck lid
    const topLid = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(vcrW, 0.14, vcrD)),
      topDeckMat,
    );
    topLid.position.set(0, vcrCy + vcrH / 2 - 0.07, vcrCz);
    this.vcrGroup.add(topLid);

    // Front metallic lip line separating top deck and faceplate
    const lipLine = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(vcrW + 0.01, 0.02, 0.04)),
      trimMat,
    );
    lipLine.position.set(0, vcrCy + vcrH / 2 - 0.14, VCR_FRONT_Z - 0.01);
    this.vcrGroup.add(lipLine);

    // Front faceplate frame around the cassette slot (slot sits at y = -0.86, w = 2.16, h = 0.28)
    const slotW = 2.16;
    const slotH = 0.28;
    const slotY = -0.88;
    const sideW = (vcrW - slotW) / 2; // 0.70

    // Left faceplate cheek next to slot
    const leftCheek = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(sideW, slotH + 0.08, 0.14)),
      bodyMat,
    );
    leftCheek.position.set(-(slotW / 2 + sideW / 2), slotY, VCR_FRONT_Z - 0.07);
    this.vcrGroup.add(leftCheek);

    // Right faceplate cheek next to slot
    const rightCheek = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(sideW, slotH + 0.08, 0.14)),
      bodyMat,
    );
    rightCheek.position.set(slotW / 2 + sideW / 2, slotY, VCR_FRONT_Z - 0.07);
    this.vcrGroup.add(rightCheek);

    // Lower front faceplate below slot (houses the recessed button bay)
    const lowerFaceH = 0.80;
    const lowerFace = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(vcrW, lowerFaceH, 0.14)),
      bodyMat,
    );
    lowerFace.position.set(0, -1.46, VCR_FRONT_Z - 0.07);
    this.vcrGroup.add(lowerFace);

    // Recessed dark trough for the 3 tactile VCR keys (SON / INFOS / EJECT)
    const bayTrough = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(3.26, 0.64, 0.04)),
      this._track(new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.7 })),
    );
    bayTrough.position.set(0, -1.44, VCR_FRONT_Z - 0.01);
    this.vcrGroup.add(bayTrough);

    // Deep pitch-black slot cavity opening
    const slotCavity = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(slotW, slotH, 0.14)),
      cavityMat,
    );
    slotCavity.position.set(0, slotY, VCR_FRONT_Z - 0.08);
    this.vcrGroup.add(slotCavity);

    // Hinged metallic slot flap (pivots inward from top edge of slot)
    const flapPivot = new THREE.Group();
    flapPivot.position.set(0, slotY + slotH / 2 - 0.01, VCR_FRONT_Z - 0.015);
    const flapMesh = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(slotW - 0.04, slotH - 0.03, 0.025)),
      this._track(
        new THREE.MeshStandardMaterial({
          color: 0x2d3037,
          roughness: 0.34,
          metalness: 0.38,
        }),
      ),
    );
    flapMesh.position.set(0, -(slotH - 0.03) / 2, 0);
    flapPivot.add(flapMesh);
    this.flapPivot = flapPivot;
    this.vcrGroup.add(flapPivot);

    // Red power indicator LED on left cheek
    this.vcrLedMat = this._track(
      new THREE.MeshStandardMaterial({
        color: 0x3a1512,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.2,
      }),
    );
    const ledGeo = this._track(new THREE.CylinderGeometry(0.042, 0.042, 0.03, 16));
    ledGeo.rotateX(Math.PI / 2);
    const vcrLed = new THREE.Mesh(ledGeo, this.vcrLedMat);
    vcrLed.position.set(-1.52, slotY, VCR_FRONT_Z + 0.006);
    this.vcrGroup.add(vcrLed);

    // Green phosphor VFD/LCD counter display on right cheek
    const { canvas, tex } = createVcrLcdTexture();
    this._lcdCanvas = canvas;
    this._lcdTex = this._track(tex);
    const lcdMesh = new THREE.Mesh(
      this._track(new THREE.PlaneGeometry(0.58, 0.21)),
      this._track(new THREE.MeshBasicMaterial({ map: this._lcdTex })),
    );
    lcdMesh.position.set(1.42, slotY, VCR_FRONT_Z + 0.006);
    this.vcrGroup.add(lcdMesh);

    // Crisp rim outline on VCR deck
    const vcrEdges = new THREE.EdgesGeometry(
      this._track(new THREE.BoxGeometry(vcrW, vcrH, vcrD)),
      30,
    );
    this._track(vcrEdges);
    const edgeLine = new THREE.LineSegments(
      vcrEdges,
      this._track(
        new THREE.LineBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.14,
        }),
      ),
    );
    edgeLine.position.set(0, vcrCy, vcrCz);
    this.vcrGroup.add(edgeLine);
  }

  _buildTv() {
    const tvW = 3.46;
    const tvH = 3.06;
    const tvD = 2.04;
    const tvCy = 0.91; // bottom at -0.62, top at +2.44
    const tvCz = VCR_FRONT_Z - tvD / 2;

    const cabMat = this._track(
      new THREE.MeshPhysicalMaterial({
        color: 0x3b352d,
        roughness: 0.36,
        metalness: 0.12,
        clearcoat: 0.3,
        clearcoatRoughness: 0.32,
      }),
    );
    const darkBezelMat = this._track(
      new THREE.MeshStandardMaterial({
        color: 0x16171b,
        roughness: 0.44,
        metalness: 0.18,
      }),
    );
    const crtGlassMat = this._track(
      new THREE.MeshPhysicalMaterial({
        color: 0x050608,
        roughness: 0.08,
        metalness: 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.2,
      }),
    );

    // Main CRT TV cabinet body
    const cabinet = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(tvW, tvH, tvD)),
      cabMat,
    );
    cabinet.position.set(0, tvCy, tvCz);
    this.tvGroup.add(cabinet);

    // Rear tapered CRT cathode tube housing (adds authentic retro TV silhouette)
    const rearNeck = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(2.34, 2.08, 0.82)),
      this._track(new THREE.MeshStandardMaterial({ color: 0x26221d, roughness: 0.55 })),
    );
    rearNeck.position.set(0, tvCy + 0.08, tvCz - tvD / 2 - 0.38);
    this.tvGroup.add(rearNeck);

    // Dark recessed 4:3 CRT bezel framing the screen
    const bezelFrame = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(TV_SCREEN_W + 0.10, TV_SCREEN_H + 0.10, 0.05)),
      darkBezelMat,
    );
    bezelFrame.position.set(0, TV_SCREEN_CY, VCR_FRONT_Z - 0.008);
    this.tvGroup.add(bezelFrame);

    // Pitch-black glossy 4:3 CRT glass screen plane
    const glassPlane = new THREE.Mesh(
      this._track(new THREE.PlaneGeometry(TV_SCREEN_W, TV_SCREEN_H)),
      crtGlassMat,
    );
    glassPlane.position.set(0, TV_SCREEN_CY, VCR_FRONT_Z + 0.02);
    this.tvGroup.add(glassPlane);

    // Bottom control strip (y = -0.35): speaker grille louvers + red power LED + 2 rotary knobs
    const botY = -0.34;
    const louverGeo = this._track(new THREE.BoxGeometry(0.036, 0.28, 0.03));
    const louverMat = this._track(new THREE.MeshStandardMaterial({ color: 0x171411, roughness: 0.8 }));
    for (let i = 0; i < 22; i++) {
      const lx = -1.52 + i * 0.095;
      const louver = new THREE.Mesh(louverGeo, louverMat);
      louver.position.set(lx, botY, VCR_FRONT_Z + 0.008);
      this.tvGroup.add(louver);
    }

    // TV power LED
    this.tvLedMat = this._track(
      new THREE.MeshStandardMaterial({
        color: 0x3a1512,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.2,
      }),
    );
    const ledGeo = this._track(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 16));
    ledGeo.rotateX(Math.PI / 2);
    const tvLed = new THREE.Mesh(ledGeo, this.tvLedMat);
    tvLed.position.set(0.78, botY, VCR_FRONT_Z + 0.01);
    this.tvGroup.add(tvLed);

    // Two rotary channel/volume knobs on bottom right
    const knobGeo = this._track(new THREE.CylinderGeometry(0.115, 0.13, 0.09, 20));
    knobGeo.rotateX(Math.PI / 2);
    const knobMat = this._track(
      new THREE.MeshStandardMaterial({ color: 0x6f675c, roughness: 0.32, metalness: 0.35 }),
    );
    const capGeo = this._track(new THREE.CylinderGeometry(0.088, 0.088, 0.02, 18));
    capGeo.rotateX(Math.PI / 2);
    const capMat = this._track(
      new THREE.MeshStandardMaterial({ color: 0x3b362f, roughness: 0.45, metalness: 0.2 }),
    );
    [1.10, 1.44].forEach((kx) => {
      const k = new THREE.Mesh(knobGeo, knobMat);
      k.position.set(kx, botY, VCR_FRONT_Z + 0.04);
      this.tvGroup.add(k);
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(kx, botY, VCR_FRONT_Z + 0.086);
      this.tvGroup.add(cap);
    });

    // Subtle specular cabinet outline
    const tvEdges = new THREE.EdgesGeometry(
      this._track(new THREE.BoxGeometry(tvW, tvH, tvD)),
      30,
    );
    this._track(tvEdges);
    const tvEdgeLine = new THREE.LineSegments(
      tvEdges,
      this._track(
        new THREE.LineBasicMaterial({
          color: 0xfff5e4,
          transparent: true,
          opacity: 0.12,
        }),
      ),
    );
    tvEdgeLine.position.set(0, tvCy, tvCz);
    this.tvGroup.add(tvEdgeLine);
  }

  setVisible(visible) {
    this.root.visible = Boolean(visible);
  }

  setVcrOffset(yOffset) {
    this._vcrY = yOffset;
    this.vcrGroup.position.y = yOffset;
  }

  setTvOffset(yOffset) {
    this._tvY = yOffset;
    this.tvGroup.position.y = yOffset;
  }

  setFlapOpen(progress) {
    this._flapOpen = THREE.MathUtils.clamp(progress, 0, 1);
    if (this.flapPivot) {
      // Swing flap inward/upward into the VCR slot
      this.flapPivot.rotation.x = this._flapOpen * Math.PI * 0.48;
    }
  }

  setVcrPower(on) {
    if (!this.vcrLedMat) return;
    if (on) {
      this.vcrLedMat.color.setHex(0xff453a);
      this.vcrLedMat.emissive.setHex(0xff453a);
      this.vcrLedMat.emissiveIntensity = 1.8;
    } else {
      this.vcrLedMat.color.setHex(0x3a1512);
      this.vcrLedMat.emissive.setHex(0x000000);
      this.vcrLedMat.emissiveIntensity = 0;
    }
  }

  setTvPower(on) {
    if (!this.tvLedMat) return;
    if (on) {
      this.tvLedMat.color.setHex(0xff453a);
      this.tvLedMat.emissive.setHex(0xff453a);
      this.tvLedMat.emissiveIntensity = 1.6;
    } else {
      this.tvLedMat.color.setHex(0x3a1512);
      this.tvLedMat.emissive.setHex(0x000000);
      this.tvLedMat.emissiveIntensity = 0;
    }
  }

  setLcd(text = '--:--', active = false, accentColor = '#9df28b') {
    const key = `${text}|${active}|${accentColor}`;
    if (key === this._lastLcdKey) return;
    this._lastLcdKey = key;
    if (this._lcdCanvas && this._lcdTex) {
      paintVcrLcd(this._lcdCanvas, this._lcdTex, text, active, accentColor);
    }
  }

  /**
   * Projects the 3D 4:3 CRT TV screen rectangle and 3D VCR button bay into exact
   * CSS pixel coordinates relative to the WebGL canvas.
   */
  getProjectedRects(camera, canvasW, canvasH) {
    if (!camera || !canvasW || !canvasH) return null;
    this.root.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);

    const proj = (localX, localY, localZ, group) => {
      const v = new THREE.Vector3(localX, localY, localZ).applyMatrix4(group.matrixWorld);
      v.project(camera);
      return {
        x: (v.x * 0.5 + 0.5) * canvasW,
        y: (-v.y * 0.5 + 0.5) * canvasH,
      };
    };

    const sZ = VCR_FRONT_Z + 0.022;
    const sTL = proj(-TV_SCREEN_W / 2, TV_SCREEN_CY + TV_SCREEN_H / 2, sZ, this.tvGroup);
    const sBR = proj(TV_SCREEN_W / 2, TV_SCREEN_CY - TV_SCREEN_H / 2, sZ, this.tvGroup);

    const kZ = VCR_FRONT_Z + 0.015;
    const kTL = proj(-1.62, -1.12, kZ, this.vcrGroup);
    const kBR = proj(1.62, -1.76, kZ, this.vcrGroup);

    return {
      screen: {
        left: sTL.x,
        top: sTL.y,
        width: Math.max(0, sBR.x - sTL.x),
        height: Math.max(0, sBR.y - sTL.y),
      },
      keys: {
        left: kTL.x,
        top: kTL.y,
        width: Math.max(0, kBR.x - kTL.x),
        height: Math.max(0, kBR.y - kTL.y),
      },
    };
  }

  dispose() {
    for (const d of this._disposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
    this._disposables = [];
  }
}

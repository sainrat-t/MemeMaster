/** Les 18 dessins collés sur les colis : 6 par destinataire. Centrés sur l'origine, environ 180 × 160. */
import type { IndiceId } from './regles';

export function peindreIcone(ctx: CanvasRenderingContext2D, indice: IndiceId): void {
  const K = '#2d2326';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (indice) {
    // -------------------------------- Boby (Cinéma)
    case 'clap': {
      ctx.fillStyle = '#2d2a38';
      ctx.beginPath();
      ctx.roundRect(-78, -22, 156, 98, 10);
      ctx.fill();
      ctx.fillStyle = '#fffaf0';
      ctx.fillRect(-62, 6, 124, 10);
      ctx.fillRect(-62, 34, 88, 10);
      ctx.save();
      ctx.translate(-78, -24);
      ctx.rotate(-0.2);
      ctx.fillStyle = '#2d2a38';
      ctx.fillRect(0, -34, 156, 32);
      ctx.fillStyle = '#fffaf0';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(14 + i * 38, -34);
        ctx.lineTo(32 + i * 38, -34);
        ctx.lineTo(20 + i * 38, -2);
        ctx.lineTo(2 + i * 38, -2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      break;
    }
    case 'bobine': {
      ctx.fillStyle = '#e8b339';
      ctx.strokeStyle = K;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#332830';
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 40, Math.sin(a) * 40, 15, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'popcorn': {
      // Pop-corn qui déborde
      ctx.fillStyle = '#fff2c2';
      ctx.strokeStyle = '#c4963c';
      ctx.lineWidth = 5;
      for (const [px, py, pr] of [[-38, -36, 22], [-10, -54, 24], [24, -48, 23], [44, -26, 20], [0, -24, 22]] as const) {
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Cornet rayé rouge & blanc
      ctx.fillStyle = '#fffaf0';
      ctx.beginPath();
      ctx.moveTo(-64, -24);
      ctx.lineTo(64, -24);
      ctx.lineTo(44, 78);
      ctx.lineTo(-44, 78);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d9483f';
      for (const [x1, x2, b1, b2] of [[-60, -34, -42, -24], [-12, 12, -8, 8], [34, 60, 24, 42]] as const) {
        ctx.beginPath();
        ctx.moveTo(x1, -24);
        ctx.lineTo(x2, -24);
        ctx.lineTo(b2, 78);
        ctx.lineTo(b1, 78);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = K;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-64, -24);
      ctx.lineTo(64, -24);
      ctx.lineTo(44, 78);
      ctx.lineTo(-44, 78);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'etoile': {
      ctx.fillStyle = '#d2433f';
      ctx.beginPath();
      ctx.roundRect(-84, -74, 168, 148, 16);
      ctx.fill();
      ctx.fillStyle = '#f8c83c';
      ctx.strokeStyle = K;
      ctx.lineWidth = 6;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? 58 : 26;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'balai': {
      ctx.save();
      ctx.rotate(-0.52);
      ctx.fillStyle = '#a86b3a';
      ctx.strokeStyle = K;
      ctx.lineWidth = 6;
      ctx.fillRect(-10, -86, 20, 110);
      ctx.strokeRect(-10, -86, 20, 110);
      ctx.fillStyle = '#d2433f';
      ctx.fillRect(-28, 18, 56, 18);
      ctx.strokeRect(-28, 18, 56, 18);
      ctx.fillStyle = '#f0c450';
      ctx.beginPath();
      ctx.moveTo(-36, 36);
      ctx.lineTo(36, 36);
      ctx.lineTo(48, 86);
      ctx.lineTo(-48, 86);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      for (const x of [-24, -8, 8, 24]) {
        ctx.beginPath();
        ctx.moveTo(x, 42);
        ctx.lineTo(x * 1.2, 84);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'ticket': {
      ctx.save();
      ctx.rotate(-0.14);
      ctx.fillStyle = '#e05246';
      ctx.strokeStyle = K;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.roundRect(-92, -48, 184, 96, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fffaf0';
      ctx.beginPath();
      ctx.arc(-92, 0, 18, 0, Math.PI * 2);
      ctx.arc(92, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd978';
      ctx.lineWidth = 5;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(-64, -30, 128, 60);
      ctx.setLineDash([]);
      ctx.fillStyle = '#fffaf0';
      ctx.font = '600 32px Fredoka, Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CINÉ', 0, 12);
      ctx.restore();
      break;
    }

    // -------------------------------- Erickson (Vidéoclub)
    case 'cassette': {
      ctx.fillStyle = '#3c4a94';
      ctx.strokeStyle = K;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.roundRect(-90, -56, 180, 112, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fffaf0';
      ctx.fillRect(-72, -38, 144, 34);
      ctx.fillStyle = '#e8685c';
      ctx.fillRect(-72, -14, 144, 10);
      ctx.fillStyle = '#252638';
      ctx.beginPath();
      ctx.roundRect(-58, 8, 116, 34, 14);
      ctx.fill();
      ctx.fillStyle = '#fffaf0';
      for (const sx of [-30, 30]) {
        ctx.beginPath();
        ctx.arc(sx, 25, 11, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'manette': {
      ctx.fillStyle = '#5a6bc4';
      ctx.strokeStyle = K;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.roundRect(-92, -42, 184, 84, 40);
      ctx.fill();
      ctx.stroke();
      // Croix
      ctx.fillStyle = '#222436';
      ctx.fillRect(-62, -10, 44, 16);
      ctx.fillRect(-48, -24, 16, 44);
      // Boutons A / B
      ctx.fillStyle = '#e8584c';
      ctx.beginPath();
      ctx.arc(48, 8, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f6c23c';
      ctx.beginPath();
      ctx.arc(24, -10, 13, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'rembobiner': {
      ctx.fillStyle = '#4a5fb8';
      ctx.strokeStyle = K;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fffaf0';
      for (const ox of [-36, 12]) {
        ctx.beginPath();
        ctx.moveTo(ox + 34, -34);
        ctx.lineTo(ox - 16, 0);
        ctx.lineTo(ox + 34, 34);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'lunettes': {
      ctx.strokeStyle = '#2b2530';
      ctx.lineWidth = 12;
      ctx.fillStyle = '#cde6f8';
      ctx.beginPath();
      ctx.roundRect(-88, -32, 72, 64, 14);
      ctx.roundRect(16, -32, 72, 64, 14);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-16, -4);
      ctx.lineTo(16, -4);
      ctx.stroke();
      // Le fameux sparadrap blanc d'Erickson au milieu !
      ctx.fillStyle = '#fffdf4';
      ctx.strokeStyle = '#d4b48c';
      ctx.lineWidth = 4;
      ctx.fillRect(-13, -18, 26, 28);
      ctx.strokeRect(-13, -18, 26, 28);
      break;
    }
    case 'de20': {
      ctx.fillStyle = '#6b5ac4';
      ctx.strokeStyle = K;
      ctx.lineWidth = 7;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 2;
        const x = Math.cos(a) * 74;
        const y = Math.sin(a) * 74;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,250,240,0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -44);
      ctx.lineTo(42, 24);
      ctx.lineTo(-42, 24);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#fffaf0';
      ctx.font = '600 38px Fredoka, Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('20', 0, 16);
      break;
    }
    case 'piquants': {
      // Un hérisson de profil : dos en piquants, museau crème
      ctx.fillStyle = '#6d4c3b';
      ctx.strokeStyle = K;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(34, 48);
      for (let i = 0; i <= 8; i++) {
        const a = 0.86 * Math.PI + (i / 8) * 0.86 * Math.PI;
        const [c, d] = [Math.cos(a), Math.sin(a)];
        const n = a + 0.09 * Math.PI;
        ctx.lineTo(-10 + c * 80, 14 + d * 74);
        if (i < 8) ctx.lineTo(-10 + Math.cos(n) * 56, 14 + Math.sin(n) * 52);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f5dfb8';
      ctx.beginPath();
      ctx.moveTo(22, -26);
      ctx.quadraticCurveTo(56, -18, 88, 26);
      ctx.quadraticCurveTo(84, 48, 40, 52);
      ctx.lineTo(-44, 52);
      ctx.quadraticCurveTo(-6, 34, 22, -26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = K;
      ctx.beginPath();
      ctx.arc(87, 26, 11, 0, Math.PI * 2);
      ctx.arc(42, 8, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-30, 54);
      ctx.lineTo(-30, 66);
      ctx.moveTo(30, 54);
      ctx.lineTo(30, 66);
      ctx.stroke();
      break;
    }

    // -------------------------------- Lazare (Port)
    case 'ancre': {
      ctx.strokeStyle = '#1e5e73';
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.arc(0, -48, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.lineTo(0, 62);
      ctx.moveTo(-36, -12);
      ctx.lineTo(36, -12);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 16, 56, 0.25, Math.PI - 0.25);
      ctx.stroke();
      break;
    }
    case 'bouee': {
      ctx.strokeStyle = K;
      ctx.lineWidth = 7;
      ctx.fillStyle = '#fffaf0';
      ctx.beginPath();
      ctx.arc(0, 0, 72, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Quatre quartiers rouges
      ctx.fillStyle = '#d9483f';
      for (let i = 0; i < 4; i++) {
        const a = i * (Math.PI / 2) - 0.35;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 70, a, a + 0.7);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#fffaf0';
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'poisson': {
      ctx.fillStyle = '#2d8da6';
      ctx.strokeStyle = K;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-42, 0);
      ctx.lineTo(-82, -38);
      ctx.lineTo(-82, 38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(12, 0, 66, 42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fffaf0';
      ctx.beginPath();
      ctx.arc(44, -10, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = K;
      ctx.beginPath();
      ctx.arc(47, -10, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'parapluie': {
      ctx.strokeStyle = K;
      ctx.lineWidth = 7;
      ctx.fillStyle = '#2f6f8a';
      ctx.beginPath();
      ctx.arc(0, 4, 72, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -76);
      ctx.lineTo(0, 54);
      ctx.arc(-14, 54, 14, 0, Math.PI);
      ctx.stroke();
      break;
    }
    case 'longue_vue': {
      ctx.save();
      ctx.rotate(-0.34);
      ctx.strokeStyle = K;
      ctx.lineWidth = 6;
      ctx.fillStyle = '#c99438';
      ctx.fillRect(-86, -14, 58, 28);
      ctx.strokeRect(-86, -14, 58, 28);
      ctx.fillStyle = '#dfb14e';
      ctx.fillRect(-30, -20, 62, 40);
      ctx.strokeRect(-30, -20, 62, 40);
      ctx.fillStyle = '#f2cc6c';
      ctx.fillRect(30, -28, 56, 56);
      ctx.strokeRect(30, -28, 56, 56);
      ctx.fillStyle = '#73c2d9';
      ctx.fillRect(74, -22, 10, 44);
      ctx.restore();
      break;
    }
    case 'gouvernail': {
      ctx.strokeStyle = '#7a4b2a';
      ctx.lineWidth = 14;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 76, Math.sin(a) * 76);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 50, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#e4b65b';
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
}

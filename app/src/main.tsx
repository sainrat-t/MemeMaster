import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/michroma/latin-400.css';
import '@fontsource/vt323/latin-400.css';
import '@fontsource/permanent-marker/latin-400.css';
import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-500.css';
import '@fontsource/dm-sans/latin-700.css';
import './styles/tokens.css';
import './styles/antigravity.css';
import './styles/app.css';
import { App } from './App';
import { registerServiceWorker } from './hooks/usePwaInstall';
import { applyAppTheme, applyMomentDuJour, resolveInitialTheme } from './styles/theme';
import { momentDuJour } from './domain/semaine';

// Pose data-theme="village" par défaut (ou "vhs" si ?theme=vhs) + moment du jour
applyMomentDuJour(momentDuJour());
applyAppTheme(resolveInitialTheme());

// Eagerly preload Web Fonts used on 3D WebGL CanvasTextures & B3 theme test
if (typeof document !== 'undefined' && document.fonts && typeof document.fonts.load === 'function') {
  void Promise.all([
    document.fonts.load('400 66px "Permanent Marker"'),
    document.fonts.load('400 24px "Michroma"'),
    document.fonts.load('400 32px "VT323"'),
    document.fonts.load('700 32px "DM Sans"'),
    document.fonts.load('400 30px "Bebas Neue"'),
    document.fonts.load('italic 400 25px "DM Serif Display"'),
    document.fonts.load('700 24px "Fredoka"'),
    document.fonts.load('700 16px "Nunito"'),
  ]).catch(() => {});
}

registerServiceWorker();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

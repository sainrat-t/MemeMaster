import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/michroma/latin-400.css';
import '@fontsource/vt323/latin-400.css';
import '@fontsource/permanent-marker/latin-400.css';
import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-500.css';
import '@fontsource/dm-sans/latin-700.css';
import '@fontsource/bebas-neue/400.css';
import '@fontsource/dm-serif-display/400.css';
import '@fontsource/dm-serif-display/400-italic.css';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/nunito/500.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/playfair-display/700-italic.css';
import '@fontsource/titan-one/latin-400.css';
import '@fontsource/istok-web/latin-400.css';
import '@fontsource/istok-web/latin-700.css';
import '@fontsource/patrick-hand/latin-400.css';
import '@fontsource/courier-prime/latin-700.css';
import '@fontsource/anton/latin-400.css';
import '@fontsource/rubik/latin-400.css';
import '@fontsource/rubik/latin-500.css';
import '@fontsource/rubik/latin-700.css';
import '@fontsource/pixelify-sans/latin-700.css';
import './styles/tokens.css';
import './styles/ile-c/tokens.css';
import './styles/ile-c/bundle.css';
import './ui/ilec.css';
import './styles/floydbook.css';
import './styles/piquant.css';
import './styles/antigravity.css';
import './styles/app.css';
import { App } from './App';
import { hydrateStoredTokens } from './api/client';
import { registerServiceWorker } from './hooks/usePwaInstall';
import { isNativeCapacitor } from './native/runtime';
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

if (!isNativeCapacitor()) {
  registerServiceWorker();
}

void hydrateStoredTokens().finally(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
});

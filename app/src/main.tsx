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

// Eagerly preload Web Fonts used on 3D WebGL CanvasTextures (especially Permanent Marker)
// so the very first revealed cassette never renders with a system cursive fallback font.
if (typeof document !== 'undefined' && document.fonts && typeof document.fonts.load === 'function') {
  void Promise.all([
    document.fonts.load('400 66px "Permanent Marker"'),
    document.fonts.load('400 24px "Michroma"'),
    document.fonts.load('400 32px "VT323"'),
    document.fonts.load('700 32px "DM Sans"'),
    document.fonts.load('400 30px "Bebas Neue"'),
    document.fonts.load('italic 400 25px "DM Serif Display"'),
  ]).catch(() => {});
}

registerServiceWorker();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

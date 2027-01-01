import { networkInterfaces } from 'node:os';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const backendTarget = process.env.VITE_BACKEND_URL || 'http://127.0.0.1:8001';

/** Donne à la page l'adresse Wi-Fi du Mac, relue à chaque chargement : les liens et QR codes s'ouvrent sur un téléphone. */
const adresseWifi: Plugin = {
  name: 'adresse-wifi',
  apply: 'serve',
  transformIndexHtml() {
    const ip = Object.values(networkInterfaces()).flat().find((i) => i && i.family === 'IPv4' && !i.internal)?.address;
    return ip ? [{ tag: 'script', children: `window.__ADRESSE_WIFI__=${JSON.stringify(ip)}`, injectTo: 'head-prepend' }] : [];
  },
};

export default defineConfig({
  plugins: [react(), adresseWifi],
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': {
        target: backendTarget,
        changeOrigin: true,
      },
      '/embed': {
        target: backendTarget,
        changeOrigin: true,
      },
      '/.well-known': {
        target: backendTarget,
        changeOrigin: true,
      },
      '/tmdb-img': {
        target: 'https://image.tmdb.org',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/tmdb-img/, ''),
      },
      '^/@[^/]+/export\\.png': {
        target: backendTarget,
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 4173,
    host: true,
    proxy: {
      '/tmdb-img': {
        target: 'https://image.tmdb.org',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/tmdb-img/, ''),
      },
    },
  },
});

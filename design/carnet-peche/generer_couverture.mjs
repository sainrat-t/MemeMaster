/**
 * La couverture du carnet de pêche : la peau de Joseph, et un poisson doré à chaud.
 * `node design/carnet-peche/generer_couverture.mjs` : Chrome dessine `couverture.html` et écrit dans `app/public/carnet-peche/`.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = dirname(fileURLToPath(import.meta.url));
const sortie = join(ici, '../../app/public/carnet-peche');
const apercu = process.argv[2]; // Un dossier où poser aussi un aperçu en PNG
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const FICHIERS = { 'couverture.webp': sortie, 'dorure.webp': sortie, 'apercu.png': apercu };
mkdirSync(sortie, { recursive: true });

const profil = mkdtempSync(join(tmpdir(), 'carnet-'));
let chrome;
const serveur = createServer((q, r) => {
  const nom = q.url.slice(1);
  if (q.method === 'GET') return r.setHeader('content-type', 'text/html; charset=utf-8').end(readFileSync(join(ici, 'couverture.html')));
  const morceaux = [];
  q.on('data', (m) => morceaux.push(m)).on('end', () => {
    r.end();
    if (nom === 'fin') {
      chrome.on('exit', () => rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
      chrome.kill();
      serveur.close();
      serveur.closeAllConnections();
    } else if (nom === 'erreur') console.error(Buffer.concat(morceaux).toString());
    else if (FICHIERS[nom]) {
      const d = Buffer.concat(morceaux);
      writeFileSync(join(FICHIERS[nom], nom), d);
      console.log(nom, `${Math.round(d.length / 1024)} Ko`);
    }
  });
}).listen(0, '127.0.0.1', () => {
  chrome = spawn(CHROME, ['--headless=new', '--no-first-run', `--user-data-dir=${profil}`, `http://127.0.0.1:${serveur.address().port}/`], { stdio: 'ignore' });
});

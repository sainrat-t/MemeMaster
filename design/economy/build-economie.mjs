// Builds design/economy/economie.html: inlines econModel.js (exports stripped) into economie.src.html.
// Run: node design/economy/build-economie.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = (f) => fileURLToPath(new URL(f, import.meta.url));
const model = readFileSync(here('./econModel.js'), 'utf8').replace(/^export /gm, '');
const src = readFileSync(here('./economie.src.html'), 'utf8');
if (!src.includes('/*__MODEL__*/')) throw new Error('marker missing');
writeFileSync(here('./economie.html'), src.replace('/*__MODEL__*/', () => model));
console.log('economie.html written');

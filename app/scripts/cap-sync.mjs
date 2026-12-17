import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(appRoot);

const require = createRequire(import.meta.url);
const { loadConfig } = require('@capacitor/cli/dist/config');
const { sync } = require('@capacitor/cli/dist/tasks/sync');

const target = process.argv[2]; // optional: 'ios' | 'android'
const config = await loadConfig();
const platforms = target ? [target] : ['ios', 'android'];

for (const platform of platforms) {
  await sync(config, platform, false, false);
}

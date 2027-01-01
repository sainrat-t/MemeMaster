import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { CapacitorConfig } from '@capacitor/cli';

function readLocalEnvVar(key: string): string {
  if (process.env[key]) return String(process.env[key]).trim();
  const envLocalPath = resolve(process.cwd(), '.env.local');
  if (!existsSync(envLocalPath)) return '';
  try {
    const lines = readFileSync(envLocalPath, 'utf-8').split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      if (line.slice(0, eq).trim() === key) {
        return line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
      }
    }
  } catch {
    // ignore
  }
  return '';
}

const apiBaseUrl = readLocalEnvVar('VITE_API_BASE_URL');
const isLocalHttpDev = apiBaseUrl.startsWith('http://');

const config: CapacitorConfig = {
  appId: 'fr.studiolamarck.filmarena',
  appName: 'FilmIsland',
  webDir: 'dist',
  backgroundColor: '#FBF6EB',
  server: {
    androidScheme: isLocalHttpDev ? 'http' : 'https',
    iosScheme: 'capacitor',
  },
  android: {
    allowMixedContent: isLocalHttpDev,
  },
  ios: {
    contentInset: 'never',
    allowsLinkPreview: false,
    preferredContentMode: 'mobile',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      launchAutoHide: false,
      backgroundColor: '#FBF6EB',
      showSpinner: false,
    },
    StatusBar: {
      overlaysWebView: true,
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
};

export default config;

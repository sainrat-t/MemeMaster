import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { getPublicWebOrigin, isNativeCapacitor } from './runtime';

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = res.indexOf(',');
      resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

function isShareCancelError(err: unknown): boolean {
  if (err instanceof DOMException && err.name === 'AbortError') return true;
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return msg.includes('cancel') || msg.includes('abort') || msg.includes('dismiss');
}

/** Normalizes any relative path or `capacitor://localhost` URL into a real HTTPS shareable URL. */
export function normalizePublicShareUrl(rawUrl: string): string {
  if (!rawUrl) return getPublicWebOrigin();
  if (rawUrl.startsWith('/')) {
    return `${getPublicWebOrigin()}${rawUrl}`;
  }
  try {
    const parsed = new URL(rawUrl);
    if (
      parsed.protocol === 'capacitor:' ||
      (isNativeCapacitor() && parsed.hostname === 'localhost')
    ) {
      return `${getPublicWebOrigin()}${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
    return rawUrl;
  } catch {
    return rawUrl;
  }
}

/** Copie un texte. Sans HTTPS (essais sur le Wi-Fi), le presse-papiers moderne n'existe pas : on passe par un champ. */
export async function copierTexte(texte: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texte);
    return true;
  } catch {
    // Une feuille ouverte rend le reste de la page inerte : le champ se pose dedans
    const hote = document.querySelector('dialog[open]') ?? document.body;
    const champ = document.createElement('textarea');
    champ.value = texte;
    champ.readOnly = true;
    champ.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none;';
    hote.appendChild(champ);
    champ.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      champ.remove();
    }
  }
}

/** Le téléphone sait-il envoyer un lien vers une autre appli (messages, AirDrop…) ? */
export function peutPartager(): boolean {
  return isNativeCapacitor() || (typeof navigator !== 'undefined' && typeof navigator.share === 'function');
}

export async function shareOrCopyUrl(data: {
  url: string;
  title?: string;
  text?: string;
}): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  const publicUrl = normalizePublicShareUrl(data.url);
  if (isNativeCapacitor()) {
    try {
      const can = await Share.canShare().catch(() => ({ value: true }));
      if (can.value) {
        await Share.share({
          title: data.title,
          text: data.text,
          url: publicUrl,
          dialogTitle: data.title || 'Partager',
        });
        return 'shared';
      }
    } catch (err) {
      if (isShareCancelError(err)) return 'cancelled';
    }
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.share) {
      await navigator.share({ ...data, url: publicUrl });
      return 'shared';
    }
    return (await copierTexte(publicUrl)) ? 'copied' : 'failed';
  } catch (err) {
    if (isShareCancelError(err)) return 'cancelled';
    return (await copierTexte(publicUrl)) ? 'copied' : 'failed';
  }
}

/**
 * Shares a generated 9:16 Story or 16:9 OG PNG image:
 * - Native iOS / Android: writes temporary file to `Directory.Cache` and opens the native Share Sheet
 *   (Instagram Stories, WhatsApp, iMessage, Save Image).
 * - Web/PWA: tries `navigator.share({ files })`, falling back to `<a download>` file download.
 */
export async function sharePngBlob(opts: {
  blob: Blob;
  filename: string;
  title: string;
}): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const safeName = opts.filename.replace(/[^A-Za-z0-9._-]/g, '_');

  if (isNativeCapacitor()) {
    const base64Data = await blobToBase64(opts.blob);
    const written = await Filesystem.writeFile({
      path: safeName,
      data: base64Data,
      directory: Directory.Cache,
    });
    try {
      await Share.share({
        title: opts.title,
        files: [written.uri],
        dialogTitle: opts.title,
      });
      return 'shared';
    } catch (err) {
      if (isShareCancelError(err)) return 'cancelled';
      throw err;
    }
  }

  const file = new File([opts.blob], safeName, { type: opts.blob.type || 'image/png' });
  if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: opts.title,
      });
      return 'shared';
    } catch (err) {
      if (isShareCancelError(err)) return 'cancelled';
    }
  }

  const href = URL.createObjectURL(opts.blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 1500);
  return 'downloaded';
}

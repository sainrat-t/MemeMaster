import { shareOrCopyUrl } from '../../native/share';

/** Native share sheet when available (Capacitor iOS/Android & Web Share), clipboard copy otherwise. */
export async function shareOrCopy(data: {
  url: string;
  title?: string;
  text?: string;
}): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  return shareOrCopyUrl(data);
}

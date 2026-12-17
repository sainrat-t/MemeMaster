import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { isNativeCapacitor } from './runtime';

function canVibrate(): boolean {
  if (!isNativeCapacitor()) return false;
  if (
    typeof document !== 'undefined' &&
    document.documentElement.classList.contains('reduced-motion')
  ) {
    return false;
  }
  return true;
}

export function hapticLight(): void {
  if (!canVibrate()) return;
  void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
}

export function hapticMedium(): void {
  if (!canVibrate()) return;
  void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
}

export function hapticHeavy(): void {
  if (!canVibrate()) return;
  void Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {});
}

export function hapticSuccess(): void {
  if (!canVibrate()) return;
  void Haptics.notification({ type: NotificationType.Success }).catch(() => {});
}

export function hapticWarning(): void {
  if (!canVibrate()) return;
  void Haptics.notification({ type: NotificationType.Warning }).catch(() => {});
}

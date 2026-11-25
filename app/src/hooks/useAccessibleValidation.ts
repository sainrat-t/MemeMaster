import { useEffect, type RefObject } from 'react';

function linkError(el: HTMLElement, shown: boolean): void {
  const errorId = el.dataset.error;
  if (!errorId) return;
  const ids = (el.getAttribute('aria-describedby') || '')
    .split(/\s+/)
    .filter((id) => id && id !== errorId);
  if (shown) ids.push(errorId);
  if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
  else el.removeAttribute('aria-describedby');
}

function spokenText(node: HTMLElement): string {
  const copy = node.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
  copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => {
    n.replaceWith(`${n.getAttribute('aria-label')}: `);
  });
  return (copy.textContent || '').replace(/\s+/g, ' ').trim();
}

/**
 * Synchronizes native CSS `:user-invalid` with `aria-invalid`, dynamic `aria-describedby`
 * error links (`data-error`), and a single polite live region announcement (modern-web-guidance:
 * `validate-input-after-interaction` + `accessible-error-announcement`).
 */
export function useAccessibleValidation(
  containerRef: RefObject<HTMLElement | null>,
  enabled = true,
): void {
  useEffect(() => {
    if (!enabled) return;
    const root = containerRef.current;
    if (!root) return;

    const announcer = document.createElement('div');
    announcer.setAttribute('aria-live', 'polite');
    announcer.className = 'visually-hidden';
    document.body.append(announcer);

    let announceTimer: number | undefined;
    let announcedField: HTMLElement | null = null;
    const flagged = new WeakSet<HTMLElement>();
    const announced = new WeakSet<HTMLElement>();

    const announceError = (el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const errorEl = document.getElementById(errorId);
      if (!errorEl) return;
      const labelEl = el.labels?.[0];
      const label = labelEl ? `${spokenText(labelEl)}: ` : '';
      window.clearTimeout(announceTimer);
      announcer.textContent = '';
      announcedField = el;
      announceTimer = window.setTimeout(() => {
        announcer.textContent = label + spokenText(errorEl);
      }, 500);
    };

    const syncAria = (target: EventTarget | null, shouldAnnounce = false) => {
      if (!(target instanceof HTMLElement)) return;
      if (!target.matches('input, select, textarea')) return;
      const field = target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

      let invalid = false;
      try {
        invalid = field.matches(':user-invalid');
      } catch {
        invalid = field.classList.contains('user-invalid-fallback');
      }

      if (invalid) {
        if (shouldAnnounce && !announced.has(field)) {
          announceError(field);
          announced.add(field);
        }
        field.setAttribute('aria-invalid', 'true');
        linkError(field, true);
        flagged.add(field);
      } else if (flagged.has(field) || field.getAttribute('aria-invalid') !== 'true') {
        field.setAttribute('aria-invalid', 'false');
        linkError(field, false);
        flagged.delete(field);
        announced.delete(field);
        if (announcedField === field) {
          window.clearTimeout(announceTimer);
          announcer.textContent = '';
        }
      }
    };

    root.querySelectorAll('input, select, textarea').forEach((el) => syncAria(el));

    const onBlur = (e: Event) => syncAria(e.target, true);
    const onInput = (e: Event) => {
      if (e.target instanceof HTMLElement && e.target.hasAttribute('aria-invalid')) {
        syncAria(e.target, false);
      }
    };
    const onChange = (e: Event) => syncAria(e.target, true);
    const onInvalid = (e: Event) => {
      if (e.target instanceof HTMLElement) {
        announced.add(e.target);
        syncAria(e.target, false);
      }
    };
    const onReset = (e: Event) => {
      if (e.target instanceof HTMLFormElement) {
        const form = e.target;
        window.setTimeout(() => {
          Array.from(form.elements).forEach((el) => syncAria(el, false));
        });
      }
    };

    root.addEventListener('blur', onBlur, true);
    root.addEventListener('input', onInput);
    root.addEventListener('change', onChange, true);
    root.addEventListener('invalid', onInvalid, true);
    root.addEventListener('reset', onReset, true);

    return () => {
      window.clearTimeout(announceTimer);
      announcer.remove();
      root.removeEventListener('blur', onBlur, true);
      root.removeEventListener('input', onInput);
      root.removeEventListener('change', onChange, true);
      root.removeEventListener('invalid', onInvalid, true);
      root.removeEventListener('reset', onReset, true);
    };
  }, [containerRef, enabled]);
}

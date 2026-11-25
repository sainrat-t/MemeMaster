import React, { useEffect, useId, useRef } from 'react';

interface ModalDialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  lightDismiss?: boolean;
  children: React.ReactNode;
}

/**
 * Native <dialog> modal following modern-web-guidance:
 * - Uses showModal() for top-layer, inert background, Esc/back dismiss, and focus return.
 * - Never adds redundant role="dialog" or aria-modal.
 * - Uses closedby="any" with Safari pointer-outside fallback.
 * - Resets dialog.returnValue = '' on close.
 * - CSS enforces overscroll-behavior: contain on dialog:modal & overflow: hidden + overscroll-behavior: contain on ::backdrop.
 */
export function ModalDialog({
  open,
  title,
  onClose,
  lightDismiss = true,
  children,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onCloseRef.current();
    };

    dialog.addEventListener('close', handleClose);

    // Safari fallback when native closedby="any" is unavailable
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const handlePointerDown = (e: PointerEvent) => {
      if (!lightDismiss || 'closedBy' in HTMLDialogElement.prototype) return;
      pressedOutside = isOutside(e);
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (!lightDismiss || 'closedBy' in HTMLDialogElement.prototype) return;
      if (pressedOutside && isOutside(e)) dialog.close();
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [lightDismiss]);

  return (
    <dialog
      ref={dialogRef}
      className="mm-dialog"
      aria-labelledby={titleId}
      {...(lightDismiss ? ({ closedby: 'any' } as Record<string, string>) : {})}
    >
      <div className="mm-dialog-body">
        <div className="panel-head">
          <h2 id={titleId} className="section-title">
            {title}
          </h2>
          <button
            type="button"
            className="back-btn"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close dialog"
          >
            CLOSE
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

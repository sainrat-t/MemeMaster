import React, { useEffect, useId, useRef } from 'react';
import s from './ui.module.css';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  /** Accessible name; pass the id of a visible heading inside the sheet via labelledBy when there is one. */
  label?: string;
  labelledBy?: string;
  children: React.ReactNode;
}

/** Bottom sheet built on the native <dialog> (top layer, Esc to close, focus return). */
export function Sheet({ open, onClose, label, labelledBy, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement | null>(null);
  const fallbackId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const handleClose = () => onCloseRef.current();
    const handleClick = (e: MouseEvent) => {
      if (e.target === d) d.close();
    };
    d.addEventListener('close', handleClose);
    d.addEventListener('click', handleClick);
    return () => {
      d.removeEventListener('close', handleClose);
      d.removeEventListener('click', handleClick);
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={s.sheet}
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      id={fallbackId}
    >
      <div className={s.sheetBody}>
        <span className={s.grabber} aria-hidden="true" />
        {children}
      </div>
    </dialog>
  );
}

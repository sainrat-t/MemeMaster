import React from 'react';
import s from './ui.module.css';

export interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  if (!message) return null;
  return (
    <div className={s.toast} role="status" aria-live="polite">
      <span className={s.toastDot} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

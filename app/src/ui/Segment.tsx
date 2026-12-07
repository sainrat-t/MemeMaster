import React from 'react';
import { sound } from '../poc/sound.js';
import s from './ui.module.css';

export interface SegmentOption<T extends string = string> {
  value: T;
  label: string;
}

export interface SegmentProps<T extends string = string> {
  options: ReadonlyArray<SegmentOption<T>>;
  valeur: T;
  onChange: (valeur: T) => void;
  ariaLabel?: string;
}

export function Segment<T extends string = string>({
  options,
  valeur,
  onChange,
  ariaLabel,
}: SegmentProps<T>) {
  return (
    <div className={s.segment} role="tablist" aria-label={ariaLabel}>
      {options.map((opt) => {
        const actif = opt.value === valeur;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={actif}
            className={`${s.segmentBtn}${actif ? ` ${s.segmentBtnActif}` : ''}`}
            onClick={() => {
              sound.click(1.02);
              onChange(opt.value);
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

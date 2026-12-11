import { useEffect, useState, type RefObject } from 'react';

const STAGE_ASPECT = 9 / 16;

/**
 * Calcule la boîte 9:16 exacte couvrant le conteneur (`object-fit: cover` synchronisé)
 * afin que l'image de fond, les cadres en % et le canvas 3D transparent restent
 * verrouillés au pixel près sur tous les ratios d'écran.
 */
export function useStageLock(wrapRef: RefObject<HTMLDivElement | null>) {
  const [dims, setDims] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;

    const compute = () => {
      const vw = wrap.clientWidth || 390;
      const vh = wrap.clientHeight || 700;
      const viewAspect = vw / vh;
      let width: number;
      let height: number;
      if (viewAspect > STAGE_ASPECT) {
        width = vw;
        height = Math.round(vw / STAGE_ASPECT);
      } else {
        height = vh;
        width = Math.round(vh * STAGE_ASPECT);
      }
      setDims({ width, height });
    };

    compute();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(compute) : null;
    ro?.observe(wrap);
    window.addEventListener('resize', compute);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', compute);
    };
  }, [wrapRef]);

  return dims;
}

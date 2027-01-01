import React, { useMemo, useState } from 'react';
import { encode } from 'uqr';
import { copierTexte, peutPartager, shareOrCopyUrl } from '../../native/share';
import { sound } from '../../poc/sound.js';
import s from './FeuilleEmbarquement.module.css';

/** Le billet à montrer ou à envoyer : un QR code, et le même lien pour les messages. */
export function BilletQr({ titre, url, validite, onAnnuler }: { titre: string; url: string; validite: string | null; onAnnuler: () => void }) {
  const [etat, setEtat] = useState<'copie' | 'echec' | null>(null);
  const { trace, cote } = useMemo(() => {
    const qr = encode(url, { ecc: 'M', border: 0 });
    let d = '';
    qr.data.forEach((ligne, y) => ligne.forEach((plein, x) => { if (plein) d += `M${x} ${y}h1v1h-1z`; }));
    return { trace: d, cote: qr.size };
  }, [url]);

  const copier = async () => {
    sound.click(1.04);
    setEtat((await copierTexte(url)) ? 'copie' : 'echec');
  };
  const envoyer = async () => {
    sound.click(1.08);
    const issue = await shareOrCopyUrl({ title: titre, url });
    if (issue === 'copied') setEtat('copie');
    else if (issue === 'failed') setEtat('echec');
  };

  return (
    <div className={s.billet}>
      <p className={s.consigne}>À scanner avec l’appareil photo de ton invité.</p>
      {/* Quatre carrés de marge : sans elle, certains téléphones ne le lisent pas */}
      <svg className={s.qr} viewBox={`-4 -4 ${cote + 8} ${cote + 8}`} role="img" aria-label="QR code de l’invitation" shapeRendering="crispEdges">
        <path d={trace} />
      </svg>
      {validite && <p className={s.validite}>{validite}</p>}
      <div className={s.gestes}>
        {peutPartager() && (
          <button type="button" className="ilec-btn ilec-btn--s ilec-btn--lagoon ilec-btn--block" onClick={() => void envoyer()}>Envoyer le lien</button>
        )}
        <button type="button" className={`ilec-btn ilec-btn--s ilec-btn--block ${peutPartager() ? '' : 'ilec-btn--lagoon'}`} onClick={() => void copier()}>
          {etat === 'copie' ? 'Lien copié' : 'Copier le lien'}
        </button>
      </div>
      {etat === 'echec' && (
        <p className={s.message} role="alert">
          La copie est bloquée ici. Le lien : <span className={s.adresse}>{url}</span>
        </p>
      )}
      <button type="button" className={`ilec-chip ${s.lien}`} onClick={onAnnuler}>Annuler ce lien</button>
    </div>
  );
}

/**
 * Le Registre de la Poste, ouvert par Floyd : ta carte de trieur tamponnée, les 7 niveaux et leur paie,
 * le Hall of Fame du village, l'historique des tournées, et un partage de score en carte postale PNG.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/api';
import type { PostalState } from '../api/types';
import { NIVEAUX } from '../components/poste/regles';
import { useApp } from '../context/AppContext';
import { sound } from '../poc/sound.js';
import { EnTeteAppli, formatEntierFr } from '../ui';
import { quand } from './swapUtils';
import s from './RegistrePoste.module.css';

function Prix({ montant, signe = '' }: { montant: number; signe?: '' | '+' }) {
  return (
    <span className={s.prix}>
      <img src="/ile-c/bobine.svg" alt="Bobines : " width={13} height={13} draggable={false} />
      {signe}
      {formatEntierFr(montant)}
    </span>
  );
}

/** Fabrique une carte postale PNG tamponnée par Floyd pour partager son record. */
async function fabriquerCarteScore(pseudo: string, etat: PostalState): Promise<Blob | null> {
  const W = 1080;
  const H = 1080;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;

  // Papier crème par avion
  ctx.fillStyle = '#fbf4e2';
  ctx.fillRect(0, 0, W, H);

  // Liseré tricolore « Par Avion » tout autour
  const pas = 54;
  for (let i = 0; i < Math.ceil(W / pas) + 2; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#d2433f' : '#2f4778';
    ctx.beginPath();
    ctx.moveTo(i * pas, 0);
    ctx.lineTo(i * pas + 28, 0);
    ctx.lineTo(i * pas + 12, 22);
    ctx.lineTo(i * pas - 16, 22);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(i * pas, H - 22);
    ctx.lineTo(i * pas + 28, H - 22);
    ctx.lineTo(i * pas + 12, H);
    ctx.lineTo(i * pas - 16, H);
    ctx.closePath();
    ctx.fill();
  }

  // Cadre intérieur
  ctx.strokeStyle = '#c8bc9a';
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 56, W - 96, H - 112);

  // En-tête postal
  ctx.fillStyle = '#2f4778';
  ctx.font = '800 32px system-ui, sans-serif';
  ctx.fillText('LA POSTE DU VILLAGE · REGISTRE DE FLOYD', 86, 134);

  ctx.fillStyle = '#4a3525';
  ctx.font = '700 44px system-ui, sans-serif';
  ctx.fillText(`@${pseudo}`, 86, 210);

  // Ligne de séparation
  ctx.strokeStyle = '#dcd0b2';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(86, 246);
  ctx.lineTo(W - 86, 246);
  ctx.stroke();

  // Gros cachet rond incliné au centre
  ctx.save();
  ctx.translate(W / 2, 540);
  ctx.rotate(-0.08);
  ctx.strokeStyle = '#c8342d';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(0, 0, 236, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([16, 12]);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 206, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#c8342d';
  ctx.textAlign = 'center';
  ctx.font = '900 132px system-ui, sans-serif';
  ctx.fillText(String(etat.best_sorted), 0, 24);
  ctx.font = '800 38px system-ui, sans-serif';
  ctx.fillText(etat.best_sorted > 1 ? 'COLIS TRIÉS' : 'COLIS TRIÉ', 0, 82);
  if (etat.best_sorted > 0) {
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.fillText(`NIVEAU ${etat.best_level}`, 0, -108);
  }
  if (etat.my_rank) {
    ctx.font = '800 28px system-ui, sans-serif';
    ctx.fillText(`HALL OF FAME · #${etat.my_rank}`, 0, 138);
  }
  ctx.restore();

  // Pied de carte : total & série
  ctx.fillStyle = '#5c4938';
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Total cumulé : ${formatEntierFr(etat.total_sorted)} colis`, 86, 896);
  ctx.fillText(`Meilleure série : ×${etat.best_combo}`, 86, 944);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#2f4778';
  ctx.fillText('Signé et tamponné par Floyd', W - 86, 944);

  return new Promise((resolve) => cv.toBlob((blob) => resolve(blob), 'image/png'));
}

export function RegistrePostePage() {
  const { user } = useApp();
  const [etat, setEtat] = useState<PostalState | null>(null);
  const [panne, setPanne] = useState(false);
  const [onglet, setOnglet] = useState<'niveaux' | 'classement' | 'historique'>('niveaux');
  const [partageMsg, setPartageMsg] = useState<string | null>(null);

  const charger = useCallback(async () => {
    setPanne(false);
    try {
      setEtat(await api.getPostal());
    } catch {
      setPanne(true);
    }
  }, []);

  useEffect(() => {
    void charger();
  }, [charger]);

  const pseudo = (user?.username || 'trieur').replace(/^@/, '');

  const partager = async () => {
    if (!etat) return;
    sound.click(1.08);
    const rang = etat.my_rank ? ` · #${etat.my_rank} au Hall of Fame` : '';
    const texte = `Tri express chez Floyd : record de ${etat.best_sorted} colis (niveau ${etat.best_level})${rang} ! ${window.location.origin}/@${pseudo}`;

    try {
      const blob = await fabriquerCarteScore(pseudo, etat);
      const fichier = blob ? new File([blob], `poste-${pseudo}.png`, { type: 'image/png' }) : null;
      if (fichier && navigator.canShare?.({ files: [fichier] })) {
        await navigator.share({ title: 'Registre de la Poste', text: texte, files: [fichier] });
        setPartageMsg('Score partagé !');
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: 'Registre de la Poste', text: texte });
        setPartageMsg('Score partagé !');
        return;
      }
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `poste-${pseudo}.png`;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      }
      await navigator.clipboard?.writeText(texte);
      setPartageMsg('Carte téléchargée et texte copié !');
    } catch {
      try {
        await navigator.clipboard?.writeText(texte);
        setPartageMsg('Score copié dans le presse-papiers !');
      } catch {
        setPartageMsg('Impossible de copier automatiquement.');
      }
    }
  };

  let corps: React.ReactNode;
  if (panne) {
    corps = (
      <>
        <p className={s.message}>Le registre de la Poste ne se charge pas.</p>
        <button type="button" className="ilec-chip" onClick={() => void charger()}>
          Réessayer
        </button>
      </>
    );
  } else if (!etat) {
    corps = <p className={s.message}>Chargement…</p>;
  } else {
    const now = Date.now();
    corps = (
      <>
        {/* Carte postale / tampon personnel du joueur */}
        <section className={s.cartePostale}>
          <div className={s.cachet}>
            <span className={s.cachetHaut}>
              Niveau {etat.best_level}
            </span>
            <strong className={s.cachetScore}>{formatEntierFr(etat.best_sorted)}</strong>
            <span className={s.cachetBas}>colis max</span>
          </div>
          <div className={s.stats}>
            <div className={s.statLigne}>
              <span>Hall of Fame</span>
              <strong>{etat.my_rank ? `#${etat.my_rank}` : 'Non classé'}</strong>
            </div>
            <div className={s.statLigne}>
              <span>Total trié</span>
              <strong>{formatEntierFr(etat.total_sorted)} colis</strong>
            </div>
            <div className={s.statLigne}>
              <span>Meilleure série</span>
              <strong>×{formatEntierFr(etat.best_combo)}</strong>
            </div>
            <div className={s.statLigne}>
              <span>Tournées restantes</span>
              <strong>{etat.shifts}/{etat.daily_shifts} aujourd’hui</strong>
            </div>
          </div>
          {etat.best_sorted > 0 && (
            <button type="button" className="ilec-btn ilec-btn--gold ilec-btn--s ilec-btn--block" onClick={() => void partager()}>
              Partager mon tampon de score
            </button>
          )}
          {partageMsg && <p className={s.partageMsg} role="status">{partageMsg}</p>}
        </section>

        <div className={s.filtres}>
          {([
            ['niveaux', 'Niveaux'],
            ['classement', 'Hall of Fame'],
            ['historique', 'Historique'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className="ilec-chip"
              aria-pressed={onglet === id}
              onClick={() => {
                sound.click(1.02);
                setOnglet(id);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {onglet === 'niveaux' && (
          <ol className={s.liste}>
            {NIVEAUX.map(({ titre }, i) => (
              <li key={titre} className={`ilec-row ${s.niveau}`} data-atteint={etat.best_sorted >= etat.thresholds[i]}>
                <span className={s.rang}>{i + 1}</span>
                <span className="ilec-row__text">
                  <span className="ilec-row__title">{titre}</span>
                  <span className="ilec-row__meta">{i ? `Dès ${etat.thresholds[i]} colis triés` : 'Dès le premier colis'}</span>
                </span>
                <span className={s.paie}>
                  <Prix montant={etat.pay[i]} signe="+" />
                  <small>par colis</small>
                </span>
              </li>
            ))}
          </ol>
        )}

        {onglet === 'classement' && (
          etat.hall_of_fame.length ? (
            <ol className={s.liste}>
              {etat.hall_of_fame.map((e) => {
                return (
                  <li key={`${e.rank}-${e.username}`} className={`ilec-row ${s.hofLigne}`} data-moi={e.is_me}>
                    <span className={s.rang} data-top={e.rank <= 3}>#{e.rank}</span>
                    <span className="ilec-row__text">
                      <Link to={`/@${e.username}`} className={`ilec-row__title ${s.lien}`}>
                        @{e.username}
                      </Link>
                      <span className="ilec-row__meta">
                        {formatEntierFr(e.total_sorted)} colis au total · {e.shifts_played} tournée{e.shifts_played > 1 ? 's' : ''}
                      </span>
                    </span>
                    <span className={s.hofDroite}>
                      <strong className={s.hofScore}>{formatEntierFr(e.best_sorted)}</strong>
                      <span className="ilec-row__meta">Niveau {e.best_level}</span>
                    </span>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className={s.message}>Personne n’a encore fait de tournée. Passe au stand de colis !</p>
          )
        )}

        {onglet === 'historique' && (
          etat.recent_shifts.length ? (
            <ul className={s.liste}>
              {etat.recent_shifts.map((t) => (
                <li key={t.id} className="ilec-row">
                  <span className="ilec-row__text">
                    <span className={`ilec-row__title ${s.titreLigne}`}>
                      {t.sorted_count} colis trié{t.sorted_count > 1 ? 's' : ''}
                    </span>
                    <span className="ilec-row__meta">
                      {quand(t.ended_at, now)} · niveau {t.level} · série ×{t.best_combo} · {t.errors_count} erreur{t.errors_count > 1 ? 's' : ''}
                    </span>
                  </span>
                  {t.bobines > 0 && <Prix montant={t.bobines} signe="+" />}
                </li>
              ))}
            </ul>
          ) : (
            <p className={s.message}>Aucune tournée enregistrée.</p>
          )
        )}
      </>
    );
  }

  return (
    <div className={s.page}>
      <EnTeteAppli
        titre="Registre de la Poste"
        sousTitre={
          etat
            ? `Record : ${formatEntierFr(etat.best_sorted)} colis · ${formatEntierFr(etat.total_sorted)} au total`
            : undefined
        }
      />
      <main className={s.corps}>{corps}</main>
    </div>
  );
}

// Fenêtre Programmation de l'ordinateur : une colonne par film, une ligne par bonus, le total en bas.
import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import type { ComboProgressOut, DraftPreviewOut, LineupSlotSnapshot } from '../api/playtestApi';
import { resolveCaseTone } from '../domain/boitier';
import { useProgrammation } from '../hooks/useProgrammation';
import { useSemaine } from '../hooks/useSemaine';
import { formatStickerRule, STICKER_CATALOG } from '../poc/catalog.js';
import { resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';
import { sound } from '../poc/sound.js';
import { GameStickerBadge } from './GameStickerBadge';
import s from './OrdinateurProgrammation.module.css';

/** Ce qu'il faut réunir (manifeste §9.3), dit avec des mots de joueur. */
const CONDITIONS: Record<string, string> = {
  exception_culturelle: '5 films français',
  tour_du_monde: '5 pays différents',
  nuit_us: '5 films américains',
  quinte_de_genre: '5 films du même genre',
  trio_de_genre: '3 films du même genre',
  circuit_inde: '5 petites sorties',
  marathon: '11 h de films',
  seance_express: '8 h max de films',
  les_increvables: '3 films en semaine 4+',
  cycle_acteur_2: '2 films avec la même star',
  cycle_acteur_3: '3 films avec la même star',
  double_real: '2 films, même réalisation',
};
const A_COMPLETER_MAX = 2;

const nombre = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
const duree = (min: number) => `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;
/** « Cycle Acteur (×2) » se lirait comme un multiplicateur. */
const nomCombo = (nom: string) => nom.replace(/\s*\(×\d\)$/, '');
const bonus = (plus: number, fois: number) =>
  [plus > 0 && `+${nombre(plus)}`, fois > 1 && `×${nombre(fois)}`].filter(Boolean).join(' ');

/** Les combos pas encore allumés qui rapporteraient plus que celui déjà allumé dans leur famille. */
function aCompleter(preview: DraftPreviewOut): ComboProgressOut[] {
  const acquis = new Map(preview.combos.map((c) => [c.family, c.multi_add]));
  return (preview.combo_progress ?? [])
    .filter((c) => !c.triggered && c.current >= 2 && c.multi_add > (acquis.get(c.family) ?? 0))
    .slice(0, A_COMPLETER_MAX);
}

function Guirlande({ nom, detail, salles, gain, allumee }: { nom: string; detail: string; salles: number[]; gain: number; allumee: boolean }) {
  return (
    <li className={s.ligne} data-allumee={allumee}>
      <p className={s.nom}>
        <strong>{nom}</strong> <span>{detail}</span>
      </p>
      <div className={s.colonnes}>
        <span className={s.fil} aria-hidden="true" />
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={s.ampoule} data-compte={salles.includes(n)} aria-hidden="true" />
        ))}
        <b className={s.gain}>+{nombre(gain)}</b>
      </div>
      <span className={s.lu}>{salles.length > 0 && `Salles ${salles.join(', ')}`}</span>
    </li>
  );
}

export function FenetreProgrammation({ onChoisirSalle }: { onChoisirSalle: (salle: number) => void }) {
  const prog = useProgrammation();
  const semaine = useSemaine();
  const [regle, setRegle] = useState<string | null>(null);
  const verrou = prog.semaineVerrouillee;
  const salles = verrou ? prog.sallesEnCours : prog.sallesProchaines;
  const preview = (verrou ? prog.programmationEnCours?.preview : prog.prochaineProgrammation?.preview) ?? null;

  const eteints = (preview?.alerts ?? []).filter((a) => a.code === 'postponed_film' || a.code === 'archived_film');
  const horsJeu = new Set(eteints.map((a) => a.room_number));
  const actifs = salles.map(({ salle, slot }) => (slot && !horsJeu.has(salle) ? slot : null));

  // Un nom par finition présente, de la plus courante à la plus rare
  const boitiers = [...new Map(actifs.flatMap((f) => (f && ton(f) !== 'standard' ? [[f.case_display_name, f] as const] : []))).values()].sort(
    (a, b) => a.case_tier - b.case_tier,
  );
  const foisBoitiers = actifs.reduce((t, f) => t * (f?.case_multi_times || 1), 1);

  const stickers = salles.map(({ slot }) => (slot?.stickers ?? []).filter((st) => !st.is_decorative).slice(0, 3));
  const tous = stickers.flat();
  const effet = (st: LineupSlotSnapshot['stickers'][number]) =>
    `${nomSticker(st.code)} : ${formatStickerRule(st.code, st.actor_name || st.director_name || null)}`;
  const foisStickers = (preview?.static_times_multi ?? 1) / foisBoitiers;
  const enAttente = (preview?.pending_paris_count ?? 0) + (preview?.has_llama ? 1 : 0);

  const restants = preview && !verrou ? aCompleter(preview) : [];
  // Même ordre que les lignes du tableau : combos, boîtiers, stickers
  const addition = preview
    ? [1, preview.combo_multi_add, preview.case_multi_add, preview.static_sticker_multi_add].filter((n) => n > 0).map(nombre).join(' + ')
    : '';
  const fois = preview?.static_times_multi ?? 1;

  return (
    <div className={s.contenu}>
      <p className={s.info}>
        {verrou ? `Verrouillée jusqu'au Tape Report, ${semaine.libelleTapeReportCourt}` : 'Touche une affiche pour la changer'}
      </p>

      <div className={s.tableau}>
        <div className={`${s.colonnes} ${s.affiches}`}>
          {salles.map(({ salle, slot }) => {
            const url = slot?.poster_path ? resolveTmdbPosterUrl(slot.poster_path) : null;
            return (
              <button
                key={salle}
                type="button"
                className={s.affiche}
                data-boitier={slot ? ton(slot) : 'standard'}
                data-vide={!slot}
                data-hors-jeu={horsJeu.has(salle)}
                onClick={() => onChoisirSalle(salle)}
                aria-label={`Salle ${salle} : ${slot ? `${slot.title}, boîtier ${slot.case_display_name}` : 'libre'}${verrou ? '' : slot ? ', changer le film' : ', choisir un film'}`}
              >
                {url ? <img src={url} alt="" draggable={false} /> : <span>{slot ? slot.title : '+'}</span>}
                <b>{verrou ? <Lock size={11} strokeWidth={3} aria-hidden="true" /> : salle}</b>
              </button>
            );
          })}
          {!verrou && (
            <span className={s.verrou}>
              <Lock size={14} strokeWidth={3} aria-label="Verrouillage" />
              {semaine.libelleVerrouillageCourt}
            </span>
          )}
        </div>

        {eteints.map((a) => (
          <p key={a.room_number} className={s.alerte}>
            {a.title} ne marquera rien : {a.code === 'postponed_film' ? 'sortie reportée' : "plus à l'affiche"}.
          </p>
        ))}

        <ul className={s.lignes}>
          {preview?.combos.map((c) => (
            <Guirlande key={c.code} nom={nomCombo(c.display_name)} detail={CONDITIONS[c.code] ?? c.detail} salles={c.room_numbers} gain={c.multi_add} allumee />
          ))}

          <li className={s.ligne}>
            <p className={`${s.nom} ${s.finitions}`}>
              <strong>Boîtiers</strong>
              {boitiers.length === 0 && <span>tous Standard</span>}
              {boitiers.map((f) => (
                <span key={f.case_display_name} className={s.jeton} data-boitier={ton(f)}>
                  {f.case_display_name}
                </span>
              ))}
            </p>
            {boitiers.length > 0 && (
              <div className={s.colonnes}>
                {actifs.map((f, i) => (
                  <span key={i} className={s.jeton} data-boitier={f ? ton(f) : 'standard'}>
                    {f && bonus(f.case_multi_add, f.case_multi_times)}
                  </span>
                ))}
                <b className={s.gain}>{bonus(preview?.case_multi_add ?? 0, foisBoitiers)}</b>
              </div>
            )}
          </li>

          <li className={s.ligne}>
            <p className={s.nom} aria-live="polite">
              <strong>Stickers</strong>{' '}
              <span>
                {tous.length === 0
                  ? 'aucun'
                  : (regle ?? (tous.length === 1 ? effet(tous[0]) : 'touche-les pour lire leur effet'))}
              </span>
            </p>
            {tous.length > 0 && (
              <div className={s.colonnes}>
                {stickers.map((liste, i) => (
                  <span key={i} className={s.pile}>
                    {liste.map((st, j) => (
                      <button
                        key={`${st.code}-${j}`}
                        type="button"
                        aria-label={effet(st)}
                        onClick={() => {
                          sound.click(1.05);
                          setRegle(effet(st));
                        }}
                      >
                        <GameStickerBadge code={st.code} family={st.family} paramName={st.actor_name || st.director_name} size="sm" />
                      </button>
                    ))}
                  </span>
                ))}
                <b className={s.gain}>{bonus(preview?.static_sticker_multi_add ?? 0, foisStickers)}</b>
              </div>
            )}
          </li>
        </ul>

        {restants.length > 0 && (
          <section className={s.aCompleter}>
            <h3 className={s.section}>
              Combos à compléter <span>non comptés</span>
            </h3>
            <ul className={s.lignes}>
              {restants.map((c) => {
                const manque = c.target - c.current;
                return (
                  <Guirlande
                    key={c.code}
                    nom={nomCombo(c.display_name)}
                    detail={`${CONDITIONS[c.code] ?? c.label}, encore ${c.unit === 'min' ? duree(manque) : manque}`}
                    salles={c.matching_rooms}
                    gain={c.multi_add}
                    allumee={false}
                  />
                );
              })}
            </ul>
          </section>
        )}
      </div>

      {preview && (
        <div className={s.total}>
          <p>
            <strong>Multiplie tes jetons par</strong>
            <span>{fois > 1 ? `(${addition}) × ${nombre(fois)}` : addition}</span>
            {enAttente > 0 && (
              <span>
                {enAttente > 1 ? `${enAttente} stickers se jouent` : '1 sticker se joue'} encore au Tape Report
              </span>
            )}
          </p>
          <b>×{nombre(preview.static_total_multi)}</b>
        </div>
      )}
    </div>
  );
}

const ton = (f: LineupSlotSnapshot) => resolveCaseTone(f.case_finish_code, f.case_tier, f.case_display_name);
const nomSticker = (code: string) => (STICKER_CATALOG as Record<string, { name?: string }>)[code]?.name ?? code;

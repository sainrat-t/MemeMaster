// Lieu village (B3) : La loge (édition de ma vitrine publique)
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, Lock } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import { HOLO_LABELS, normalizeRarity, rarityRank } from '../api/cardMapper';
import type { UserCard } from '../api/types';
import { useApp } from '../context/AppContext';
import { useBobines } from '../hooks/useBobines';
import { FR } from '../i18n/fr';
import { resolveFilmGenres, resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';
import { sound } from '../poc/sound.js';
import {
  Bouton,
  Carte,
  CompteurBobines,
  Etiquette,
  LieuScreen,
  LigneCarte,
  Replique,
  Segment,
} from '../ui';
import { cfgNum } from './swapUtils';
import v from './V0Screens.module.css';
import s from './ShowcaseEditPage.module.css';

type SaveState = 'saved' | 'saving' | 'error';
type ExportFormat = 'story' | 'og';

const HOLD_MS = 450;
const SAVE_DELAY_MS = 550;

function finishMult(c: UserCard): number {
  return (HOLO_LABELS[c.holo_variant || 'none'] || HOLO_LABELS.none).mult;
}

function rarestFirst(a: UserCard, b: UserCard): number {
  return (
    rarityRank(b.current_rarity) - rarityRank(a.current_rarity) ||
    finishMult(b) - finishMult(a) ||
    (b.sticker_impacts?.length ?? 0) - (a.sticker_impacts?.length ?? 0) ||
    new Date(b.pulled_at).getTime() - new Date(a.pulled_at).getTime()
  );
}

export function ShowcaseEditPage() {
  const navigate = useNavigate();
  const { user, config, refreshAll, showToast } = useApp();
  const { solde } = useBobines();
  const username = user && !user.is_guest ? user.username : null;

  const [inventory, setInventory] = useState<UserCard[] | null>(null);
  const [shelfCards, setShelfCards] = useState<UserCard[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [maxSlots, setMaxSlots] = useState<number>(user?.showcase_max_slots ?? 6);
  const [full, setFull] = useState(false);
  const [moving, setMoving] = useState<number | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [fmt, setFmt] = useState<ExportFormat>('story');
  const [buying, setBuying] = useState(false);
  const [exporting, setExporting] = useState(false);

  const pending = useRef<string[] | null>(null);
  const lastTried = useRef<string[] | null>(null);
  const saveTimer = useRef<number | undefined>(undefined);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const holdTimer = useRef<number | undefined>(undefined);
  const heldSlot = useRef<number | null>(null);

  useEffect(() => {
    if (user?.showcase_max_slots) setMaxSlots(user.showcase_max_slots);
  }, [user?.showcase_max_slots]);

  useEffect(() => {
    if (!username) return;
    let active = true;
    api
      .getShowcase(username)
      .then((sc) => {
        if (!active) return;
        setShelfCards(sc.slots);
        setSelected(sc.slots.map((c) => c.id));
        if (sc.max_slots) setMaxSlots(sc.max_slots);
      })
      .catch(() => {})
      .finally(() => active && setLoaded(true));
    api
      .getInventory({ limit: 300 })
      .then((cards) => active && setInventory(cards))
      .catch(() => active && setInventory([]));
    return () => {
      active = false;
    };
  }, [username]);

  const runSave = useCallback((ids: string[]) => {
    lastTried.current = ids;
    chain.current = chain.current.then(async () => {
      try {
        if (ids.length === 0) {
          setSaveState('saved');
          return;
        }
        const res = await api.updateShowcase(ids);
        setShelfCards(res.slots);
        if (!pending.current) setSaveState('saved');
      } catch {
        if (!pending.current) setSaveState('error');
      }
    });
    return chain.current;
  }, []);

  const flush = useCallback(() => {
    window.clearTimeout(saveTimer.current);
    const ids = pending.current;
    pending.current = null;
    if (ids) return runSave(ids);
    return chain.current;
  }, [runSave]);

  useEffect(
    () => () => {
      window.clearTimeout(saveTimer.current);
      window.clearTimeout(holdTimer.current);
      if (pending.current && pending.current.length > 0) {
        api.updateShowcase(pending.current).catch(() => {});
      }
    },
    [],
  );

  const commit = (ids: string[]) => {
    setSelected(ids);
    pending.current = ids;
    setSaveState('saving');
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      void flush();
    }, SAVE_DELAY_MS);
  };

  const byId = useMemo(() => {
    const m = new Map<string, UserCard>();
    shelfCards.forEach((c) => m.set(c.id, c));
    inventory?.forEach((c) => m.set(c.id, c));
    return m;
  }, [shelfCards, inventory]);

  const picker = useMemo(() => (inventory ? [...inventory].sort(rarestFirst) : []), [inventory]);
  const shelf = selected.map((id) => byId.get(id)).filter((c): c is UserCard => Boolean(c));

  if (!user) return null;

  if (!username) {
    return (
      <LieuScreen
        titre="MA VITRINE"
        onRetour={() => navigate('/me')}
        panneau={
          <Carte categorie="COMPTE REQUIS">
            <LigneCarte
              libelle="Sauvegarde ta Vidéothèque pour créer ta vitrine"
              sousTexte="Choisis ton @pseudo public pour partager tes cassettes favorites et ta programmation."
              valeur={<Etiquette ton="or"><Lock size={11} aria-hidden="true" /> Compte lié</Etiquette>}
            />
            <Bouton variante="principal" plein to="/account">
              LIER MON COMPTE
            </Bouton>
          </Carte>
        }
      />
    );
  }

  const slotCost = cfgNum(config.economy, 'showcase_slot_cost_shards');
  const maxAllowed = cfgNum(config.economy, 'showcase_max_slots') ?? 8;
  const canExpand = slotCost !== undefined && maxSlots < maxAllowed;

  const toggleTape = (id: string) => {
    setMoving(null);
    if (selected.includes(id)) {
      setFull(false);
      commit(selected.filter((x) => x !== id));
      return;
    }
    if (selected.length >= maxSlots) {
      setFull(true);
      sound.click(0.7);
      return;
    }
    setFull(false);
    commit([...selected, id]);
  };

  const activateSlot = (i: number) => {
    setFull(false);
    if (moving === null) {
      commit(selected.filter((_, idx) => idx !== i));
      return;
    }
    if (moving !== i) {
      const next = [...selected];
      [next[moving], next[i]] = [next[i], next[moving]];
      commit(next);
    }
    setMoving(null);
  };

  const startHold = (i: number) => {
    window.clearTimeout(holdTimer.current);
    heldSlot.current = null;
    holdTimer.current = window.setTimeout(() => {
      heldSlot.current = i;
      setMoving(i);
      setFull(false);
      sound.click(1.2);
      navigator.vibrate?.(12);
    }, HOLD_MS);
  };
  const cancelHold = () => window.clearTimeout(holdTimer.current);

  const onSlotClick = (i: number) => {
    if (heldSlot.current === i) {
      heldSlot.current = null;
      return;
    }
    sound.click(1.0);
    activateSlot(i);
  };

  const buySlot = async () => {
    if (buying) return;
    setBuying(true);
    try {
      const res = await api.buyShowcaseSlot();
      setMaxSlots(res.showcase_max_slots);
      setFull(false);
      showToast(`Emplacement ${res.showcase_max_slots} débloqué`);
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Achat impossible');
    } finally {
      setBuying(false);
    }
  };

  const exportImage = async () => {
    if (exporting) return;
    setExporting(true);
    const url = `/api/showcase/${encodeURIComponent(username)}/export.png?format=${fmt}`;
    const filename = `filmarena-${username}-${fmt}.png`;
    try {
      await flush();
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const file = new File([blob], filename, { type: blob.type || 'image/png' });
      let shared = false;
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: `filmarena · @${username}` });
          shared = true;
        } catch (err) {
          shared = err instanceof DOMException && err.name === 'AbortError';
        }
      }
      if (!shared) {
        const href = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = href;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(href), 1500);
        showToast('Image téléchargée');
      }
    } catch {
      window.open(url, '_blank', 'noopener');
    } finally {
      setExporting(false);
    }
  };

  const statusTag =
    saveState === 'error' ? (
      <Bouton
        variante="danger"
        compact
        onClick={() => lastTried.current && void runSave(lastTried.current)}
      >
        RÉESSAYER
      </Bouton>
    ) : (
      <Etiquette ton={saveState === 'saving' ? 'or' : 'succes'}>
        {saveState === 'saving' ? 'ENREGISTREMENT…' : 'ENREGISTRÉ'}
      </Etiquette>
    );

  return (
    <LieuScreen
      titre="MA VITRINE"
      onRetour={() => navigate('/me')}
      actionEntete={loaded ? statusTag : <CompteurBobines solde={solde} to="/shop" />}
      scene={
        <div className={v.sceneBloc}>
          <div className={v.sceneEntete}>
            <span className={v.sceneTitre}>VITRINE · @{username}</span>
            <span className={v.sceneSousTitre}>
              {moving !== null
                ? `Emplacement ${moving + 1} · touche sa nouvelle place`
                : full
                  ? 'Vitrine pleine · retire une cassette d’abord'
                  : `${selected.length}/${maxSlots} emplacements`}
            </span>
          </div>
          <p className={s.aideTexte}>
            Touche une cassette pour l’ajouter ou la retirer. Maintiens un emplacement pour réorganiser.
          </p>
        </div>
      }
      panneau={
        <>
          <Carte categorie={`EMPLACEMENTS (${selected.length}/${maxSlots})`}>
            <ol className={s.emplacementsGrille}>
              {Array.from({ length: maxSlots }, (_, i) => {
                const card = shelf[i];
                const n = i + 1;
                const poster = card ? resolveTmdbPosterUrl(card.short.poster_path) : null;
                return (
                  <li
                    key={card ? card.id : `empty-${i}`}
                    className={[
                      s.emplacement,
                      card ? s.emplacementActif : '',
                      moving === i ? s.emplacementDeplacement : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    {card ? (
                      <button
                        type="button"
                        className={s.emplacementBtn}
                        aria-label={`Emplacement ${n} : ${card.short.clean_title}`}
                        onPointerDown={() => startHold(i)}
                        onPointerUp={cancelHold}
                        onPointerLeave={cancelHold}
                        onPointerCancel={cancelHold}
                        onContextMenu={(e) => e.preventDefault()}
                        onClick={() => onSlotClick(i)}
                      >
                        {poster ? (
                          <img src={poster} alt={card.short.clean_title} className={s.emplacementImg} />
                        ) : (
                          <span className={s.emplacementTitre}>{card.short.clean_title}</span>
                        )}
                        <span className={s.emplacementNum} aria-hidden="true">{n}</span>
                        {moving === i && <span className={s.emplacementRetirer}>BOUGER</span>}
                      </button>
                    ) : (
                      <>
                        <span aria-hidden="true" className={s.emplacementVidePlus}>+</span>
                        <span className={s.emplacementNum} aria-hidden="true">{n}</span>
                      </>
                    )}
                  </li>
                );
              })}

              {canExpand && slotCost !== undefined && (
                <li className={s.emplacement}>
                  {solde >= slotCost ? (
                    <button
                      type="button"
                      className={s.achatTuile}
                      disabled={buying}
                      onClick={() => {
                        sound.click(1.0);
                        void buySlot();
                      }}
                    >
                      <span className={s.achatLabel}>+1 PLACE</span>
                      <span className={s.achatCout}>{slotCost} {FR.bobines}</span>
                    </button>
                  ) : (
                    <Link to="/shop" className={s.achatTuile} onClick={() => sound.click(1.0)}>
                      <span className={s.achatLabel}>+1 PLACE</span>
                      <span className={s.achatCout}>{slotCost}</span>
                    </Link>
                  )}
                </li>
              )}
            </ol>
          </Carte>

          <Carte categorie="PARTAGER EN IMAGE">
            <Segment<ExportFormat>
              ariaLabel="Format d'image"
              valeur={fmt}
              onChange={setFmt}
              options={[
                { value: 'story', label: 'STORY 9:16' },
                { value: 'og', label: 'POST 16:9' },
              ]}
            />
            <Bouton
              variante="principal"
              plein
              disabled={exporting || shelf.length === 0}
              onClick={() => void exportImage()}
            >
              <Download size={15} aria-hidden="true" />
              {exporting
                ? 'GÉNÉRATION…'
                : fmt === 'story'
                  ? 'PARTAGER / TÉLÉCHARGER (9:16)'
                  : 'PARTAGER / TÉLÉCHARGER (16:9)'}
            </Bouton>
            <Bouton variante="secondaire" plein to={`/@${username}`}>
              VOIR MA VITRINE PUBLIQUE
            </Bouton>
          </Carte>

          {picker.length > 0 && (
            <Carte categorie={`TES CASSETTES · PAR RARETÉ (${picker.length})`}>
              <ul className={s.pickerGrille}>
                {picker.map((c) => {
                  const on = selected.includes(c.id);
                  const poster = resolveTmdbPosterUrl(c.short.poster_path);
                  const genres = resolveFilmGenres(c.short);
                  const rar = normalizeRarity(c.current_rarity);
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        className={[s.pickerBtn, on ? s.pickerBtnActif : ''].filter(Boolean).join(' ')}
                        aria-pressed={on}
                        onClick={() => {
                          sound.click(on ? 0.9 : 1.1);
                          toggleTape(c.id);
                        }}
                      >
                        <div className={s.pickerPosterWrap}>
                          {poster ? (
                            <img src={poster} alt={c.short.clean_title} className={s.emplacementImg} loading="lazy" />
                          ) : (
                            <span className={s.emplacementTitre}>{c.short.clean_title}</span>
                          )}
                          {on && (
                            <span className={s.pickerBadgeSel} aria-hidden="true">
                              <Check size={12} />
                            </span>
                          )}
                        </div>
                        <span
                          aria-hidden="true"
                          style={{ height: 4, width: '100%', background: `var(--rarity-${rar}-bg)` }}
                        />
                        <div className={s.pickerCorps}>
                          <span className={s.pickerTitre}>{c.short.clean_title}</span>
                          <div className={v.pucesLigne}>
                            {genres[0] && (
                              <Etiquette genreCode={genres[0].code}>
                                {genres[0].code}
                              </Etiquette>
                            )}
                            {c.case_impact && c.case_impact.tier > 0 && (
                              <Etiquette ton="or">{c.case_impact.display_name}</Etiquette>
                            )}
                          </div>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Carte>
          )}

          <Replique
            qui="staff"
            texte="Ta vitrine publique affiche tes cassettes favorites, tes meilleurs scores publiés et ta programmation en cours après mardi 17h01."
          />
        </>
      }
    />
  );
}

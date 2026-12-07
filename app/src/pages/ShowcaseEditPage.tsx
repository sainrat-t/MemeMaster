import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/api';
import { HOLO_LABELS, rarityRank } from '../api/cardMapper';
import type { UserCard } from '../api/types';
import {
  CassetteFace,
  Key,
  KeyLink,
  LcdChip,
  LockIcon,
  ScreenHeader,
  SectionLabel,
  ShardIcon,
  cardToCassette,
  finishName,
  labelBg,
  rarityBg,
  rarityCode,
  rarityFg,
  rarityName,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { sound } from '../poc/sound.js';
import s from './ShowcaseEditPage.module.css';

type SaveState = 'saved' | 'saving' | 'error';
type Format = 'story' | 'post';

const HOLD_MS = 450;
const SAVE_DELAY_MS = 600;
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** Camcorder date stamp: NOV 23 2026. */
function dateStamp(d = new Date()): string {
  return `${MONTHS[d.getMonth()]} ${String(d.getDate()).padStart(2, '0')} ${d.getFullYear()}`;
}

function num(v: unknown): number | undefined {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : undefined;
}

function finishMult(c: UserCard): number {
  return (HOLO_LABELS[c.holo_variant || 'none'] || HOLO_LABELS.none).mult;
}

function rarestFirst(a: UserCard, b: UserCard): number {
  return (
    rarityRank(b.current_rarity) - rarityRank(a.current_rarity) ||
    finishMult(b) - finishMult(a) ||
    Number(Boolean(b.serial_number)) - Number(Boolean(a.serial_number)) ||
    new Date(b.pulled_at).getTime() - new Date(a.pulled_at).getTime()
  );
}

function tapeLabel(c: UserCard): string {
  const parts = [c.is_lost_media ? 'Cassette ARCHIVED' : c.short.clean_title, rarityName(c.current_rarity)];
  if (c.holo_variant && c.holo_variant !== 'none') parts.push(finishName(c.holo_variant));
  if (c.serial_number) parts.push(`numbered ${c.serial_number}`);
  return parts.join(', ');
}

function DownloadGlyph() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12M7 10l5 5 5-5M5 20h14" />
    </svg>
  );
}

export function ShowcaseEditPage() {
  const { user, config, boosterStatus, refreshAll, showToast } = useApp();
  const username = user && !user.is_guest ? user.username : null;

  const [inventory, setInventory] = useState<UserCard[] | null>(null);
  const [shelfCards, setShelfCards] = useState<UserCard[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [maxSlots, setMaxSlots] = useState<number | undefined>(user?.showcase_max_slots);
  const [full, setFull] = useState(false);
  const [moving, setMoving] = useState<number | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [fmt, setFmt] = useState<Format>('story');
  const [buying, setBuying] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [focusSlot, setFocusSlot] = useState<number | null>(null);

  const pending = useRef<string[] | null>(null);
  const lastTried = useRef<string[] | null>(null);
  const saveTimer = useRef<number | undefined>(undefined);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const holdTimer = useRef<number | undefined>(undefined);
  const heldSlot = useRef<number | null>(null);
  const slotRefs = useRef<Array<HTMLButtonElement | null>>([]);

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
        setMaxSlots((m) => m ?? sc.max_slots);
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

  // Keep keyboard focus on a slot after it moved.
  useEffect(() => {
    if (focusSlot === null) return;
    slotRefs.current[focusSlot]?.focus();
    setFocusSlot(null);
  }, [focusSlot, selected]);

  const runSave = useCallback((ids: string[]) => {
    lastTried.current = ids;
    chain.current = chain.current.then(async () => {
      try {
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

  // Save what is left when leaving the screen.
  useEffect(
    () => () => {
      window.clearTimeout(saveTimer.current);
      window.clearTimeout(holdTimer.current);
      if (pending.current) api.updateShowcase(pending.current).catch(() => {});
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

  const retry = () => {
    if (!lastTried.current) return;
    setSaveState('saving');
    void runSave(lastTried.current);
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
      <div className={s.screen}>
        <ScreenHeader title="SHOWCASE" backTo="/me" backLabel="Back to profile" />
        <div className={s.locked}>
          <span className={s.lockBadge} aria-hidden="true">
            <LockIcon size={22} />
          </span>
          <h2 className={s.lockedTitle}>SAUVEGARDE TA VIDÉOTHÈQUE POUR CRÉER TA VITRINE</h2>
          <KeyLink to="/account" state={{ from: 'showcase' }} variant="alu" size="lg" block icon={<LockIcon />}>
            SAVE MY TAPES
          </KeyLink>
        </div>
      </div>
    );
  }

  const slotCost = num(config.economy.showcase_slot_cost_shards);
  const maxAllowed = num(config.economy.showcase_max_slots);
  const shards = boosterStatus?.shards_balance ?? user.shards_balance;
  const canExpand = maxSlots !== undefined && maxAllowed !== undefined && slotCost !== undefined && maxSlots < maxAllowed;
  const lockedTiles = canExpand ? Math.max(0, maxAllowed - maxSlots - 1) : 0;

  const toggleTape = (id: string) => {
    setMoving(null);
    if (selected.includes(id)) {
      setFull(false);
      commit(selected.filter((x) => x !== id));
      return;
    }
    if (maxSlots === undefined || selected.length >= maxSlots) {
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

  const onSlotKey = (e: React.KeyboardEvent, i: number) => {
    const delta = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : 0;
    if (!delta) return;
    const j = i + delta;
    if (j < 0 || j >= selected.length) return;
    e.preventDefault();
    const next = [...selected];
    [next[i], next[j]] = [next[j], next[i]];
    setMoving(null);
    commit(next);
    setFocusSlot(j);
  };

  const buySlot = async () => {
    if (buying) return;
    setBuying(true);
    try {
      const res = await api.buyShowcaseSlot();
      setMaxSlots(res.showcase_max_slots);
      setFull(false);
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'NOT BOUGHT');
    } finally {
      setBuying(false);
    }
  };

  const exportImage = async () => {
    if (exporting) return;
    setExporting(true);
    const format = fmt === 'story' ? 'story' : 'og';
    const url = `/api/showcase/${encodeURIComponent(username)}/export.png?format=${format}`;
    const name = `mememasters-${username}-${fmt}.png`;
    try {
      await flush();
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const file = new File([blob], name, { type: blob.type || 'image/png' });
      let shared = false;
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          shared = true;
        } catch (err) {
          shared = err instanceof DOMException && err.name === 'AbortError';
        }
      }
      if (!shared) {
        const href = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = href;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(href), 1500);
      }
    } catch {
      window.open(url, '_blank', 'noopener');
    } finally {
      setExporting(false);
    }
  };

  let status: React.ReactNode = null;
  if (moving !== null) status = <span className={s.subYellow}>SLOT {moving + 1} · TAP ITS NEW SPOT</span>;
  else if (full) status = <span className={s.subAmber}>SHELF FULL · REMOVE ONE FIRST</span>;
  else if (maxSlots !== undefined && loaded) status = `${selected.length}/${maxSlots} ON YOUR SHELF`;

  const saveChip =
    saveState === 'error' ? (
      <button type="button" className={s.retry} onClick={retry}>
        <LcdChip tone="red" dot>
          NOT SAVED · RETRY
        </LcdChip>
      </button>
    ) : (
      <span role="status">
        <LcdChip dot blink={saveState === 'saving'}>
          {saveState === 'saving' ? 'SAVING' : 'AUTO-SAVED'}
        </LcdChip>
      </span>
    );

  const stamp = dateStamp();
  const story = shelf.slice(0, 4);
  const post = shelf.slice(0, maxSlots ?? shelf.length);

  return (
    <div className={s.screen}>
      <ScreenHeader title="SHOWCASE" sub={status} backTo="/me" backLabel="Back to profile" right={loaded ? saveChip : null} />

      <p id="vt-hint" className={s.hint}>
        Tap a tape to add or remove it. Hold a slot to reorder.
      </p>

      <section aria-label="Showcase slots" className={s.slotsWell}>
        <ol className={s.slots}>
          {maxSlots !== undefined &&
            Array.from({ length: maxSlots }, (_, i) => {
              const card = shelf[i];
              const n = i + 1;
              return (
                <li key={card ? card.id : `empty-${i}`} className={s.slot} aria-label={card ? undefined : `Slot ${n}, empty`}>
                  {card ? (
                    <button
                      ref={(el) => {
                        slotRefs.current[i] = el;
                      }}
                      type="button"
                      className={[s.slotBtn, moving === i ? s.slotMoving : ''].join(' ')}
                      aria-label={`Place ${n} : ${tapeLabel(card)}. ${moving === null ? 'Touche pour retirer' : moving === i ? 'Touche pour annuler' : 'Touche pour permuter'}`}
                      aria-describedby="vt-hint"
                      aria-pressed={moving === i}
                      onPointerDown={() => startHold(i)}
                      onPointerUp={cancelHold}
                      onPointerLeave={cancelHold}
                      onPointerCancel={cancelHold}
                      onContextMenu={(e) => e.preventDefault()}
                      onClick={() => onSlotClick(i)}
                      onKeyDown={(e) => onSlotKey(e, i)}
                    >
                      <CassetteFace data={cardToCassette(card)} asStatic className={s.slotFace} />
                    </button>
                  ) : (
                    <span aria-hidden="true" className={s.slotEmpty}>
                      +
                    </span>
                  )}
                  <span aria-hidden="true" className={s.slotNum}>
                    {n}
                  </span>
                </li>
              );
            })}

          {canExpand && (
            <li className={s.slot}>
              {shards >= slotCost ? (
                <button
                  type="button"
                  className={s.buyTile}
                  disabled={buying}
                  aria-label={`Buy slot ${maxSlots + 1} for ${slotCost} spools`}
                  onClick={() => {
                    sound.click(1.0);
                    void buySlot();
                  }}
                >
                  <span className={s.buyLabel}>+1 SLOT</span>
                  <span className={s.buyCost}>
                    <ShardIcon size={10} />
                    {slotCost}
                  </span>
                </button>
              ) : (
                <Link
                  to="/shop"
                  className={s.buyTile}
                  aria-label={`Slot ${maxSlots + 1} costs ${slotCost} spools. Open the shop`}
                  onClick={() => sound.click(1.0)}
                >
                  <span className={s.buyLabel}>+1 SLOT</span>
                  <span className={[s.buyCost, s.buyCostShort].join(' ')}>
                    <ShardIcon size={10} />
                    {slotCost}
                  </span>
                </Link>
              )}
            </li>
          )}

          {Array.from({ length: lockedTiles }, (_, i) => {
            const last = i === lockedTiles - 1;
            return (
              <li
                key={`locked-${i}`}
                className={[s.slot, s.lockedTile].join(' ')}
                aria-label={`Slot ${(maxSlots ?? 0) + 2 + i}, opens after slot ${(maxSlots ?? 0) + 1 + i}`}
              >
                <LockIcon size={18} />
                {last && <span className={s.maxLabel}>MAX {maxAllowed}</span>}
              </li>
            );
          })}
        </ol>
      </section>

      <section aria-labelledby="vt-exp" className={s.section}>
        <SectionLabel id="vt-exp">SHARE AS AN IMAGE</SectionLabel>
        <div role="radiogroup" aria-labelledby="vt-exp" className={s.formats}>
          <button
            type="button"
            role="radio"
            aria-checked={fmt === 'story'}
            className={s.format}
            onClick={() => {
              sound.click(1.0);
              setFmt('story');
            }}
          >
            <span aria-hidden="true" className={s.storyPreview}>
              <span className={s.previewHandle}>@{username}</span>
              <span className={s.storyGrid}>
                {story.map((c) => (
                  <span key={c.id} className={s.previewTape} style={{ background: rarityBg(c.current_rarity) }} />
                ))}
              </span>
              <span className={s.stamp}>{stamp}</span>
            </span>
            <span className={s.formatText}>
              <span className={s.formatName}>STORY</span>
              <span className={s.formatRatio}>9:16</span>
            </span>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={fmt === 'post'}
            className={[s.format, s.formatPost].join(' ')}
            onClick={() => {
              sound.click(1.0);
              setFmt('post');
            }}
          >
            <span aria-hidden="true" className={s.postPreview}>
              <span className={s.previewHandle}>@{username} · SHELF</span>
              <span className={s.postRow}>
                {post.map((c) => (
                  <span key={c.id} className={s.previewTape} style={{ background: rarityBg(c.current_rarity) }} />
                ))}
              </span>
              <span className={s.stamp}>{stamp}</span>
            </span>
            <span className={s.formatTextRow}>
              <span className={s.formatName}>POST</span>
              <span className={s.formatRatio}>16:9</span>
            </span>
          </button>
        </div>
      </section>

      {picker.length > 0 && (
        <section aria-labelledby="vt-pick" className={s.section}>
          <SectionLabel id="vt-pick">TES CASSETTES · PAR RARETÉ</SectionLabel>
          <ul className={s.picker}>
            {picker.map((c) => {
              const on = selected.includes(c.id);
              return (
                <li key={c.id} className={s.pickItem}>
                  <button
                    type="button"
                    className={[s.mini, on ? s.miniOn : ''].join(' ')}
                    style={{ background: rarityBg(c.current_rarity) }}
                    aria-pressed={on}
                    aria-label={tapeLabel(c)}
                    onClick={() => {
                      sound.click(on ? 0.9 : 1.1);
                      toggleTape(c.id);
                    }}
                  >
                    <span aria-hidden="true" className={s.miniLabel} style={{ background: labelBg(c.holo_variant) }} />
                    <span aria-hidden="true" className={s.miniWindow} />
                    <span aria-hidden="true" className={s.miniCode} style={{ color: rarityFg(c.current_rarity) }}>
                      {rarityCode(c.current_rarity)}
                    </span>
                  </button>
                  {on && (
                    <span aria-hidden="true" className={s.check}>
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12l4.5 4.5L19 7" />
                      </svg>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className={s.dock}>
        <Key variant="alu" size="lg" block icon={<DownloadGlyph />} disabled={exporting || shelf.length === 0} onClick={exportImage}>
          {fmt === 'story' ? 'EXPORT STORY 9:16' : 'EXPORT POST 16:9'}
        </Key>
      </div>
    </div>
  );
}

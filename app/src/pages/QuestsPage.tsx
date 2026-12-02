import React, { useCallback, useEffect, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { api } from '../api/api';
import type { AchievementItem, DailyQuestBonus, QuestItem } from '../api/types';
import { Key, LcdChip, ScreenHeader, SegTabs, ShardIcon, formatCountdown } from '../components/ui';
import { useApp } from '../context/AppContext';
import { sound } from '../poc/sound.js';
import { HeaderShardsLink, MiniCaddy, num, packLabel, questReward, spokenDuration, useNow, usePackAccess } from './homeKit';
import s from './QuestsPage.module.css';

type Tab = 'daily' | 'weekly' | 'achievements';

const SEGMENTS = 10;
const TAB_NAMES: Record<Tab, string> = { daily: 'Daily quests', weekly: 'Weekly quests', achievements: 'Achievements' };

/** Seconds until the next quest period. Mirrors the server: daily = UTC day, weekly = ISO week (Monday 00:00 UTC). */
function resetIn(tab: 'daily' | 'weekly', now: number): number {
  const d = new Date(now);
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
  if (tab === 'daily') return (next - now) / 1000;
  const daysToMonday = (8 - d.getUTCDay()) % 7 || 7;
  return (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + daysToMonday) - now) / 1000;
}

function formatWeekly(sec: number): string {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  return d > 0 ? `${d}D ${h}H` : formatCountdown(sec);
}

function Segments({ value, total }: { value: number; total: number }) {
  const on = total > 0 ? Math.round((Math.min(value, total) / total) * SEGMENTS) : 0;
  return (
    <span role="img" aria-label={`${value} of ${total} done`} className={s.segs}>
      {Array.from({ length: SEGMENTS }, (_, i) => (
        <span key={i} className={i < on ? s.segOn : s.segOff} />
      ))}
    </span>
  );
}

function RewardChip({ shards, extra }: { shards: number; extra: string }) {
  if (!shards && !extra) return null;
  return (
    <span className={s.reward}>
      {shards > 0 && (
        <>
          <ShardIcon size={10} color="#FFD43B" />+{shards}
        </>
      )}
      {extra && <span>{extra}</span>}
    </span>
  );
}

export function QuestsPage() {
  const { boosterStatus, config, refreshAll, showToast } = useApp();
  const now = useNow(1000);
  const pack = usePackAccess();
  const [tab, setTab] = useState<Tab>('daily');
  const [quests, setQuests] = useState<QuestItem[] | null>(null);
  const [dailyBonus, setDailyBonus] = useState<DailyQuestBonus | null>(null);
  const [achievements, setAchievements] = useState<AchievementItem[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [rewind, setRewind] = useState(false);

  const loadQuests = useCallback(
    () =>
      api.getQuests().then((res) => {
        setQuests(res.quests);
        setDailyBonus(res.daily_bonus);
      }),
    [],
  );

  useEffect(() => {
    loadQuests().catch(() => {
      setQuests([]);
      setDailyBonus(null);
    });
    api
      .getAchievements()
      .then(setAchievements)
      .catch(() => setAchievements([]));
  }, [loadQuests]);

  const rerollCost = num(config.economy.quest_reroll_cost_shards);
  const fragments = boosterStatus?.booster_fragments ?? 0;
  const fragNeeded = boosterStatus?.fragments_per_booster ?? num(config.economy.fragments_per_booster);
  const pk = packLabel(config);

  const handleClaim = async (code: string) => {
    setBusy(code);
    try {
      const res = await api.claimQuest(code);
      const bonusPart = res.bonus_shards
        ? ` · +${res.bonus_shards} ALL ${dailyBonus?.target ?? 3} DAILIES`
        : '';
      const packPart = res.reward_boosters ? ` · +${res.reward_boosters} PACK` : '';
      showToast(`+${res.reward_shards} SPOOLS${bonusPart}${packPart}`);
      await Promise.all([refreshAll(), loadQuests()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Claim failed');
    } finally {
      setBusy(null);
    }
  };

  const handleReroll = async (code: string) => {
    setBusy(`reroll-${code}`);
    sound.click(0.95);
    try {
      const res = await api.rerollQuest(code);
      setQuests(res.quests);
      if (res.daily_bonus) setDailyBonus(res.daily_bonus);
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Reroll failed');
    } finally {
      setBusy(null);
    }
  };

  const list = tab === 'achievements' ? null : (quests ?? []).filter((q) => q.frequency === tab);
  let sub: string | undefined;
  if (tab === 'achievements') {
    if (achievements) sub = `TAPE LOG · ${achievements.filter((a) => a.unlocked).length}/${achievements.length} DONE`;
  } else if (quests && list) {
    sub = `TAPE LOG · ${list.filter((q) => q.completed && !q.claimed_at).length}/${list.length} READY`;
  }

  const resetSec = tab === 'achievements' ? 0 : resetIn(tab, now);
  const resetText =
    tab === 'achievements'
      ? 'NO RESET'
      : rewind
        ? 'BE KIND, REWIND'
        : `RESETS ${tab === 'daily' ? formatCountdown(resetSec) : formatWeekly(resetSec)}`;

  return (
    <>
      <ScreenHeader title="QUESTS" sub={sub} right={<HeaderShardsLink shards={pack.shards} />} />

      <div className={s.page}>
        <SegTabs<Tab>
          label="Quest type"
          value={tab}
          onChange={(v) => {
            setTab(v);
            setRewind(false);
          }}
          options={[
            { value: 'daily', label: 'DAILY' },
            { value: 'weekly', label: 'WEEKLY' },
            { value: 'achievements', label: 'ACHIEVEMENTS' },
          ]}
          className={s.tabs}
        />

        <div className={s.resetRow}>
          <button
            type="button"
            className={s.reset}
            aria-label={tab === 'achievements' ? 'Achievements never reset' : `${tab === 'daily' ? 'Daily' : 'Weekly'} quests reset in ${spokenDuration(resetSec)}`}
            onClick={() => {
              sound.click(0.9);
              setRewind((r) => !r);
            }}
          >
            <span className={s.resetLcd}>{resetText}</span>
          </button>
        </div>

        <div role="tabpanel" aria-label={TAB_NAMES[tab]}>
          {list && (
            <ul className={s.cards}>
              {list.map((q) => {
                const claimed = Boolean(q.claimed_at);
                const claimable = q.completed && !claimed;
                const rerollable = tab === 'daily' && !q.completed && !claimed && rerollCost !== null;
                return (
                  <li key={q.quest_code} className={[s.card, claimable ? s.cardReady : ''].join(' ')}>
                    <div className={s.cardTop}>
                      <span className={s.title}>{q.title}</span>
                      <RewardChip {...questReward(q)} />
                    </div>
                    <div className={s.cardBottom}>
                      <Segments value={q.progress} total={q.target} />
                      <span className={s.count}>
                        {q.progress}/{q.target}
                      </span>
                      {claimable && (
                        <Key variant="alu" size="sm" className={s.claim} disabled={busy === q.quest_code} onClick={() => handleClaim(q.quest_code)}>
                          CLAIM
                        </Key>
                      )}
                      {claimed && <LcdChip tone="dim">CLAIMED</LcdChip>}
                      {rerollable && (
                        <button
                          type="button"
                          className={s.reroll}
                          disabled={busy === `reroll-${q.quest_code}` || pack.shards < (rerollCost ?? 0)}
                          aria-label={`Reroll this quest for ${rerollCost} spools`}
                          onClick={() => handleReroll(q.quest_code)}
                        >
                          <RotateCw size={14} strokeWidth={2.4} aria-hidden="true" />
                          <span className={s.rerollCost}>{rerollCost}</span>
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
              {tab === 'daily' && dailyBonus && dailyBonus.target > 0 && (
                <li key="daily-set-bonus" className={s.card}>
                  <div className={s.cardTop}>
                    <span className={s.title}>Claim all {dailyBonus.target} dailies</span>
                    <RewardChip shards={dailyBonus.reward_shards} extra="" />
                  </div>
                  <div className={s.cardBottom}>
                    <Segments value={dailyBonus.claimed} total={dailyBonus.target} />
                    <span className={s.count}>
                      {dailyBonus.claimed}/{dailyBonus.target}
                    </span>
                    {dailyBonus.granted && <LcdChip tone="dim">CLAIMED</LcdChip>}
                  </div>
                </li>
              )}
            </ul>
          )}

          {tab === 'achievements' && achievements && (
            <ul className={s.cards}>
              {achievements.map((a) => (
                <li key={a.code} className={s.card}>
                  <div className={s.cardTop}>
                    <span className={s.title}>{a.title}</span>
                    <RewardChip {...questReward({ ...a, reward_fragments: 0 })} />
                  </div>
                  {a.unlocked && (
                    <div className={s.cardBottom}>
                      <Segments value={1} total={1} />
                      <LcdChip tone="dim">UNLOCKED</LcdChip>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {tab !== 'achievements' && (
          <section aria-labelledby="quests-frag" className={s.frags}>
            <div className={s.fragsMain}>
              <div className={s.fragsHead}>
                <h2 id="quests-frag" className={s.fragsTitle}>
                  BOOSTER FRAGMENTS
                </h2>
                <span className={s.fragsCount}>
                  {fragments}
                  {fragNeeded !== null ? `/${fragNeeded}` : ''}
                </span>
              </div>
              {fragNeeded !== null && (
                <>
                  <div
                    role="img"
                    aria-label={`${fragments} of ${fragNeeded} fragments collected`}
                    className={s.fragSlots}
                    style={{ gridTemplateColumns: `repeat(${fragNeeded}, minmax(0, 1fr))` }}
                  >
                    {Array.from({ length: fragNeeded }, (_, i) => (
                      <span key={i} className={i < fragments ? s.fragOn : s.fragOff} />
                    ))}
                  </div>
                  <span className={s.fragsSub}>
                    {fragNeeded} fragments = 1 free {pk.toLowerCase()}.
                  </span>
                </>
              )}
            </div>
            <MiniCaddy dim />
          </section>
        )}
      </div>
    </>
  );
}

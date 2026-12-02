import React, { useCallback, useEffect, useState } from 'react';
import { ChevronRight, ShoppingBag } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import type { ActiveEventData, BoxSetSummary, HallOfFameEntry, QuestItem } from '../api/types';
import { StudioStage3D } from '../components/StudioStage3D';
import { EjectIcon, Key, KeyLink, SectionLabel, ShardIcon, rarityBg } from '../components/ui';
import { useApp } from '../context/AppContext';
import { sound } from '../poc/sound.js';
import {
  LiveTag,
  formatLongCountdown,
  num,
  packLabel,
  questReward,
  spokenDuration,
  timeAgo,
  useNow,
  usePackAccess,
} from './homeKit';
import s from './HomePage.module.css';

const PULL_TEXT: Record<HallOfFameEntry['pull_type'], { pre: string; tag: string }> = {
  iconic: { pre: 'pulled an', tag: 'ICONIC' },
  mythic: { pre: 'pulled a', tag: 'MYTHIC' },
  god_pack: { pre: 'pulled a', tag: 'GOD PACK' },
  serial_1: { pre: 'pulled', tag: 'SERIAL #1' },
};

/** Box sets dormant until cinema equivalent is decided (SPEC §6 / Lot 0). */
const BOX_SETS_ENABLED: boolean = false;

export function HomePage() {
  const navigate = useNavigate();
  const { user, boosterStatus, config, prefs, refreshAll, showToast } = useApp();
  const now = useNow(1000);
  const pack = usePackAccess();
  const pk = packLabel(config);

  const [quests, setQuests] = useState<QuestItem[] | null>(null);
  const [event, setEvent] = useState<ActiveEventData | null>(null);
  const [latestPull, setLatestPull] = useState<HallOfFameEntry | null>(null);
  const [boxSets, setBoxSets] = useState<BoxSetSummary[]>([]);
  const [streakBusy, setStreakBusy] = useState(false);
  const [claiming, setClaiming] = useState<string | null>(null);

  const loadQuests = useCallback(
    () => api.getQuests().then((res) => setQuests(res.quests.filter((i) => i.frequency === 'daily').slice(0, 3))),
    [],
  );

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    loadQuests().catch(() => setQuests([]));
    api.getActiveEvent().then(setEvent).catch(() => {});
    api.getHallOfFame().then((list) => setLatestPull(list[0] || null)).catch(() => {});
    api.getBoxSets().then(setBoxSets).catch(() => setBoxSets([]));
  }, [userId, loadQuests]);

  // Recharge countdown, refreshed from the server when it reaches zero.
  const nextIn = pack.nextIn(now);
  const rechargeDue = pack.rechargeKnown && nextIn !== null && nextIn <= 0;
  useEffect(() => {
    if (rechargeDue) refreshAll();
  }, [rechargeDue, refreshAll]);

  // Live event banner
  const evStart = event ? new Date(event.starts_at).getTime() : 0;
  const evEnd = event ? new Date(event.ends_at).getTime() : 0;
  const eventLive = Boolean(event) && evStart <= now && now < evEnd;
  const eventLeft = (evEnd - now) / 1000;

  // Login streak (7-day cycle, rewards from the economy config)
  const streak = boosterStatus?.login_streak;
  const dailyShards = num(config.economy.login_streak_daily_shards);
  const day7Bonus = num(config.economy.login_streak_day7_bonus_shards) ?? 0;
  const rewardFor = (d: number) => (dailyShards === null ? null : dailyShards + (d === 7 ? day7Bonus : 0));
  const today = streak
    ? streak.claimed_today
      ? ((Math.max(1, streak.current_streak) - 1) % 7) + 1
      : (streak.current_streak % 7) + 1
    : 0;
  const todayReward = streak ? (streak.claimed_today ? rewardFor(today) : streak.next_reward_shards) : null;

  const handleClaimStreak = async () => {
    setStreakBusy(true);
    try {
      const res = await api.claimDailyLogin();
      await refreshAll();
      if (!res.already_claimed) showToast(`+${res.reward_shards} SPOOLS`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Claim failed');
    } finally {
      setStreakBusy(false);
    }
  };

  const handleClaimQuest = async (code: string) => {
    setClaiming(code);
    sound.click(1.1);
    try {
      const res = await api.claimQuest(code);
      const bonusPart = res.bonus_shards ? ` · +${res.bonus_shards} ALL 3 DAILIES` : '';
      const packPart = res.reward_boosters ? ` · +${res.reward_boosters} PACK` : '';
      showToast(`+${res.reward_shards} SPOOLS${bonusPart}${packPart}`);
      await Promise.all([refreshAll(), loadQuests()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Claim failed');
    } finally {
      setClaiming(null);
    }
  };

  const free = pack.totalFree > 0;
  const ejectDisabled = !free && !pack.canPayGlobal;
  const pinnedBox = boxSets.find((b) => b.pinned) || null;
  const pinnedMissing = pinnedBox ? Math.max(0, pinnedBox.counted - pinnedBox.owned) : 0;
  const pinnedCompleted = Boolean(pinnedBox?.completed_at);

  return (
    <div className={s.page}>
      {event && eventLive && (
        <Link
          to={`/event/${event.slug}`}
          className={s.event}
          aria-label={`Event: ${event.name}, ${event.minted_count} of ${event.max_supply} numbered, ends in ${spokenDuration(eventLeft)}`}
          onClick={() => sound.click(1.0)}
        >
          <LiveTag>EVENT</LiveTag>
          <span className={s.eventText}>
            <span className={s.eventName}>{event.name}</span>
            <span className={s.eventCount}>
              {event.minted_count}/{event.max_supply} NUMBERED
            </span>
          </span>
          <span className={s.eventTimer}>{formatLongCountdown(eventLeft)}</span>
          <ChevronRight size={14} strokeWidth={2.6} aria-hidden="true" className={s.chev} />
        </Link>
      )}

      <section aria-label={`Your ${pk.toLowerCase()} caddy`} className={s.stage}>
        <StudioStage3D
          height={240}
          reducedMotion={prefs.reduced_motion}
          onReady={(scene) => scene.showBooster({ style: 'navy', isGodPack: false })}
          onTapObject={() => navigate('/open')}
        />
      </section>

      {BOX_SETS_ENABLED && boxSets.length > 0 && (
        <Link
          to={pinnedBox && !pinnedCompleted ? `/box/${pinnedBox.slug}` : '/tapes#box-sets'}
          className={s.boxBar}
          onClick={() => sound.click(1.0)}
        >
          {pinnedBox ? (
            pinnedCompleted ? (
              <span className={s.boxBarText}>
                <span className={s.boxBarName}>{pinnedBox.name}</span>{' '}
                <span className={s.boxBarGold}>★ COMPLETE · PIN ANOTHER</span>
              </span>
            ) : (
              <span className={s.boxBarText}>
                <span className={s.boxBarName}>{pinnedBox.name}</span>{' '}
                <span className={s.boxBarCount}>
                  {String(pinnedBox.owned).padStart(2, '0')}/{pinnedBox.counted}
                </span>{' '}
                <span className={s.boxBarSub}>· {pinnedMissing} TO FIND</span>
              </span>
            )
          ) : (
            <span className={s.boxBarText}>
              <span className={s.boxBarPrompt}>PIN A BOX SET</span>
            </span>
          )}
          <ChevronRight size={13} strokeWidth={2.6} aria-hidden="true" className={s.chev} />
        </Link>
      )}

      <div className={s.ready}>
        <span className={s.readyLeft}>
          <span className={s.readyBig}>
            READY {pack.charges}
            {pack.maxCharges !== null ? `/${pack.maxCharges}` : ''}
          </span>
          {pack.maxCharges !== null && (
            <span aria-hidden="true" className={s.pips}>
              {Array.from({ length: pack.maxCharges }, (_, i) => (
                <span key={i} className={i < pack.charges ? s.pipOn : s.pip} />
              ))}
            </span>
          )}
          {pack.bonus > 0 && <span className={s.bonus}>+{pack.bonus}</span>}
        </span>
        {pack.full ? (
          <span className={s.readySub}>FULL</span>
        ) : nextIn !== null ? (
          <span className={s.readySub}>NEXT {formatLongCountdown(nextIn)}</span>
        ) : null}
      </div>

      <div className={s.keys}>
        <Key
          variant="alu"
          size="lg"
          className={s.eject}
          icon={<EjectIcon />}
          disabled={ejectDisabled}
          aria-label={!free && pack.globalCost !== null ? `Open a ${pk.toLowerCase()} for ${pack.globalCost} spools` : undefined}
          onClick={() => navigate(free ? '/open' : '/open?type=global&mode=shards')}
        >
          OPEN A {pk}
          {!free && pack.globalCost !== null && (
            <span className={s.ejectCost}>
              <ShardIcon size={11} />
              {pack.globalCost}
            </span>
          )}
        </Key>
        <KeyLink variant="navy" size="lg" to="/shop" className={s.shopKey} icon={<ShoppingBag size={18} strokeWidth={2} aria-hidden="true" />}>
          SHOP
        </KeyLink>
      </div>

      {streak && (
        <section aria-labelledby="home-streak" className={s.streak}>
          <div className={s.panelHead}>
            <SectionLabel id="home-streak">LOGIN STREAK</SectionLabel>
            <span className={s.streakNow}>
              DAY {today}
              {todayReward !== null ? ` · +${todayReward} TODAY` : ''}
            </span>
          </div>
          <ol className={s.days}>
            {[1, 2, 3, 4, 5, 6, 7].map((d) => {
              const done = d < today || (d === today && streak.claimed_today);
              const isToday = d === today;
              const reward = isToday ? todayReward : rewardFor(d);
              const cls = [s.day, done ? s.dayDone : '', d === 7 && !done ? s.dayLast : '', isToday ? s.dayToday : ''].join(' ');
              const body = (
                <>
                  <span className={s.dayN}>D{d}</span>
                  <span className={s.dayR}>{done ? 'OK' : reward !== null ? `+${reward}` : ''}</span>
                </>
              );
              if (isToday && !streak.claimed_today) {
                return (
                  <li key={d} className={s.dayItem}>
                    <button
                      type="button"
                      className={cls}
                      disabled={streakBusy}
                      aria-label={`Claim day ${d}${reward !== null ? `, +${reward} spools` : ''}`}
                      onClick={() => {
                        sound.click(1.1);
                        handleClaimStreak();
                      }}
                    >
                      {body}
                    </button>
                  </li>
                );
              }
              return (
                <li
                  key={d}
                  className={[s.dayItem, cls].join(' ')}
                  aria-label={`Day ${d}${done ? ', collected' : reward !== null ? `, +${reward} spools` : ''}`}
                >
                  {body}
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <section aria-labelledby="home-log" className={s.log}>
        <div className={s.panelHead}>
          <SectionLabel id="home-log">TAPE LOG · TODAY</SectionLabel>
          <Link to="/quests" className={s.seeAll} onClick={() => sound.click(1.0)}>
            SEE ALL
            <ChevronRight size={11} strokeWidth={3} aria-hidden="true" />
          </Link>
        </div>
        {quests && quests.length > 0 && (
          <ul className={s.quests}>
            {quests.map((q) => {
              const claimed = Boolean(q.claimed_at);
              const claimable = q.completed && !claimed;
              const r = questReward(q);
              const rewardText = [r.shards ? `+${r.shards}` : '', r.extra].filter(Boolean).join(' ');
              return (
                <li key={q.quest_code} className={s.quest}>
                  <span className={[s.questLabel, claimed ? s.questDone : ''].join(' ')}>{q.title}</span>
                  {claimable ? (
                    <button
                      type="button"
                      className={s.claim}
                      disabled={claiming === q.quest_code}
                      aria-label={`Claim ${q.title}${rewardText ? `, ${rewardText}` : ''}`}
                      onClick={() => handleClaimQuest(q.quest_code)}
                    >
                      CLAIM <span className={s.claimReward}>{rewardText}</span>
                    </button>
                  ) : claimed ? (
                    <span className={s.progressDone}>OK</span>
                  ) : (
                    <>
                      <span className={s.progress}>
                        {q.progress}/{q.target}
                      </span>
                      <span className={s.reward}>{rewardText}</span>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {latestPull && (
        <Link to="/club/hall-of-fame" className={s.feed} onClick={() => sound.click(1.0)}>
          <span aria-hidden="true" className={s.feedTape} style={{ background: rarityBg(latestPull.rarity) }} />
          <span className={s.feedText}>
            <strong>@{latestPull.username}</strong> {PULL_TEXT[latestPull.pull_type]?.pre ?? 'pulled'}{' '}
            <span className={s.feedTag}>{PULL_TEXT[latestPull.pull_type]?.tag ?? latestPull.card_title}</span>
          </span>
          <span className={s.feedWhen}>{timeAgo(latestPull.pulled_at, now)}</span>
          <ChevronRight size={12} strokeWidth={2.6} aria-hidden="true" className={s.chev} />
        </Link>
      )}
    </div>
  );
}

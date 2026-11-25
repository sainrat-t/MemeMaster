import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/api';
import type { ActiveEventData } from '../api/types';
import { EjectIcon, Key, ScreenHeader, SectionLabel, ShardIcon, labelBg, rarityBg } from '../components/ui';
import { useApp } from '../context/AppContext';
import { sound } from '../poc/sound.js';
import { HeaderShardsLink, LiveTag, formatLongCountdown, spokenDuration, useNow, usePackAccess } from './homeKit';
import s from './EventPage.module.css';

/** LCD digits with blinking colons. */
function Clock({ text }: { text: string }) {
  const parts = text.split(':');
  return (
    <>
      {parts.map((p, i) => (
        <React.Fragment key={i}>
          {i > 0 && <span className={s.colon}>:</span>}
          {p}
        </React.Fragment>
      ))}
    </>
  );
}

export function EventPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user } = useApp();
  const now = useNow(1000);
  const pack = usePackAccess();
  // undefined = loading, null = no event
  const [event, setEvent] = useState<ActiveEventData | null | undefined>(undefined);
  const [mySerial, setMySerial] = useState<number | null>(null);
  const [stampTaps, setStampTaps] = useState(0);

  useEffect(() => {
    api
      .getActiveEvent(slug)
      .then((e) => setEvent(e ?? null))
      .catch(() => setEvent(null));
  }, [slug]);

  // The API only says whether a serial is owned: find its number in the inventory.
  const ownsSerial = Boolean(event?.user_already_owns_serial);
  const eventName = event?.name;
  useEffect(() => {
    if (!ownsSerial || !eventName || !user) return;
    api
      .getInventory()
      .then((cards) => {
        const mine = cards.find((c) => c.serial_number && c.edition_name === eventName);
        setMySerial(mine?.serial_number ?? null);
      })
      .catch(() => {});
  }, [ownsSerial, eventName, user]);

  const shardsRight = <HeaderShardsLink shards={pack.shards} />;

  if (!event) {
    return (
      <ScreenHeader
        title="EVENT"
        sub={event === null ? <span className={s.subDim}>NO LIVE EVENT</span> : undefined}
        right={shardsRight}
      />
    );
  }

  const start = new Date(event.starts_at).getTime();
  const end = new Date(event.ends_at).getTime();
  const phase: 'soon' | 'live' | 'ended' = now < start ? 'soon' : now < end ? 'live' : 'ended';
  const timerSec = phase === 'soon' ? (start - now) / 1000 : (end - now) / 1000;
  const left = Math.max(0, event.max_supply - event.minted_count);
  const pct = event.max_supply > 0 ? Math.min(100, (event.minted_count / event.max_supply) * 100) : 0;

  const notFound = stampTaps > 0 && stampTaps % 4 === 0;
  const stampText = notFound
    ? 'No. 404 · NOT FOUND'
    : `No. ${mySerial ? String(mySerial).padStart(3, '0') : '???'}/${event.max_supply}`;

  const free = pack.totalFree > 0;
  const showCost = !free && pack.globalCost !== null;
  const canOpen = phase === 'live' && (free || pack.canPayGlobal);
  const firsts = [...event.top_serials].sort((a, b) => a.serial_number - b.serial_number);

  return (
    <>
      <ScreenHeader
        title="EVENT"
        sub={
          phase === 'live' ? (
            <LiveTag>LIVE</LiveTag>
          ) : phase === 'ended' ? (
            <span className={s.subDim}>ENDED</span>
          ) : undefined
        }
        right={shardsRight}
      />

      <div className={s.page}>
        <section className={s.hero}>
          <span aria-hidden="true" className={s.spot} />
          <span aria-hidden="true" className={[s.side, s.sideLeft].join(' ')}>?</span>
          <span aria-hidden="true" className={[s.side, s.sideRight].join(' ')}>?</span>
          <span aria-hidden="true" className={s.tape} style={{ background: rarityBg('rare') }}>
            <span className={s.tapeGrille} />
            <span className={s.tapeLabel} style={{ background: labelBg('holo_foil') }}>
              <span className={s.tapeBand} />
              <span className={s.tapeTitle}>?</span>
              {event.sponsor_name && <span className={s.tapeCreator}>{event.sponsor_name}</span>}
            </span>
            <span className={s.tapeWindow}>
              <span className={s.reelBig} />
              <span className={s.reelSmall} />
            </span>
          </span>
          <button
            type="button"
            className={s.stamp}
            aria-label={mySerial ? `Your serial number: ${mySerial} of ${event.max_supply}` : 'Your serial number: not pulled yet'}
            onClick={() => {
              sound.click(0.9);
              setStampTaps((t) => t + 1);
            }}
          >
            <span key={notFound ? 'nf' : 'n'} className={s.stampInk}>
              {stampText}
            </span>
          </button>
          <span aria-hidden="true" className={s.heroStripe} />
        </section>

        <h2 className={s.name}>{event.name}</h2>

        <div className={s.stats}>
          <div
            role="timer"
            className={s.lcd}
            aria-label={
              phase === 'ended'
                ? 'Event ended'
                : `${phase === 'soon' ? 'Starts' : 'Ends'} in ${spokenDuration(timerSec)}`
            }
          >
            <span className={s.lcdLabel}>{phase === 'soon' ? 'STARTS IN' : phase === 'live' ? 'ENDS IN' : 'ENDED'}</span>
            <span className={s.lcdBig}>{phase === 'ended' ? '--:--' : <Clock text={formatLongCountdown(timerSec)} />}</span>
          </div>
          <div className={s.lcd}>
            <span className={[s.lcdLabel, s.lcdLabelRow].join(' ')}>
              <span>NUMBERED</span>
              <span>{left} LEFT</span>
            </span>
            <span className={s.lcdBig}>
              {event.minted_count}/{event.max_supply}
            </span>
            <span role="img" aria-label={`${event.minted_count} of ${event.max_supply} serials pulled`} className={s.bar}>
              <span style={{ width: `${pct}%` }} />
            </span>
          </div>
        </div>

        {event.rules.length > 0 && (
          <section aria-labelledby="event-rules" className={s.rules}>
            <SectionLabel id="event-rules" className={s.label}>
              HOW THE SERIES WORKS
            </SectionLabel>
            <ol className={s.ruleList}>
              {event.rules.map((r, i) => (
                <li key={i} className={s.rule}>
                  <span aria-hidden="true" className={s.ruleN}>
                    {i + 1}
                  </span>
                  <span>{r}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        <Key
          variant="alu"
          size="lg"
          block
          className={s.cta}
          icon={<EjectIcon />}
          disabled={!canOpen}
          aria-label={showCost ? `Open an event pack for ${pack.globalCost} spools` : undefined}
          onClick={() => navigate('/open?type=global&mode=auto')}
        >
          OPEN AN EVENT PACK
          {showCost && (
            <span className={s.ctaCost}>
              <ShardIcon size={11} />
              {pack.globalCost}
            </span>
          )}
        </Key>

        {firsts.length > 0 && (
          <section aria-labelledby="event-first" className={s.firsts}>
            <SectionLabel id="event-first" className={s.label}>
              FIRST SERIALS PULLED
            </SectionLabel>
            <ul className={s.firstList}>
              {firsts.map((f) => (
                <li key={f.serial_number}>
                  <Link
                    to={`/@${f.username}`}
                    className={[s.first, f.serial_number === 1 ? s.firstOne : ''].join(' ')}
                    aria-label={`Serial number ${f.serial_number}, pulled by @${f.username}`}
                    onClick={() => sound.click(1.0)}
                  >
                    <span className={s.firstNum}>#{f.serial_number}</span>
                    <span className={s.firstWho}>@{f.username}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}

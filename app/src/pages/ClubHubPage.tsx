import React, { useEffect, useState } from 'react';
import { Plus, ThumbsUp, Trophy } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import { ARCHETYPE_META, normalizeRarity, RARITY_LABELS } from '../api/cardMapper';
import type { HallOfFameEntry, HubOfferItem, HubPresenceUser } from '../api/types';
import { useApp } from '../context/AppContext';
import { sound } from '../poc/sound.js';

const EMOTES = ['👋', '🔥', '📼', '🤝', '✨', '👀'];

/**
 * CLUB landing screen: "Le Videoclub" (Manifeste §11 — V1 asynchronous 2D hub).
 * - Archetype rooms, max 20 static idle avatars, presence ("online in last 5 min")
 * - Emotes only (zero free chat), visible swap offers, Hall of Fame wall
 * - Opens Vote, Suggest, and Hall of Fame directly from here.
 */
export function ClubHubPage() {
  const navigate = useNavigate();
  const { user, showToast } = useApp();
  const [room, setRoom] = useState<string>('all');
  const [avatars, setAvatars] = useState<HubPresenceUser[]>([]);
  const [offers, setOffers] = useState<HubOfferItem[]>([]);
  const [hof, setHof] = useState<HallOfFameEntry[]>([]);
  const [selectedUser, setSelectedUser] = useState<HubPresenceUser | null>(null);

  useEffect(() => {
    Promise.all([
      api.getHubPresence(room),
      api.getHubOffers(room),
      api.getHallOfFame(),
    ])
      .then(([pres, off, hall]) => {
        setAvatars(pres.slice(0, 20)); // Manifeste §11: max 20 avatars displayed
        setOffers(off);
        setHof(hall.slice(0, 2));
      })
      .catch(() => {});
  }, [room]);

  const sendEmote = async (emote: string) => {
    sound.click(1.05);
    await api.sendHubEmote(emote, room === 'all' ? 'humor' : room);
    showToast(`Sent ${emote} to Le Videoclub!`);
    api.getHubPresence(room).then((p) => setAvatars(p.slice(0, 20))).catch(() => {});
  };

  if (user && !user.tutorial_completed) {
    return (
      <div className="mm-page">
        <div className="panel-card" style={{ alignItems: 'center', textAlign: 'center', padding: 24, gap: 12 }}>
          <h2 className="section-title" style={{ fontSize: 13 }}>LE VIDEOCLUB LOCKED</h2>
          <p className="dim-text" style={{ margin: 0 }}>
            Complete the quick tutorial first to enter Le Videoclub, browse collectors, and trade.
          </p>
          <Link to="/tutorial" className="hw-btn">FINISH TUTORIAL</Link>
          <Link to="/club/hall-of-fame" className="hw-btn secondary">VIEW HALL OF FAME</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mm-page">
      <div className="panel-head">
        <div>
          <h2 className="section-title" style={{ fontSize: 12.5 }}>LE VIDEOCLUB</h2>
          <span className="dim-text" style={{ fontSize: 12 }}>
            {avatars.length} collector{avatars.length === 1 ? '' : 's'} online in the last 5 min
          </span>
        </div>
        <span className="lcd-chip">ASYNC 2D</span>
      </div>

      {/* Primary CLUB sub-destinations */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 }}>
        <Link to="/club/vote" className="hw-btn secondary" style={{ minHeight: 44, padding: '0 6px', fontSize: 8.5 }}>
          <ThumbsUp size={13} /> VOTE
        </Link>
        <Link to="/club/suggest" className="hw-btn secondary" style={{ minHeight: 44, padding: '0 6px', fontSize: 8.5 }}>
          <Plus size={13} /> SUGGEST
        </Link>
        <Link to="/club/hall-of-fame" className="hw-btn secondary" style={{ minHeight: 44, padding: '0 6px', fontSize: 8.5 }}>
          <Trophy size={13} /> HOF
        </Link>
      </div>

      {/* Archetype Rooms */}
      <div className="pill-row">
        <button type="button" className={`chip-btn${room === 'all' ? ' active' : ''}`} onClick={() => setRoom('all')}>
          MAIN FLOOR
        </button>
        {Object.values(ARCHETYPE_META).map((a) => (
          <button
            key={a.code}
            type="button"
            className={`chip-btn${room === a.code ? ' active' : ''}`}
            onClick={() => setRoom(a.code)}
          >
            {a.short}
          </button>
        ))}
      </div>

      {/* 2D Videoclub Room Canvas (max 20 static avatars) */}
      <section
        className="panel-card"
        style={{
          background: 'radial-gradient(120% 80% at 50% 0%, #1b2852 0%, #0d1330 75%)',
          border: '1px solid #2b3b74',
          gap: 12,
        }}
      >
        <div className="panel-head">
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 9, color: 'var(--yellow)' }}>
            AISLE · {room === 'all' ? 'ALL ARCHETYPES' : ARCHETYPE_META[room]?.short || room.toUpperCase()}
          </span>
          <span style={{ fontFamily: 'var(--font-lcd)', fontSize: 16, color: 'var(--navy-text)' }}>
            TAP AN AVATAR
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
          {avatars.length === 0 ? (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 18 }} className="dim-text">
              Quiet aisle right now. Send an emote to check in!
            </div>
          ) : (
            avatars.map((a) => {
              const rColor = a.showcase_card ? RARITY_LABELS[normalizeRarity(a.showcase_card.rarity)]?.color || '#8A8E96' : '#33363d';
              const active = selectedUser?.user_id === a.user_id;
              return (
                <button
                  key={a.user_id}
                  type="button"
                  onClick={() => {
                    sound.click(1.0);
                    setSelectedUser(a);
                  }}
                  style={{
                    minHeight: 82,
                    padding: 6,
                    borderRadius: 10,
                    border: active ? '2px solid var(--lcd-green)' : '1px solid #2b3b74',
                    background: 'rgba(14, 15, 17, 0.72)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    position: 'relative',
                  }}
                >
                  {a.last_emote && (
                    <span
                      style={{
                        position: 'absolute',
                        top: -6,
                        right: -4,
                        background: '#1f2126',
                        border: '1px solid var(--line)',
                        borderRadius: 99,
                        padding: '1px 5px',
                        fontSize: 12,
                      }}
                    >
                      {a.last_emote}
                    </span>
                  )}
                  <span
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 8,
                      background: `linear-gradient(135deg, ${rColor}, #141518)`,
                      border: `2px solid ${rColor}`,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: 'var(--font-display)',
                      fontSize: 10,
                    }}
                  >
                    {a.username.slice(0, 2).toUpperCase()}
                  </span>
                  <span
                    style={{
                      fontSize: 10,
                      maxWidth: '100%',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    @{a.username}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Selected collector card */}
        {selectedUser && (
          <div className="panel-card" style={{ background: 'var(--panel)', gap: 8 }}>
            <div className="panel-head">
              <strong>@{selectedUser.username}</strong>
              <span className="lcd-chip">{selectedUser.online_minutes_ago}M AGO</span>
            </div>
            {selectedUser.showcase_card && (
              <span className="dim-text" style={{ fontSize: 12 }}>
                Carrying: <strong>{selectedUser.showcase_card.title}</strong> ({normalizeRarity(selectedUser.showcase_card.rarity).toUpperCase()})
              </span>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button type="button" className="hw-btn compact" onClick={() => navigate(`/@${selectedUser.username}`)}>
                VIEW SHOWCASE
              </button>
              <button type="button" className="hw-btn secondary compact" onClick={() => navigate('/swap/new')}>
                PROPOSE SWAP
              </button>
            </div>
          </div>
        )}

        {/* Emotes bar (NO free-text chat per Manifeste §11) */}
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 4 }}>
          {EMOTES.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => sendEmote(em)}
              aria-label={`Send emote ${em}`}
              style={{
                flex: 1,
                minHeight: 44,
                borderRadius: 8,
                border: '1px solid #2b3b74',
                background: '#141518',
                fontSize: 18,
              }}
            >
              {em}
            </button>
          ))}
        </div>
      </section>

      {/* Hall of Fame Wall */}
      <section className="panel-card">
        <div className="panel-head">
          <h3 className="section-title">HALL OF FAME WALL</h3>
          <Link to="/club/hall-of-fame" style={{ fontFamily: 'var(--font-display)', fontSize: 8.5, color: 'var(--yellow)' }}>
            FULL WALL &rsaquo;
          </Link>
        </div>
        {hof.map((e) => (
          <div key={e.id} className="panel-head" style={{ padding: '4px 0', borderBottom: '1px solid var(--line)' }}>
            <span style={{ fontSize: 13 }}>
              <strong>@{e.username}</strong> · {e.card_title || 'ERASED'}
            </span>
            <span className="lcd-chip">{e.pull_type.toUpperCase()}</span>
          </div>
        ))}
      </section>

      {/* Visible Swap Offers */}
      <section className="panel-card">
        <div className="panel-head">
          <h3 className="section-title">COUNTER SWAP OFFERS</h3>
          <Link to="/swap" style={{ fontFamily: 'var(--font-display)', fontSize: 8.5, color: 'var(--lcd-green)' }}>
            ALL SWAPS &rsaquo;
          </Link>
        </div>
        {offers.length === 0 ? (
          <span className="dim-text">No open offers in this aisle right now.</span>
        ) : (
          offers.slice(0, 6).map((o) => (
            <Link
              key={o.share_code}
              to={`/t/${o.share_code}`}
              className="panel-head"
              style={{
                padding: '8px 10px',
                borderRadius: 8,
                background: 'var(--panel-deep)',
                border: o.is_featured ? '1px solid var(--yellow)' : '1px solid var(--line)',
              }}
            >
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>
                  {o.is_featured ? '★ ' : ''}{o.card_title || 'ERASED'}
                </div>
                <span className="dim-text" style={{ fontSize: 11.5 }}>
                  @{o.username} · {normalizeRarity(o.rarity).toUpperCase()}
                </span>
              </div>
              <span className="lcd-chip">SWAP &rsaquo;</span>
            </Link>
          ))
        )}
      </section>
    </div>
  );
}

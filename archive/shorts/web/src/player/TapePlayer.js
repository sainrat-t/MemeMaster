/**
 * TapePlayer — Minimalist Strictly Flat Front-Facing 9:16 Camcorder Video Player
 *
 * Strictly sticks to what was agreed:
 *  - Video playback screen: ONLY the full-frame 9:16 video (0% crop) + sound toggle button
 *  - Bottom strip: handwritten title + rarity code & archetype
 *  - DISPLAY panel (on demand): VIEWS, LIKES, LENGTH, UPLOADED, RARITY, YouTube link, @creator
 *  - Controls: DISPLAY & EJECT (plus swipe down)
 */

import { RARITIES, THEMES } from '../catalog.js?v=15';
import { sound } from '../sound.js?v=10';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class TapePlayer {
  constructor({ onEjectRequest = null } = {}) {
    this.onEjectRequest = onEjectRequest;

    this.overlay = document.getElementById('playerOverlay');
    this.frame = document.getElementById('playerFrame');
    this.screen = document.getElementById('playerScreen');
    this.videoWrap = document.getElementById('playerVideo');
    this.thumb = document.getElementById('playerThumb');
    this.tracking = document.getElementById('playerTracking');
    this.blue = document.getElementById('playerBlue');
    this.blueNum = document.getElementById('playerBlueNum');
    this.blueRarity = document.getElementById('playerBlueRarity');
    this.osd = document.getElementById('playerOsd');
    this.crt = document.getElementById('playerCrt');
    this.panel = document.getElementById('playerDisplayPanel');
    this.strip = document.getElementById('playerStrip');
    this.stripTitle = document.getElementById('playerStripTitle');
    this.stripGrade = document.getElementById('playerStripGrade');
    this.soundBtn = document.getElementById('playerSoundBtn');
    this.iconMuted = document.getElementById('playerIconMuted');
    this.iconSound = document.getElementById('playerIconSound');
    this.displayBtn = document.getElementById('playerDisplayBtn');
    this.ejectBtn = document.getElementById('playerEjectBtn');
    this.statusEl = document.getElementById('playerStatus');
    this.fallbackCanvas = document.getElementById('playerFallbackNotice');

    // Display panel fields (strictly essential stats only)
    this.pViews = document.getElementById('pViews');
    this.pLikes = document.getElementById('pLikes');
    this.pLength = document.getElementById('pLength');
    this.pDate = document.getElementById('pDate');
    this.pRarity = document.getElementById('pRarity');
    this.pLink = document.getElementById('pLink');
    this.pBy = document.getElementById('pBy');

    this.state = 'idle'; // idle | opening | tracking | playing | closing
    this.currentTape = null;
    this.player = null;
    this.apiReady = Boolean(window.YT && window.YT.Player);
    this.pendingVideoId = null;
    this.playing = false;
    this.muted = false;
    this.trackingStart = 0;
    this.playingAt = 0;
    this.revealTimer = 0;
    this.soundFallbackTimer = 0;
    this.offlineFallbackTimer = 0;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this._loadYouTubeApi();
    this._bindEvents();
  }

  _loadYouTubeApi() {
    if (window.YT && window.YT.Player) {
      this.apiReady = true;
      return;
    }
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prev === 'function') prev();
      this.apiReady = true;
      if (this.pendingVideoId && (this.state === 'opening' || this.state === 'tracking')) {
        const id = this.pendingVideoId;
        this.pendingVideoId = null;
        this._createPlayer(id);
      }
    };

    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      document.head.appendChild(s);
    }
  }

  _bindEvents() {
    this.ejectBtn.addEventListener('click', () => {
      sound.click(0.85);
      this.onEjectRequest?.();
    });

    this.displayBtn.addEventListener('click', () => {
      if (this.state !== 'playing' && this.state !== 'tracking') return;
      sound.click(1.1);
      const on = !this.panel.classList.contains('on');
      this.panel.classList.toggle('on', on);
      this.displayBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    this.soundBtn.addEventListener('click', () => {
      sound.click(1.15);
      if (!this.player) return;
      this.muted = !this.muted;
      try {
        if (this.muted) this.player.mute();
        else {
          this.player.unMute();
          this.player.setVolume(100);
        }
      } catch (_) {}
      this._updateSoundIcon();
      this.statusEl.textContent = '';
    });

    // Swipe down on the flat screen to EJECT cleanly
    let startY = null;
    this.screen.addEventListener('pointerdown', (e) => {
      if (this.state !== 'playing' && this.state !== 'tracking') return;
      if (e.target.closest('button, a')) return;
      startY = e.clientY;
    });
    this.screen.addEventListener('pointermove', (e) => {
      if (startY != null && e.clientY - startY > 85) {
        startY = null;
        this.onEjectRequest?.();
      }
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => {
      this.screen.addEventListener(ev, () => {
        startY = null;
      });
    });
  }

  _populateMeta(tape) {
    const rarity = RARITIES[tape.rarity] || RARITIES.common;
    const theme = THEMES[tape.theme] || THEMES.humor;

    this.frame.style.setProperty('--active-shell', rarity.shellCss);
    this.frame.style.setProperty('--active-glow', rarity.glowHex);
    this.frame.classList.toggle('light-shell', Boolean(rarity.lightShell));
    this.strip.style.background = '#F2EEE2';

    this.stripTitle.textContent = tape.title;
    this.stripGrade.textContent = `${rarity.code} · ${theme.name}`;
    this.blueNum.textContent = `TAPE #${tape.num}`;
    this.blueRarity.textContent = `${rarity.name} · ${theme.name}`;

    this.pViews.textContent = tape.views ? tape.views.toLocaleString('en-US') : '—';
    this.pLikes.textContent = tape.likes ? tape.likes.toLocaleString('en-US') : '—';
    this.pLength.textContent = tape.duration || '—';
    this.pDate.textContent = tape.date || '—';
    this.pRarity.textContent = rarity.name;
    this.pLink.href = `https://www.youtube.com/shorts/${tape.videoId}`;
    this.pBy.textContent = `by ${tape.creator}`;
    this.thumb.src = `https://i.ytimg.com/vi/${tape.videoId}/hqdefault.jpg`;
  }

  _createPlayer(videoId) {
    if (!this.apiReady || !window.YT || !window.YT.Player) {
      this.pendingVideoId = videoId;
      clearTimeout(this.offlineFallbackTimer);
      this.offlineFallbackTimer = setTimeout(() => {
        if (!this.playing && (this.state === 'tracking' || this.state === 'opening')) {
          this._activateFallbackMode('YouTube API unavailable.');
        }
      }, 4500);
      return;
    }

    this.playing = false;
    this.videoWrap.innerHTML = '<div id="ytPlayerMount"></div>';

    const origin = location.origin && location.origin !== 'null' ? location.origin : undefined;

    this.player = new window.YT.Player('ytPlayerMount', {
      width: '100%',
      height: '100%',
      videoId,
      playerVars: {
        autoplay: 1,
        mute: 1, // Always stay silent during TRACKING buffer; unmutes in exact sync with video reveal!
        playsinline: 1,
        controls: 0,
        rel: 0,
        fs: 0,
        iv_load_policy: 3,
        disablekb: 1,
        modestbranding: 1,
        ...(origin ? { origin } : {}),
      },
      events: {
        onReady: (e) => {
          // Buffer silently behind CRT/TRACKING so audio NEVER starts before video is visible!
          e.target.mute();
          e.target.playVideo();

          clearTimeout(this.offlineFallbackTimer);
          this.offlineFallbackTimer = setTimeout(() => {
            if (!this.playing && this.player === e.target && this.state === 'tracking') {
              this._activateFallbackMode('Video could not be loaded.');
            }
          }, 5500);
        },
        onStateChange: (e) => {
          if (e.data === window.YT.PlayerState.PLAYING) {
            this._onPlaying();
          } else if (e.data === window.YT.PlayerState.ENDED) {
            e.target.seekTo(0, true);
            e.target.playVideo();
          }
        },
        onError: () => {
          if (videoId !== 'RhDK9qe1TWs') {
            this._destroyPlayer();
            this._createPlayer('RhDK9qe1TWs');
          } else {
            this._activateFallbackMode('This video cannot be embedded right now.');
          }
        },
      },
    });
  }

  _onPlaying() {
    clearTimeout(this.offlineFallbackTimer);
    if (!this.playing) this.playingAt = performance.now();
    this.playing = true;
    this.fallbackCanvas.classList.remove('on');
    if (this.state === 'tracking') {
      this._scheduleReveal();
    }
  }

  _scheduleReveal() {
    clearTimeout(this.revealTimer);
    const now = performance.now();
    // YouTube UI is already clipped outside the 9:16 viewport via vertical letterbox,
    // so we reveal right after a crisp 240ms TRACKING flash with zero audio lag!
    const minTrack = this.reducedMotion ? 40 : 240;
    const left = Math.max(0, this.trackingStart + minTrack - now);
    this.revealTimer = setTimeout(() => this._reveal(), left);
  }

  _reveal() {
    if (this.state !== 'tracking') return;
    this.state = 'playing';

    // Sync audio + frame to 0:00 at the exact moment video appears!
    if (this.player) {
      try {
        const cur = typeof this.player.getCurrentTime === 'function' ? this.player.getCurrentTime() : 0;
        if (cur > 0.15) {
          this.player.seekTo(0, true);
        }
        if (!this.muted) {
          this.player.unMute();
          this.player.setVolume(100);
          this.player.playVideo();

          // Fallback to muted if browser policy blocks unmuted playback
          clearTimeout(this.soundFallbackTimer);
          const targetPlayer = this.player;
          this.soundFallbackTimer = setTimeout(() => {
            if (this.player !== targetPlayer || this.state !== 'playing') return;
            try {
              const st = targetPlayer.getPlayerState?.();
              if (st !== window.YT.PlayerState.PLAYING && st !== window.YT.PlayerState.BUFFERING) {
                this.muted = true;
                targetPlayer.mute();
                targetPlayer.playVideo();
                this._updateSoundIcon();
                this.statusEl.textContent = 'Muted by browser — tap speaker for sound.';
              }
            } catch (_) {}
          }, 450);
        }
      } catch (_) {}
    }

    this.videoWrap.classList.add('on');
    this.thumb.classList.remove('on');
    this.tracking.classList.remove('on');
    this.osd.classList.add('on');
    this._updateSoundIcon();
  }

  _activateFallbackMode(msg) {
    if (this.state !== 'tracking' && this.state !== 'opening') return;
    this._destroyPlayer();
    this.state = 'playing';
    this.tracking.classList.remove('on');
    this.blue.classList.remove('on');
    this.thumb.classList.add('on');
    this.fallbackCanvas.classList.add('on');
    this.osd.classList.add('on');
    this.statusEl.textContent = msg;
  }

  _destroyPlayer() {
    clearTimeout(this.revealTimer);
    clearTimeout(this.soundFallbackTimer);
    clearTimeout(this.offlineFallbackTimer);
    if (this.player && typeof this.player.destroy === 'function') {
      try {
        this.player.destroy();
      } catch (_) {}
    }
    this.player = null;
    this.playing = false;
    this.pendingVideoId = null;
    this.videoWrap.innerHTML = '';
    this.videoWrap.classList.remove('on');
  }

  _updateSoundIcon() {
    this.iconMuted.style.display = this.muted ? '' : 'none';
    this.iconSound.style.display = this.muted ? 'none' : '';
    this.soundBtn.setAttribute('aria-label', this.muted ? 'Turn sound on' : 'Mute');
  }

  async open(tape, { fast = false } = {}) {
    if (this.state !== 'idle') return;
    this.state = 'opening';
    this.currentTape = tape;
    this.muted = false;
    this.statusEl.textContent = '';
    this.panel.classList.remove('on');
    this.displayBtn.setAttribute('aria-pressed', 'false');
    this.fallbackCanvas.classList.remove('on');
    this._populateMeta(tape);
    this._updateSoundIcon();

    this._createPlayer(tape.videoId);

    this.overlay.classList.add('active');
    this.overlay.setAttribute('aria-hidden', 'false');
    this.crt.className = 'player-crt black';

    const scale = this.reducedMotion ? 0.05 : (fast ? 0.55 : 1);
    await wait(35 * scale);
    if (this.state !== 'opening') return;
    sound.crtPowerOn();
    this.crt.className = 'player-crt line';
    await wait(135 * scale);
    if (this.state !== 'opening') return;

    if (!fast) {
      this.blue.classList.add('on');
    } else {
      this.thumb.classList.add('on');
      this.tracking.classList.add('on');
    }
    this.crt.className = 'player-crt reveal';
    await wait(170 * scale);
    if (this.state !== 'opening') return;

    if (!fast) {
      await wait(340 * scale);
      if (this.state !== 'opening') return;
      this.thumb.classList.add('on');
      this.tracking.classList.add('on');
      this.blue.classList.remove('on');
    }

    this.state = 'tracking';
    this.trackingStart = performance.now();
    if (this.playing) {
      this._scheduleReveal();
    }
  }

  async close() {
    if (this.state === 'idle' || this.state === 'closing') return;
    this.state = 'closing';
    clearTimeout(this.revealTimer);

    this.panel.classList.remove('on');
    this.displayBtn.setAttribute('aria-pressed', 'false');
    this.osd.classList.remove('on');
    this.fallbackCanvas.classList.remove('on');

    sound.crtPowerOff();
    this.crt.className = 'player-crt off1';
    await wait(this.reducedMotion ? 15 : 130);
    this.crt.className = 'player-crt off2';
    await wait(this.reducedMotion ? 15 : 115);

    this._destroyPlayer();
    this.thumb.classList.remove('on');
    this.tracking.classList.remove('on');
    this.blue.classList.remove('on');
    this.crt.className = 'player-crt';

    this.overlay.classList.remove('active');
    this.overlay.setAttribute('aria-hidden', 'true');
    this.state = 'idle';
  }
}

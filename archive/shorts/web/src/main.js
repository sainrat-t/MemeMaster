/**
 * MemeMasters — Front POC Main Controller
 *
 * Modes:
 *   5-PACK: HOME (3D 5-Pack Booster Caddy) -> OPENING -> RECAP (5-card ascending suspense reveal)
 *   LAB:    Interactive 3D Cassette & Case Generator (7 Rarities × 8 Cases × 12 Random Safe-Zone Stickers × States × Back J-Card Provenance)
 *   PLAY:   Extract cassette from case -> Flip 180° -> Full-frame 100% uncropped 9:16 camcorder playback!
 */

import {
  RARITIES,
  RARITY_LIST,
  THEMES,
  THEME_LIST,
  TAGS,
  HOLO_META,
  CASE_LIST,
  STICKER_LIST,
  buildStickerPlacements,
  rollRandomStickers,
  computeRecycleValue,
  rollBoosterPack,
} from './catalog.js?v=15';
import { sound } from './sound.js?v=10';
import { StudioScene } from './scene/StudioScene.js?v=15';
import { TapePlayer } from './player/TapePlayer.js?v=15';

const HOLO_MINI_LABEL = {
  none: '#F2EEE2',
  foil: 'linear-gradient(115deg, #E4E8EC 0%, #FFFFFF 30%, #C6CCD4 55%, #F4F6F8 80%)',
  prisma: 'linear-gradient(115deg, #FFD6E0 0%, #FFF3C4 28%, #D4FFE4 55%, #D6ECFF 80%, #EBD9FF 100%)',
  gold: 'linear-gradient(115deg, #C9A24A 0%, #F6E3A1 35%, #B8892F 60%, #F2D88A 90%)',
  glitch: 'linear-gradient(115deg, #00F5D4 0%, #1F2126 48%, #FF006E 100%)',
  halloween: 'linear-gradient(115deg, #3A1A5E 0%, #FF6B00 100%)',
  winter: 'linear-gradient(115deg, #D4F5FF 0%, #FFFFFF 50%, #98E4FF 100%)',
  neon90s: 'linear-gradient(115deg, #39FF14 0%, #00E5FF 100%)',
};

function createInitialLabTape() {
  const tape = {
    videoId: 'RhDK9qe1TWs',
    num: '0731',
    title: 'mj we gotta go',
    shortTitle: 'mj we gotta go',
    creator: '@SidequestTre',
    duration: '0:41',
    date: 'AUG 22 2026',
    views: 6950037,
    likes: 812400,
    engagement: '11.7%',
    theme: 'humor',
    tag: '#pov',
    rarity: 'rare',
    holo: 'foil',
    isNew: true,
    isDup: false,
    watched: false,
    recycled: false,
    revealed: true,
    earlyFrom: '',
    serial: '',
    lost: false,
    proposedBy: '@Thibaut',
    tradedFrom: '',
    stickers: buildStickerPlacements(['rewind', 'halloween'], { reserveSerial: false, reserveEarly: false }),
  };
  tape.recycleValue = computeRecycleValue(tape);
  return tape;
}

const appState = {
  screen: 'home', // 'home' | 'opening' | 'recap' | 'lab' | 'playing'
  returnScreen: 'recap', // remembers whether PLAY was entered from 'recap' or 'lab'
  inspectStage: 'in_case', // 'in_case' | 'transitioning' | 'out_of_case'
  caseStyle: 'navy', // 'navy' | 'crate'
  isGodPack: false,
  shards: 1240,
  charges: 3,
  maxCharges: 3,
  rechargeSeconds: 239,
  pullCount: 0,
  ownedNums: new Set(['1405']),
  currentPack: [],
  selectedIndex: 0,
  labTape: createInitialLabTape(),
  labSerialEnabled: false,
  labEarlyEnabled: false,
  quests: [
    { id: 'open2', label: 'Eject 2 5-packs', progress: 0, target: 2, reward: 75, claimed: false },
    { id: 'watch1', label: 'Play a tape on camcorder', progress: 0, target: 1, reward: 40, claimed: false },
    { id: 'recycle1', label: 'Recycle a duplicate', progress: 0, target: 1, reward: 50, claimed: false },
  ],
};

// DOM References
const $ = (id) => document.getElementById(id);
const appEl = $('app');
const canvas = $('studioCanvas');
const shardsLcd = $('shardsLcd');
const shardsValue = $('shardsValue');
const sfxToggleBtn = $('sfxToggleBtn');
const sfxOnIcon = $('sfxOnIcon');
const sfxOffIcon = $('sfxOffIcon');

const navBoosterBtn = $('navBoosterBtn');
const navLabBtn = $('navLabBtn');

const homeControlsBar = $('homeControlsBar');
const styleNavyBtn = $('styleNavyBtn');
const styleCrateBtn = $('styleCrateBtn');
const packStdBtn = $('packStdBtn');
const packGodBtn = $('packGodBtn');

const recapHeader = $('recapHeader');
const recapTitle = $('recapTitle');
const recapStats = $('recapStats');
const revealAllBtn = $('revealAllBtn');
const doneBtn = $('doneBtn');

const labHeader = $('labHeader');
const labRecycleStats = $('labRecycleStats');
const labRandomBtn = $('labRandomBtn');
const labGodComboBtn = $('labGodComboBtn');

const stageTopBadge = $('stageTopBadge');
const stageHint = $('stageHint');
const inspectControls = $('inspectControls');
const flipBackBtn = $('flipBackBtn');
const peekLidBtn = $('peekLidBtn');
const playTapeBtn = $('playTapeBtn');

const homeDeck = $('homeDeck');
const chargesDisplay = $('chargesDisplay');
const rechargeTimer = $('rechargeTimer');
const openBoosterBtn = $('openBoosterBtn');
const openBoosterLabel = $('openBoosterLabel');
const questsList = $('questsList');

const recapDeck = $('recapDeck');
const tapeStrip = $('tapeStrip');
const recycleBar = $('recycleBar');
const recycleText = $('recycleText');
const recycleBtn = $('recycleBtn');
const nextPackBtn = $('nextPackBtn');
const nextPackLabel = $('nextPackLabel');

// Lab DOM References
const labDeck = $('labDeck');
const labRarityGrid = $('labRarityGrid');
const labCaseGrid = $('labCaseGrid');
const labStickerGrid = $('labStickerGrid');
const labStickerCount0 = $('labStickerCount0');
const labStickerCount1 = $('labStickerCount1');
const labStickerCount2 = $('labStickerCount2');
const labStickerCount3 = $('labStickerCount3');
const labShufflePosBtn = $('labShufflePosBtn');
const labWatchedToggle = $('labWatchedToggle');
const labEarlyToggle = $('labEarlyToggle');
const labSerialToggle = $('labSerialToggle');
const labLostToggle = $('labLostToggle');
const labEarlyFromWrap = $('labEarlyFromWrap');
const labEarlyFromSelect = $('labEarlyFromSelect');
const labSerialWrap = $('labSerialWrap');
const labSerialInput = $('labSerialInput');
const labFlipToBackBtn = $('labFlipToBackBtn');
const labThemeSelect = $('labThemeSelect');
const labTagSelect = $('labTagSelect');
const labTitleInput = $('labTitleInput');
const labCreatorInput = $('labCreatorInput');
const labProposedInput = $('labProposedInput');
const labTradedInput = $('labTradedInput');

const toastEl = $('toast');

let studio = null;
let player = null;
let toastTimer = 0;

function getActiveTape() {
  if (appState.screen === 'lab' || (appState.screen === 'playing' && appState.returnScreen === 'lab')) {
    return appState.labTape;
  }
  return appState.currentPack[appState.selectedIndex] || null;
}

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('on'), 2200);
}

function addShards(delta) {
  appState.shards += delta;
  shardsValue.textContent = String(appState.shards);
  shardsLcd.classList.add('bump');
  setTimeout(() => shardsLcd.classList.remove('bump'), 220);
  sound.shardsGain();
}

function advanceQuest(id, amount = 1) {
  const q = appState.quests.find((item) => item.id === id);
  if (!q || q.claimed) return;
  q.progress = Math.min(q.target, q.progress + amount);
  renderQuests();
}

function getNextUnrevealedIndex() {
  return appState.currentPack.findIndex((t) => !t.revealed);
}

function renderQuests() {
  questsList.innerHTML = '';
  appState.quests.forEach((q) => {
    const row = document.createElement('div');
    row.className = 'quest-row';

    const label = document.createElement('span');
    label.className = 'quest-label';
    label.textContent = q.label;

    const prog = document.createElement('span');
    prog.className = 'quest-prog';
    prog.textContent = `${q.progress}/${q.target}`;

    row.append(label, prog);

    if (q.claimed) {
      const done = document.createElement('span');
      done.className = 'quest-claimed';
      done.textContent = 'DONE';
      row.append(done);
    } else if (q.progress >= q.target) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quest-claim';
      btn.textContent = `CLAIM +${q.reward}`;
      btn.addEventListener('click', () => {
        q.claimed = true;
        addShards(q.reward);
        showToast(`+${q.reward} SHARDS CLAIMED`);
        renderQuests();
      });
      row.append(btn);
    } else {
      const rew = document.createElement('span');
      rew.className = 'quest-reward';
      rew.textContent = `+${q.reward}`;
      row.append(rew);
    }
    questsList.append(row);
  });
}

function renderCharges() {
  chargesDisplay.textContent = `READY ${appState.charges}/${appState.maxCharges}`;
  const mins = Math.floor(appState.rechargeSeconds / 60);
  const secs = appState.rechargeSeconds % 60;
  rechargeTimer.textContent =
    appState.charges >= appState.maxCharges
      ? 'FULL CHARGE'
      : `NEXT ${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  if (appState.charges > 0) {
    openBoosterLabel.textContent = appState.isGodPack ? 'OPEN GOD 5-PACK' : 'EJECT A 5-PACK';
  } else {
    openBoosterLabel.textContent = 'REFILL & EJECT (DEMO)';
  }
  openBoosterBtn.classList.toggle('god-cta', appState.isGodPack);

  updateRecapPrimaryCTA();
}

function updateRecapPrimaryCTA() {
  if (appState.screen !== 'recap') return;
  const nextIdx = getNextUnrevealedIndex();
  if (nextIdx !== -1) {
    const slotNum = nextIdx + 1;
    nextPackLabel.textContent =
      slotNum === 5 ? 'REVEAL FINAL CASE (5/5) ★' : `REVEAL NEXT CASE (${slotNum}/5) ›`;
    nextPackBtn.classList.toggle('god-cta', slotNum === 5);
  } else {
    nextPackBtn.classList.remove('god-cta');
    nextPackLabel.textContent =
      appState.charges > 0 ? `EJECT NEXT PACK · ${appState.charges}` : 'REFILL & EJECT NEXT PACK';
  }
}

function updateInspectControlsUI() {
  if (appState.screen !== 'recap' && appState.screen !== 'lab') return;
  const cur = getActiveTape();
  const disabled = Boolean(cur && cur.recycled) || appState.inspectStage === 'transitioning';

  if (appState.inspectStage === 'out_of_case') {
    peekLidBtn.textContent = 'PUT IN CASE';
    peekLidBtn.title = 'Put cassette back inside its collector case';
    playTapeBtn.innerHTML =
      '<svg aria-hidden="true" width="11" height="12" viewBox="0 0 14 16"><polygon points="1,1 13,8 1,15" fill="#141518"></polygon></svg>PLAY VIDEO';
    playTapeBtn.title = 'Flip cassette to screen back and play 9:16 video';
  } else {
    peekLidBtn.textContent = 'LID';
    peekLidBtn.title = 'Crack open transparent jewel-case lid';
    playTapeBtn.innerHTML = 'OPEN CASE';
    playTapeBtn.title = 'Open case & take out cassette to inspect it';
  }

  playTapeBtn.disabled = disabled;
  peekLidBtn.disabled = appState.inspectStage === 'transitioning';
  flipBackBtn.disabled = appState.inspectStage === 'transitioning';
}

function updateStageBadge() {
  if (appState.screen === 'home') {
    if (appState.isGodPack) {
      stageTopBadge.textContent = '★ GOD PACK ARMED · 5× HOLO CASES ★';
      stageTopBadge.className = 'stage-top-badge visible god';
    } else {
      stageTopBadge.textContent =
        appState.caseStyle === 'crate' ? 'RETRO 5-TAPE CRATE · SEALED' : 'MM-DV 5-PACK CADDY · SEALED';
      stageTopBadge.className = 'stage-top-badge visible';
    }
    stageHint.textContent = 'Drag to inspect 3D case · Tap latch or press EJECT';
    stageHint.style.opacity = '1';
  } else if (appState.screen === 'opening') {
    stageTopBadge.textContent = appState.isGodPack ? '★ OPENING GOD PACK… ★' : 'UNSEALING 5 MYSTERY CASES…';
    stageTopBadge.className = `stage-top-badge visible${appState.isGodPack ? ' god' : ''}`;
    stageHint.style.opacity = '0';
  } else if (appState.screen === 'recap' || appState.screen === 'lab') {
    const tape = getActiveTape();
    if (tape) {
      const r = RARITIES[tape.rarity] || RARITIES.common;
      const h = HOLO_META[tape.holo] || HOLO_META.none;
      const parts = [];
      if (appState.screen === 'recap') parts.push(`${appState.selectedIndex + 1}/5`);
      parts.push(r.name);
      if (appState.inspectStage === 'out_of_case') {
        parts.push('TAPE OUT');
      } else {
        if (h.id !== 'none') parts.push(h.label);
        if (tape.stickers && tape.stickers.length > 0) parts.push(`${tape.stickers.length} STICKER${tape.stickers.length > 1 ? 'S' : ''}`);
        if (tape.earlyFrom) parts.push('UPGRADED');
        if (tape.serial) parts.push(`No. ${tape.serial}`);
        if (tape.lost) parts.push('ERASED');
      }
      if (tape.watched) parts.push('WATCHED');
      stageTopBadge.textContent = parts.join(' · ');
      stageTopBadge.className = `stage-top-badge visible${r.rank >= 4 || h.id !== 'none' ? ' god' : ''}`;
    }
    stageHint.textContent =
      appState.inspectStage === 'out_of_case'
        ? 'Step 2/2: Bare cassette (back = screen) · Tap to PLAY'
        : 'Drag 360° (flip back = J-card) · Tap to open case';
    stageHint.style.opacity = '1';
  } else {
    stageTopBadge.className = 'stage-top-badge';
    stageHint.style.opacity = '0';
  }
}

function updateNavButtons() {
  const isLab = appState.screen === 'lab' || (appState.screen === 'playing' && appState.returnScreen === 'lab');
  navBoosterBtn.setAttribute('aria-pressed', isLab ? 'false' : 'true');
  navLabBtn.setAttribute('aria-pressed', isLab ? 'true' : 'false');
  appEl.classList.toggle('lab-active', appState.screen === 'lab');
}

function renderRecapTray() {
  const revealedTapes = appState.currentPack.filter((t) => t.revealed);
  const nextUnrevealed = getNextUnrevealedIndex();
  const allRevealed = nextUnrevealed === -1;

  revealAllBtn.classList.toggle('hidden', allRevealed);

  if (!allRevealed) {
    recapTitle.textContent = appState.isGodPack ? 'GOD PACK REVEAL' : 'UNBOXING 5-PACK';
    recapStats.textContent = `REVEALED ${revealedTapes.length}/5 · ASCENDING RARITY`;
  } else {
    const newCount = appState.currentPack.filter((t) => t.isNew).length;
    const dupCount = appState.currentPack.filter((t) => t.isDup && !t.recycled).length;
    const watchedCount = appState.currentPack.filter((t) => t.watched).length;
    recapTitle.textContent = appState.isGodPack ? 'GOD PACK OPENED!' : 'BOOSTER OPENED';
    recapStats.textContent = `5 CASES · ${newCount} NEW · ${dupCount} DUP${watchedCount ? ` · ${watchedCount} PLAYED` : ''}`;
  }

  tapeStrip.innerHTML = '';
  appState.currentPack.forEach((tape, idx) => {
    const isSel = idx === appState.selectedIndex;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('role', 'option');
    btn.setAttribute('aria-pressed', isSel ? 'true' : 'false');
    btn.setAttribute('aria-selected', isSel ? 'true' : 'false');

    if (!tape.revealed) {
      const isNextUp = idx === nextUnrevealed;
      btn.className = `mini-tape-btn mystery${isNextUp ? ' next-up' : ''}`;
      btn.setAttribute('aria-label', `Reveal mystery case ${idx + 1} of 5`);

      const shell = document.createElement('span');
      shell.className = 'mini-tape-shell';
      const qMark = document.createElement('span');
      qMark.className = 'mini-tape-mystery-mark';
      qMark.textContent = '?';
      shell.append(qMark);

      const tag = document.createElement('span');
      tag.className = 'mini-tape-tag';
      tag.textContent = isNextUp ? 'NEXT' : `#${idx + 1}`;

      btn.append(shell, tag);
      btn.addEventListener('click', () => selectTape(idx));
      tapeStrip.append(btn);
      return;
    }

    const r = RARITIES[tape.rarity] || RARITIES.common;
    const h = HOLO_META[tape.holo] || HOLO_META.none;
    btn.className = `mini-tape-btn${tape.recycled ? ' recycled' : ''}`;
    btn.setAttribute('aria-label', `Tape ${idx + 1}: ${tape.title}, ${r.name}, ${h.caseLabel}`);

    const shell = document.createElement('span');
    shell.className = 'mini-tape-shell';
    shell.style.setProperty('--mini-shell', r.shellCss);
    shell.style.setProperty('--mini-label', HOLO_MINI_LABEL[tape.holo || 'none'] || '#F2EEE2');

    const lbl = document.createElement('span');
    lbl.className = 'mini-tape-label';
    lbl.textContent = tape.shortTitle || tape.title;

    const win = document.createElement('span');
    win.className = 'mini-tape-win';

    const tab = document.createElement('span');
    tab.className = `mini-tape-tab${tape.watched || !tape.isNew ? ' watched' : ''}`;

    shell.append(lbl, win, tab);

    const tag = document.createElement('span');
    if (tape.recycled) {
      tag.className = 'mini-tape-tag';
      tag.textContent = 'SOLD';
    } else if (tape.watched) {
      tag.className = 'mini-tape-tag watched';
      tag.textContent = 'SEEN';
    } else if (tape.isNew) {
      tag.className = 'mini-tape-tag new';
      tag.textContent = r.code;
    } else {
      tag.className = 'mini-tape-tag';
      tag.textContent = 'DUP';
    }

    btn.append(shell, tag);
    btn.addEventListener('click', () => selectTape(idx));
    tapeStrip.append(btn);
  });

  const activeDups = appState.currentPack.filter((t) => t.revealed && t.isDup && !t.recycled);
  if (activeDups.length > 0) {
    const totalShards = activeDups.reduce((sum, t) => sum + t.recycleValue, 0);
    recycleBar.classList.remove('hidden');
    recycleText.textContent =
      activeDups.length === 1
        ? '1 duplicate: keep it to trade, or recycle'
        : `${activeDups.length} duplicates: keep to trade, or recycle`;
    recycleBtn.textContent = `RECYCLE +${totalShards}`;
  } else {
    recycleBar.classList.add('hidden');
  }

  updateInspectControlsUI();
  updateRecapPrimaryCTA();
}

// ============================================================================
// CASSETTE LAB — Full Generator for Any Rarity + Case + Stickers + Provenance
// ============================================================================

function syncLabTapeTo3D({ resetPose = false, burst = false } = {}) {
  const tape = appState.labTape;
  tape.recycleValue = computeRecycleValue(tape);
  const r = RARITIES[tape.rarity] || RARITIES.common;

  labRecycleStats.textContent = `RECYCLE · ${tape.recycleValue} SHARDS · ${r.name}`;

  if (resetPose) {
    studio.showCassette(tape, { direction: 0, rarityGlow: r.glowHex });
  } else {
    studio.updateCassetteInPlace(tape, { rarityGlow: r.glowHex });
  }

  if (burst) {
    studio.triggerRarityBurst(r.glowHex, Math.max(3, r.rank));
  }

  updateLabUIState();
  updateStageBadge();
  updateInspectControlsUI();
}

function updateLabUIState() {
  const tape = appState.labTape;
  const activeStickerIds = new Set((tape.stickers || []).map((s) => s.id));

  labRarityGrid.querySelectorAll('button[data-rarity]').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.rarity === tape.rarity ? 'true' : 'false');
  });

  labCaseGrid.querySelectorAll('button[data-case]').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.case === (tape.holo || 'none') ? 'true' : 'false');
  });

  labStickerGrid.querySelectorAll('button[data-sticker]').forEach((btn) => {
    btn.setAttribute('aria-pressed', activeStickerIds.has(btn.dataset.sticker) ? 'true' : 'false');
  });

  labWatchedToggle.setAttribute('aria-pressed', tape.watched ? 'true' : 'false');
  labWatchedToggle.textContent = tape.watched ? 'WATCHED (GRIS)' : 'NEW (ROUGE)';
  labEarlyToggle.setAttribute('aria-pressed', appState.labEarlyEnabled ? 'true' : 'false');
  labSerialToggle.setAttribute('aria-pressed', appState.labSerialEnabled ? 'true' : 'false');
  labLostToggle.setAttribute('aria-pressed', tape.lost ? 'true' : 'false');

  labEarlyFromWrap.style.opacity = appState.labEarlyEnabled ? '1' : '0.45';
  labEarlyFromSelect.disabled = !appState.labEarlyEnabled;
  labSerialWrap.style.opacity = appState.labSerialEnabled ? '1' : '0.45';
  labSerialInput.disabled = !appState.labSerialEnabled;

  labThemeSelect.value = tape.theme || 'humor';
  labTagSelect.value = tape.tag || '';
  if (document.activeElement !== labTitleInput) labTitleInput.value = tape.title || '';
  if (document.activeElement !== labCreatorInput) labCreatorInput.value = tape.creator || '';
  if (document.activeElement !== labProposedInput) labProposedInput.value = tape.proposedBy || '';
  if (document.activeElement !== labTradedInput) labTradedInput.value = tape.tradedFrom || '';
  if (document.activeElement !== labSerialInput) labSerialInput.value = tape.serial || '042/500';
}

function buildLabControls() {
  // 1. 7 Rarities
  labRarityGrid.innerHTML = '';
  RARITY_LIST.forEach((r) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lab-chip';
    btn.dataset.rarity = r.id;
    btn.setAttribute('aria-pressed', 'false');

    const sw = document.createElement('span');
    sw.className = 'lab-swatch';
    sw.style.background = r.shellCss;

    const lbl = document.createElement('span');
    lbl.textContent = `${r.code} · ${r.name}`;

    btn.append(sw, lbl);
    btn.addEventListener('click', () => {
      appState.labTape.rarity = r.id;
      sound.click(0.9 + r.rank * 0.08);
      syncLabTapeTo3D({ burst: r.rank >= 4 });
    });
    labRarityGrid.append(btn);
  });

  // 2. 8 Case Types / Finishes
  labCaseGrid.innerHTML = '';
  CASE_LIST.forEach((c) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lab-chip';
    btn.dataset.case = c.id;
    btn.setAttribute('aria-pressed', 'false');

    const sw = document.createElement('span');
    sw.className = 'lab-swatch';
    sw.style.background = c.swatch;

    const lbl = document.createElement('span');
    lbl.textContent = c.label;

    btn.append(sw, lbl);
    btn.addEventListener('click', () => {
      appState.labTape.holo = c.id;
      sound.click(c.id === 'glitch' || c.id === 'gold' ? 1.3 : 1.05);
      syncLabTapeTo3D({ burst: c.id === 'glitch' || c.id === 'gold' || c.id === 'prisma' });
    });
    labCaseGrid.append(btn);
  });

  // 3. 12 Collector / Seasonal / Retro Stickers
  labStickerGrid.innerHTML = '';
  STICKER_LIST.forEach((s) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lab-chip';
    btn.dataset.sticker = s.id;
    btn.setAttribute('aria-pressed', 'false');
    btn.textContent = s.shortLabel;

    btn.addEventListener('click', () => {
      const current = appState.labTape.stickers || [];
      const exists = current.some((item) => item.id === s.id);
      if (exists) {
        appState.labTape.stickers = current.filter((item) => item.id !== s.id);
      } else {
        const nextIds = [...current.map((item) => item.id), s.id];
        const placed = buildStickerPlacements(nextIds, {
          reserveSerial: Boolean(appState.labTape.serial),
          reserveEarly: Boolean(appState.labTape.earlyFrom),
        });
        // Preserve existing sticker positions, only randomize the newly added one
        const byId = new Map(current.map((item) => [item.id, item]));
        const newPlacement = placed.find((p) => p.id === s.id);
        appState.labTape.stickers = [...current, newPlacement || placed[placed.length - 1]].filter(Boolean);
        // If collision on exact same zone, reshuffle cleanly
        const zones = appState.labTape.stickers.map((item) => item.zone);
        if (new Set(zones).size !== zones.length) {
          appState.labTape.stickers = placed;
        }
      }
      sound.click(exists ? 0.85 : 1.18);
      syncLabTapeTo3D();
    });
    labStickerGrid.append(btn);
  });

  // 4. Archetypes & #Tags selects
  labThemeSelect.innerHTML = '';
  THEME_LIST.forEach((t) => {
    const opt = document.createElement('option');
    opt.value = t.id;
    opt.textContent = `${t.name} (${t.fullName})`;
    labThemeSelect.append(opt);
  });

  labTagSelect.innerHTML = '';
  const noneOpt = document.createElement('option');
  noneOpt.value = '';
  noneOpt.textContent = '— Aucun tag —';
  labTagSelect.append(noneOpt);
  TAGS.forEach((tag) => {
    const opt = document.createElement('option');
    opt.value = tag;
    opt.textContent = tag;
    labTagSelect.append(opt);
  });

  // Quick sticker count buttons + Shuffle positions
  const setRandomStickerCount = (count) => {
    appState.labTape.stickers = rollRandomStickers(count, {
      reserveSerial: Boolean(appState.labTape.serial),
      reserveEarly: Boolean(appState.labTape.earlyFrom),
    });
    sound.click(1.0 + count * 0.08);
    syncLabTapeTo3D();
  };
  labStickerCount0.addEventListener('click', () => setRandomStickerCount(0));
  labStickerCount1.addEventListener('click', () => setRandomStickerCount(1));
  labStickerCount2.addEventListener('click', () => setRandomStickerCount(2));
  labStickerCount3.addEventListener('click', () => setRandomStickerCount(3));

  labShufflePosBtn.addEventListener('click', () => {
    const ids = (appState.labTape.stickers || []).map((s) => s.id);
    if (ids.length === 0) {
      setRandomStickerCount(2);
      return;
    }
    appState.labTape.stickers = buildStickerPlacements(ids, {
      reserveSerial: Boolean(appState.labTape.serial),
      reserveEarly: Boolean(appState.labTape.earlyFrom),
    });
    sound.click(1.22);
    syncLabTapeTo3D();
  });

  // State toggles
  labWatchedToggle.addEventListener('click', () => {
    appState.labTape.watched = !appState.labTape.watched;
    appState.labTape.isNew = !appState.labTape.watched;
    sound.click(1.05);
    syncLabTapeTo3D();
  });

  labEarlyToggle.addEventListener('click', () => {
    appState.labEarlyEnabled = !appState.labEarlyEnabled;
    appState.labTape.earlyFrom = appState.labEarlyEnabled ? labEarlyFromSelect.value : '';
    sound.click(1.1);
    syncLabTapeTo3D();
  });

  labEarlyFromSelect.addEventListener('change', () => {
    if (appState.labEarlyEnabled) {
      appState.labTape.earlyFrom = labEarlyFromSelect.value;
      syncLabTapeTo3D();
    }
  });

  labSerialToggle.addEventListener('click', () => {
    appState.labSerialEnabled = !appState.labSerialEnabled;
    appState.labTape.serial = appState.labSerialEnabled ? (labSerialInput.value.trim() || '042/500') : '';
    sound.click(1.15);
    syncLabTapeTo3D();
  });

  labSerialInput.addEventListener('input', () => {
    if (appState.labSerialEnabled) {
      appState.labTape.serial = labSerialInput.value.trim();
      syncLabTapeTo3D();
    }
  });

  labLostToggle.addEventListener('click', () => {
    appState.labTape.lost = !appState.labTape.lost;
    sound.click(0.75);
    syncLabTapeTo3D();
  });

  // Identity & Back J-Card fields
  labThemeSelect.addEventListener('change', () => {
    appState.labTape.theme = labThemeSelect.value;
    sound.click(1.0);
    syncLabTapeTo3D();
  });

  labTagSelect.addEventListener('change', () => {
    appState.labTape.tag = labTagSelect.value;
    sound.click(1.0);
    syncLabTapeTo3D();
  });

  labTitleInput.addEventListener('input', () => {
    appState.labTape.title = labTitleInput.value || 'untitled tape';
    appState.labTape.shortTitle = appState.labTape.title.slice(0, 22);
    syncLabTapeTo3D();
  });

  labCreatorInput.addEventListener('input', () => {
    appState.labTape.creator = labCreatorInput.value || '@creator';
    syncLabTapeTo3D();
  });

  labProposedInput.addEventListener('input', () => {
    appState.labTape.proposedBy = labProposedInput.value.trim();
    syncLabTapeTo3D();
  });

  labTradedInput.addEventListener('input', () => {
    appState.labTape.tradedFrom = labTradedInput.value.trim();
    syncLabTapeTo3D();
  });

  labFlipToBackBtn.addEventListener('click', () => {
    if (appState.inspectStage === 'transitioning') return;
    sound.click(1.1);
    studio.flipCassetteBack();
  });

  // Randomize & Max Showcase buttons
  labRandomBtn.addEventListener('click', () => {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const randRarity = pick(RARITY_LIST);
    const randCase = pick(CASE_LIST);
    const randTheme = pick(THEME_LIST);
    const randTag = Math.random() < 0.75 ? pick(TAGS) : '';
    const randSerial = Math.random() < 0.35;
    const randEarly = Math.random() < 0.3 && randRarity.rank >= 2;
    const randLost = Math.random() < 0.12;
    const stickerCount = Math.floor(Math.random() * 4); // 0..3

    appState.labSerialEnabled = randSerial;
    appState.labEarlyEnabled = randEarly;

    appState.labTape.rarity = randRarity.id;
    appState.labTape.holo = randCase.id;
    appState.labTape.theme = randTheme.id;
    appState.labTape.tag = randTag;
    appState.labTape.serial = randSerial ? `${String(Math.floor(1 + Math.random() * 499)).padStart(3, '0')}/500` : '';
    appState.labTape.earlyFrom = randEarly ? 'C' : '';
    appState.labTape.lost = randLost;
    appState.labTape.watched = Math.random() < 0.4;
    appState.labTape.isNew = !appState.labTape.watched;
    appState.labTape.stickers = rollRandomStickers(stickerCount, {
      reserveSerial: randSerial,
      reserveEarly: randEarly,
    });
    const sampleUsers = ['', '@Thibaut', '@SoraVids', '@Alex99', '@MayaK', '@Camcorder94'];
    appState.labTape.proposedBy = pick(sampleUsers);
    appState.labTape.tradedFrom = Math.random() < 0.4 ? pick(sampleUsers.slice(1)) : '';

    sound.revealChord(randRarity.rank, randRarity.rank >= 5);
    syncLabTapeTo3D({ burst: true });
    showToast(`🎲 ${randRarity.name} · ${randCase.label} · ${stickerCount} STICKER${stickerCount > 1 ? 'S' : ''}`);
  });

  labGodComboBtn.addEventListener('click', () => {
    appState.labSerialEnabled = true;
    appState.labEarlyEnabled = true;
    appState.labTape.rarity = 'iconic';
    appState.labTape.holo = 'glitch';
    appState.labTape.serial = '001/100';
    appState.labTape.earlyFrom = 'C';
    appState.labTape.lost = false;
    appState.labTape.watched = false;
    appState.labTape.isNew = true;
    appState.labTape.stickers = buildStickerPlacements(['day_one', 'god_pull', 'halloween'], {
      reserveSerial: true,
      reserveEarly: true,
    });
    appState.labTape.proposedBy = '@Thibaut';
    appState.labTape.tradedFrom = '@Founder';
    sound.revealChord(6, true);
    syncLabTapeTo3D({ burst: true });
    showToast('★ ICONIC · GLITCH 1-OF-1 · MAX COMBO ★');
  });
}

function openLabMode() {
  if (appState.screen === 'opening' || appState.screen === 'playing') return;
  sound.click(1.15);
  appState.screen = 'lab';
  appState.inspectStage = 'in_case';

  homeControlsBar.classList.add('hidden');
  homeDeck.classList.add('hidden');
  recapHeader.classList.add('hidden');
  recapDeck.classList.add('hidden');

  labHeader.classList.remove('hidden');
  labDeck.classList.remove('hidden');
  inspectControls.classList.remove('hidden');
  canvas.classList.remove('locked');

  updateNavButtons();
  syncLabTapeTo3D({ resetPose: true });
}

function goHome() {
  if (appState.screen === 'opening' || appState.screen === 'playing') return;
  sound.click(0.95);
  appState.screen = 'home';
  appState.inspectStage = 'in_case';

  homeControlsBar.classList.remove('hidden');
  homeDeck.classList.remove('hidden');
  recapHeader.classList.add('hidden');
  recapDeck.classList.add('hidden');
  labHeader.classList.add('hidden');
  labDeck.classList.add('hidden');
  inspectControls.classList.add('hidden');
  canvas.classList.remove('locked');

  updateNavButtons();
  studio.showBooster({ style: appState.caseStyle, isGodPack: appState.isGodPack });
  renderCharges();
  renderQuests();
  updateStageBadge();
}

async function openBoosterFlow() {
  if (appState.screen === 'opening' || appState.screen === 'playing') return;

  if (appState.charges <= 0) {
    appState.charges = appState.maxCharges;
    showToast('DEMO CHARGES REFILLED (3/3)');
  }

  if (appState.screen === 'recap' || appState.screen === 'lab') {
    recapHeader.classList.add('hidden');
    recapDeck.classList.add('hidden');
    labHeader.classList.add('hidden');
    labDeck.classList.add('hidden');
    inspectControls.classList.add('hidden');
    appEl.classList.remove('lab-active');
    studio.showBooster({ style: appState.caseStyle, isGodPack: appState.isGodPack });
    await new Promise((r) => setTimeout(r, 140));
  }

  appState.screen = 'opening';
  appState.charges = Math.max(0, appState.charges - 1);
  updateNavButtons();
  renderCharges();

  homeControlsBar.classList.add('hidden');
  homeDeck.classList.add('hidden');
  inspectControls.classList.add('hidden');
  canvas.classList.add('locked');
  updateStageBadge();

  const pack = rollBoosterPack({
    isGodPack: appState.isGodPack,
    pullIndex: appState.pullCount,
    ownedNums: appState.ownedNums,
  });
  appState.pullCount += 1;
  appState.currentPack = pack;
  appState.selectedIndex = 0;

  pack.forEach((t) => appState.ownedNums.add(t.num));
  advanceQuest('open2', 1);

  await studio.playBoosterUnboxing(pack, {
    isGodPack: appState.isGodPack,
    onLatch: () => sound.latchPop(),
    onReveal: () => sound.revealChord(appState.isGodPack ? 5 : 1, appState.isGodPack),
    onTapePop: (i) => sound.tapePop(i, 0),
  });

  appState.screen = 'recap';
  appState.inspectStage = 'in_case';
  recapHeader.classList.remove('hidden');
  recapDeck.classList.remove('hidden');
  inspectControls.classList.remove('hidden');
  canvas.classList.remove('locked');
  updateNavButtons();

  renderRecapTray();
  renderCharges();
  updateStageBadge();

  const firstTape = appState.currentPack[0];
  const r0 = RARITIES[firstTape.rarity] || RARITIES.common;
  studio.showCassette(firstTape, {
    direction: 0,
    rarityGlow: r0.glowHex,
  });
  if (r0.rank >= 2) {
    studio.triggerRarityBurst(r0.glowHex, r0.rank);
  }
}

function selectTape(index) {
  if (appState.screen !== 'recap' || appState.inspectStage === 'transitioning') return;
  if (index < 0 || index >= appState.currentPack.length) return;

  const tape = appState.currentPack[index];
  const wasUnrevealed = !tape.revealed;

  if (index === appState.selectedIndex && !wasUnrevealed) {
    studio.resetCassettePose();
    return;
  }

  const dir = index >= appState.selectedIndex ? 1 : -1;
  appState.selectedIndex = index;
  appState.inspectStage = 'in_case';
  tape.revealed = true;

  const r = RARITIES[tape.rarity] || RARITIES.common;
  studio.showCassette(tape, {
    direction: dir,
    rarityGlow: r.glowHex,
  });

  if (wasUnrevealed) {
    const h = HOLO_META[tape.holo] || HOLO_META.none;
    if (r.rank >= 4) {
      sound.revealChord(r.rank, r.rank >= 5);
      studio.triggerRarityBurst(r.glowHex, r.rank);
      showToast(h.id !== 'none' ? `★ ${r.name} · ${h.label}! ★` : `★ ${r.name} PULL! ★`);
    } else if (r.rank >= 2) {
      sound.tapePop(index, r.rank);
      studio.triggerRarityBurst(r.glowHex, r.rank);
    } else {
      sound.tapePop(index, r.rank);
    }
  } else {
    sound.click(1.05 + index * 0.04);
  }

  renderRecapTray();
  updateStageBadge();
}

function revealAllRemaining() {
  if (appState.screen !== 'recap' || appState.inspectStage === 'transitioning') return;
  const lastUnrevealed = appState.currentPack.length - 1;
  appState.currentPack.forEach((t) => {
    t.revealed = true;
  });
  appState.selectedIndex = lastUnrevealed;
  appState.inspectStage = 'in_case';
  const climax = appState.currentPack[lastUnrevealed];
  const r = RARITIES[climax.rarity] || RARITIES.common;
  sound.revealChord(r.rank, r.rank >= 5);
  studio.showCassette(climax, { direction: 1, rarityGlow: r.glowHex });
  studio.triggerRarityBurst(r.glowHex, r.rank);
  renderRecapTray();
  updateStageBadge();
}

async function extractCassetteStep() {
  if ((appState.screen !== 'recap' && appState.screen !== 'lab') || appState.inspectStage !== 'in_case') return;
  const tape = getActiveTape();
  if (!tape || tape.recycled) return;

  appState.inspectStage = 'transitioning';
  canvas.classList.add('locked');
  updateInspectControlsUI();

  await studio.extractCassetteFromCase({
    onLidOpen: () => sound.lidOpen(),
    onSlideOut: () => sound.tapeSlide(true),
  });

  appState.inspectStage = 'out_of_case';
  canvas.classList.remove('locked');
  updateInspectControlsUI();
  updateStageBadge();
}

async function putBackInCaseStep() {
  if ((appState.screen !== 'recap' && appState.screen !== 'lab') || appState.inspectStage !== 'out_of_case') return;

  appState.inspectStage = 'transitioning';
  canvas.classList.add('locked');
  updateInspectControlsUI();

  await studio.putCassetteInCase({
    onSlideIn: () => sound.tapeSlide(false),
    onLidClose: () => sound.lidClose(),
  });

  appState.inspectStage = 'in_case';
  canvas.classList.remove('locked');
  updateInspectControlsUI();
  updateStageBadge();
}

async function enterPlaybackMode() {
  if ((appState.screen !== 'recap' && appState.screen !== 'lab') || appState.inspectStage !== 'out_of_case') return;
  const tape = getActiveTape();
  if (!tape || tape.recycled) return;

  appState.returnScreen = appState.screen;
  appState.screen = 'playing';
  inspectControls.classList.add('hidden');
  canvas.classList.add('locked');
  updateStageBadge();

  await studio.alignBareCassetteForPlayback({
    onFlip: () => sound.tapeFlip(),
  });

  advanceQuest('watch1', 1);
  await player.open(tape, { fast: tape.watched });
}

async function exitPlaybackMode() {
  if (appState.screen !== 'playing') return;

  await player.close();

  const tape = getActiveTape();
  if (tape) {
    tape.watched = true;
    tape.isNew = false;
  }

  await studio.returnFromPlaybackToBareCassette(true, {
    onFlipBack: () => sound.tapeFlip(),
  });

  appState.screen = appState.returnScreen || 'recap';
  appState.inspectStage = 'out_of_case';
  inspectControls.classList.remove('hidden');
  canvas.classList.remove('locked');
  if (appState.screen === 'recap') {
    renderRecapTray();
  } else if (appState.screen === 'lab') {
    updateLabUIState();
  }
  updateInspectControlsUI();
  updateStageBadge();
}

function handlePrimaryInspectAction() {
  if (appState.screen !== 'recap' && appState.screen !== 'lab') return;
  if (appState.inspectStage === 'in_case') {
    extractCassetteStep();
  } else if (appState.inspectStage === 'out_of_case') {
    enterPlaybackMode();
  }
}

function recycleDuplicates() {
  const dups = appState.currentPack.filter((t) => t.revealed && t.isDup && !t.recycled);
  if (dups.length === 0) return;

  let gained = 0;
  dups.forEach((t) => {
    t.recycled = true;
    gained += t.recycleValue;
  });

  addShards(gained);
  advanceQuest('recycle1', dups.length);
  showToast(`RECYCLED FOR +${gained} SHARDS`);
  renderRecapTray();
}

function bindUI() {
  navBoosterBtn.addEventListener('click', () => {
    if (appState.screen === 'lab') goHome();
  });
  navLabBtn.addEventListener('click', () => {
    if (appState.screen !== 'lab') openLabMode();
  });

  sfxToggleBtn.addEventListener('click', () => {
    const next = sfxToggleBtn.getAttribute('aria-pressed') !== 'true';
    sfxToggleBtn.setAttribute('aria-pressed', next ? 'true' : 'false');
    sfxOnIcon.style.display = next ? '' : 'none';
    sfxOffIcon.style.display = next ? 'none' : '';
    sound.setEnabled(next);
    if (next) sound.click(1.1);
  });

  const setCaseStyle = (style) => {
    if (appState.caseStyle === style) return;
    appState.caseStyle = style;
    styleNavyBtn.setAttribute('aria-pressed', style === 'navy' ? 'true' : 'false');
    styleCrateBtn.setAttribute('aria-pressed', style === 'crate' ? 'true' : 'false');
    sound.click(1.08);
    if (appState.screen === 'home') {
      studio.showBooster({ style: appState.caseStyle, isGodPack: appState.isGodPack });
      updateStageBadge();
    }
  };
  styleNavyBtn.addEventListener('click', () => setCaseStyle('navy'));
  styleCrateBtn.addEventListener('click', () => setCaseStyle('crate'));

  const setPackTier = (god) => {
    if (appState.isGodPack === god) return;
    appState.isGodPack = god;
    packStdBtn.setAttribute('aria-pressed', god ? 'false' : 'true');
    packGodBtn.setAttribute('aria-pressed', god ? 'true' : 'false');
    sound.click(god ? 1.35 : 0.95);
    if (appState.screen === 'home') {
      studio.showBooster({ style: appState.caseStyle, isGodPack: appState.isGodPack });
      renderCharges();
      updateStageBadge();
    }
  };
  packStdBtn.addEventListener('click', () => setPackTier(false));
  packGodBtn.addEventListener('click', () => setPackTier(true));

  openBoosterBtn.addEventListener('click', () => {
    sound.click(1.0);
    openBoosterFlow();
  });

  nextPackBtn.addEventListener('click', () => {
    const nextIdx = getNextUnrevealedIndex();
    if (nextIdx !== -1) {
      selectTape(nextIdx);
    } else {
      sound.click(1.0);
      openBoosterFlow();
    }
  });

  revealAllBtn.addEventListener('click', revealAllRemaining);
  doneBtn.addEventListener('click', goHome);

  flipBackBtn.addEventListener('click', () => {
    if (appState.inspectStage === 'transitioning') return;
    sound.click(1.1);
    studio.flipCassetteBack();
  });
  peekLidBtn.addEventListener('click', () => {
    if (appState.inspectStage === 'out_of_case') {
      putBackInCaseStep();
      return;
    }
    if (appState.inspectStage !== 'in_case') return;
    const opened = studio.toggleLidPeek();
    peekLidBtn.textContent = opened ? 'CLOSE LID' : 'LID';
    if (opened) sound.lidOpen();
    else sound.lidClose();
  });
  playTapeBtn.addEventListener('click', handlePrimaryInspectAction);
  recycleBtn.addEventListener('click', recycleDuplicates);

  window.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if (e.key === 'Escape') {
      if (appState.screen === 'playing') exitPlaybackMode();
      else if ((appState.screen === 'recap' || appState.screen === 'lab') && appState.inspectStage === 'out_of_case') {
        putBackInCaseStep();
      }
    } else if (appState.screen === 'recap') {
      if (e.key === 'ArrowRight') selectTape((appState.selectedIndex + 1) % appState.currentPack.length);
      else if (e.key === 'ArrowLeft') selectTape((appState.selectedIndex + appState.currentPack.length - 1) % appState.currentPack.length);
      else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handlePrimaryInspectAction();
      }
    } else if (appState.screen === 'lab' && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      handlePrimaryInspectAction();
    }
  });

  setInterval(() => {
    if (appState.charges < appState.maxCharges) {
      appState.rechargeSeconds -= 1;
      if (appState.rechargeSeconds <= 0) {
        appState.charges = Math.min(appState.maxCharges, appState.charges + 1);
        appState.rechargeSeconds = 240;
      }
      renderCharges();
    }
  }, 1000);
}

async function init() {
  if (document.fonts && document.fonts.ready) {
    await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1400))]);
  }

  player = new TapePlayer({
    onEjectRequest: () => exitPlaybackMode(),
  });

  studio = new StudioScene(canvas, {
    onTapObject: (mode) => {
      if (mode === 'booster' && appState.screen === 'home') {
        openBoosterFlow();
      } else if (mode === 'inspect' && (appState.screen === 'recap' || appState.screen === 'lab')) {
        handlePrimaryInspectAction();
      }
    },
  });

  buildLabControls();
  bindUI();
  renderQuests();
  renderCharges();
  studio.showBooster({ style: appState.caseStyle, isGodPack: appState.isGodPack });
  updateStageBadge();
  updateNavButtons();
}

init();

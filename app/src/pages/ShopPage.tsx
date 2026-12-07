import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import { ARCHETYPE_META } from '../api/cardMapper';
import type { CosmeticItem } from '../api/types';
import { EjectIcon, Key, LcdChip, ScreenHeader, SectionLabel, SectionRow, ShardIcon, rarityBg } from '../components/ui';
import { useApp } from '../context/AppContext';
import { resolvePackSkin } from '../poc/boosterSkin.js';
import { sound } from '../poc/sound.js';
import { MiniCaddy, formatLongCountdown, num, packLabel, useNow, usePackAccess } from './homeKit';
import k from './homeKit.module.css';
import s from './ShopPage.module.css';

/** Decorative stack of shells on the global pack (every rarity). */
const STACK = ['common', 'rare', 'epic', 'legendary', 'uncommon', 'mythic', 'iconic', 'common'];

export interface ShopPageProps {
  /** Renders the real shop inside Tutorial Step 3 (Pick your pack): first theme pack is free. */
  tutorialMode?: boolean;
  /** Eligible archetype codes (>=5 active cards & >=1 Epic) when in tutorialMode. */
  eligibleThemes?: string[] | null;
  /** Called when the player picks a free theme pack during Tutorial Step 3. */
  onSelectTutorialTheme?: (themeCode: string) => void;
}

export function ShopPage({
  tutorialMode = false,
  eligibleThemes = null,
  onSelectTutorialTheme,
}: ShopPageProps = {}) {
  const navigate = useNavigate();
  const { boosterStatus, config, refreshAll, showToast } = useApp();
  const now = useNow(1000);
  const pack = usePackAccess();
  const pk = packLabel(config);

  const [cosmetics, setCosmetics] = useState<CosmeticItem[]>([]);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [shardTaps, setShardTaps] = useState(0);
  const noRefunds = shardTaps >= 5;

  useEffect(() => {
    if (tutorialMode) return;
    api.getCosmetics().then(setCosmetics).catch(() => {});
  }, [tutorialMode]);

  const fragments = boosterStatus?.booster_fragments ?? 0;
  const fragNeeded = boosterStatus?.fragments_per_booster ?? num(config.economy.fragments_per_booster);
  const fragFull = fragNeeded !== null && fragments >= fragNeeded;

  const pity = boosterStatus?.pity;
  // Counter = packs opened since the last Epic+; the pack opened at the threshold is guaranteed.
  const epicIn = pity && pity.thresholds?.epic ? Math.max(1, pity.thresholds.epic - pity.epic + 1) : null;

  const nextIn = pack.nextIn(now);
  const canPayTheme = tutorialMode || (pack.themeCost !== null && pack.shards >= pack.themeCost);

  const visibleThemeConfigs =
    tutorialMode && eligibleThemes && eligibleThemes.length > 0
      ? config.themes.filter((t) => eligibleThemes.includes(t.code))
      : config.themes;

  const themes = (visibleThemeConfigs.length > 0 ? visibleThemeConfigs : config.themes).map((t) => {
    const skin = resolvePackSkin(`theme:${t.code}`);
    return {
      code: t.code,
      name: ARCHETYPE_META[t.code]?.short ?? t.display_name.toUpperCase(),
      tileStyle: {
        '--pk-body': skin.body,
        '--pk-deep': skin.bodyDeep,
        '--pk-ink': skin.inkMain,
        '--pk-stripe': `linear-gradient(90deg, ${skin.stripes[0]} 0 33.4%, ${skin.stripes[1]} 33.4% 66.7%, ${skin.stripes[2]} 66.7% 100%)`,
      } as React.CSSProperties,
    };
  });

  const handleCosmetic = async (item: CosmeticItem) => {
    setBusyCode(item.code);
    try {
      if (item.owned) {
        await api.equipCosmetic(item.code);
        showToast(`${item.name.toUpperCase()} EQUIPPED`);
      } else {
        await api.buyCosmetic(item.code);
        showToast(`-${item.price_shards} Bobines`);
      }
      await refreshAll();
      setCosmetics(await api.getCosmetics());
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Purchase failed');
    } finally {
      setBusyCode(null);
    }
  };

  return (
    <>
      {!tutorialMode && (
        <ScreenHeader
          title="BOUTIQUE PACKS"
          right={
            <button
              type="button"
              className={k.shardsHit}
              aria-label={`${pack.shards} spools`}
              onClick={() => {
                sound.click(1.05);
                setShardTaps((t) => (t >= 5 ? 0 : t + 1));
              }}
            >
              <span className={[k.shardsChip, noRefunds ? s.noRefunds : ''].join(' ')}>
                <ShardIcon size={12} color="#A8F07A" />
                {noRefunds ? 'NO REFUNDS' : pack.shards}
              </span>
            </button>
          }
        />
      )}

      <div
        className={s.page}
        style={
          tutorialMode
            ? { paddingTop: 'calc(92px + env(safe-area-inset-top, 0px))' }
            : undefined
        }
      >
        {tutorialMode && (
          <div className={s.tutoShopHead}>
            <span className={s.tutoShopTitle}>BOUTIQUE PACKS</span>
            <span className={k.shardsChip}>
              <ShardIcon size={12} color="#A8F07A" />
              {pack.shards}
            </span>
          </div>
        )}
        <SectionLabel className={s.label}>FREE</SectionLabel>
        <section aria-label={`Free ${pk.toLowerCase()}`} className={s.free}>
          <MiniCaddy latch rattle={pack.totalFree > 0 && !tutorialMode} />
          <span className={s.freeText}>
            <span className={s.packName}>{pk}</span>
            {pack.totalFree > 0 || nextIn === null ? (
              <LcdChip className={s.readyChip}>
                READY {pack.charges}
                {pack.maxCharges !== null ? `/${pack.maxCharges}` : ''}
                {pack.bonus > 0 ? ` +${pack.bonus}` : ''}
              </LcdChip>
            ) : (
              <LcdChip tone="dim" className={s.readyChip}>
                NEXT {formatLongCountdown(nextIn)}
              </LcdChip>
            )}
          </span>
          <Key
            variant="alu"
            className={s.ejectKey}
            icon={<EjectIcon />}
            disabled={tutorialMode || pack.totalFree <= 0}
            onClick={() => navigate('/open?type=global&mode=auto')}
          >
            OPEN
          </Key>
        </section>

        <SectionLabel className={s.label}>AVEC DES BOBINES</SectionLabel>
        <section aria-label={`Global ${pk.toLowerCase()}`} className={s.global}>
          <span aria-hidden="true" className={s.stack}>
            {STACK.map((r, i) => (
              <span key={i} style={{ background: rarityBg(r) }} />
            ))}
          </span>
          <span className={s.globalText}>
            <span className={s.packName}>GLOBAL {pk}</span>
            <span className={s.globalSub}>All {config.themes.length} archetypes, every rarity.</span>
            {epicIn !== null && <span className={s.pity}>EPIC+ GUARANTEED IN ≤ {epicIn}</span>}
          </span>
          {pack.globalCost !== null && (
            <Key
              variant="navy"
              className={s.priceKey}
              disabled={tutorialMode || !pack.canPayGlobal}
              aria-label={`Buy a global ${pk.toLowerCase()} for ${pack.globalCost} spools`}
              onClick={() => navigate('/open?type=global&mode=shards')}
            >
              <ShardIcon size={12} color="#A8F07A" />
              {pack.globalCost}
            </Key>
          )}
        </section>

        <div data-tuto-target="shop-theme-packs" className={s.themeSection}>
          <SectionRow className={s.labelRow}>
            <SectionLabel>THEME PACKS</SectionLabel>
            <span className={s.labelNote}>
              {tutorialMode ? '1st one free · 1 Epic inside' : 'Fill one compartment faster'}
            </span>
          </SectionRow>
          <div className={s.themes}>
            {themes.map((t) => (
              <button
                key={t.code}
                type="button"
                className={s.theme}
                style={t.tileStyle}
                disabled={!canPayTheme}
                aria-label={
                  tutorialMode
                    ? `Open free ${t.name.toLowerCase()} theme pack with 1 guaranteed Epic`
                    : pack.themeCost !== null
                      ? `Buy a ${t.name.toLowerCase()} theme pack for ${pack.themeCost} spools`
                      : `Buy a ${t.name.toLowerCase()} theme pack`
                }
                onClick={() => {
                  sound.click(1.0);
                  if (tutorialMode && onSelectTutorialTheme) {
                    onSelectTutorialTheme(t.code);
                  } else {
                    navigate(`/open?type=theme:${t.code}&mode=shards`);
                  }
                }}
              >
                <span className={s.themeName}>{t.name}</span>
                {tutorialMode ? (
                  <span className={s.themePriceFree}>
                    {pack.themeCost !== null && <span className={s.themePriceStrike}>{pack.themeCost}</span>}
                    <span>FREE</span>
                  </span>
                ) : (
                  pack.themeCost !== null && (
                    <span className={s.themePrice}>
                      <ShardIcon size={9} />
                      {pack.themeCost}
                    </span>
                  )
                )}
              </button>
            ))}
          </div>
        </div>

        <section aria-label="Fragments de pack" className={s.frags}>
          <div className={s.fragsRow}>
            <span className={s.fragsText}>
              <span className={s.fragsTitle}>FRAGMENTS DE PACK</span>
              {fragNeeded !== null && (
                <span className={s.fragsSub}>
                  {fragNeeded} = 1 free {pk.toLowerCase()}
                </span>
              )}
            </span>
            <span
              role="img"
              aria-label={fragNeeded !== null ? `${fragments} of ${fragNeeded} fragments` : `${fragments} fragments`}
              className={s.fragMeter}
            >
              {fragNeeded !== null &&
                Array.from({ length: fragNeeded }, (_, i) => (
                  <span
                    key={i}
                    className={[i < fragments ? s.fragOn : s.fragOff, i === fragments ? s.fragNext : ''].join(' ')}
                  />
                ))}
              <span className={s.fragCount}>
                {fragments}
                {fragNeeded !== null ? `/${fragNeeded}` : ''}
              </span>
            </span>
          </div>
          {!tutorialMode && fragFull && (
            <Key variant="navy" block onClick={() => navigate('/open?type=global&mode=fragments')}>
              ASSEMBLE A {pk}
            </Key>
          )}
        </section>

        {cosmetics.length > 0 && (
          <section aria-labelledby="shop-skins" className={s.skins}>
            <SectionLabel id="shop-skins" className={s.label}>
              SKINS
            </SectionLabel>
            <ul className={s.skinList}>
              {cosmetics.map((c) => (
                <li key={c.code} className={s.skin}>
                  <span aria-hidden="true" className={s.swatch} style={{ background: c.preview_color }} />
                  <span className={s.skinText}>
                    <span className={s.skinName}>{c.name}</span>
                    <span className={s.skinKind}>{c.category.toUpperCase()}</span>
                  </span>
                  {c.equipped ? (
                    <LcdChip tone="dim">EQUIPPED</LcdChip>
                  ) : c.owned ? (
                    <Key variant="dark" size="sm" className={s.skinKey} disabled={busyCode === c.code} onClick={() => handleCosmetic(c)}>
                      EQUIP
                    </Key>
                  ) : (
                    <Key
                      variant="navy"
                      size="sm"
                      className={s.skinKey}
                      disabled={busyCode === c.code || pack.shards < c.price_shards}
                      aria-label={`Buy ${c.name} for ${c.price_shards} spools`}
                      onClick={() => handleCosmetic(c)}
                    >
                      <ShardIcon size={10} color="#A8F07A" />
                      <span className={s.skinPrice}>{c.price_shards}</span>
                    </Key>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}

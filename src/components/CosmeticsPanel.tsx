import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Crosshair,
  Lock,
  Palette,
  Save,
  Skull,
  Sparkles,
  User,
} from 'lucide-react';
import {
  AVATAR_DEFS,
  MAX_USERNAME_LENGTH,
  getAccountLevelInfo,
  sanitizeAccountProfile,
  sanitizeUsername,
} from '../config/account';
import {
  COLOUR_SETS,
  ENEMY_SPRITE_PACKS,
  EFFECT_PACKS,
  TURRET_SPRITE_PACKS,
  sanitizeEquippedCosmetics,
} from '../config/cosmetics';
import { ENEMY_BY_ID } from '../config/enemies';
import { THEME_LIST } from '../config/themes';
import {
  AvatarId,
  EquippedCosmetics,
  MenuNotificationBucketId,
  SaveData,
  ThemeId,
} from '../config/types';
import { getEffectiveUnlockedAvatars } from '../engine/adminMode';
import { getSharedAudio } from '../engine/audio';
import { getSharedHaptics } from '../engine/haptics';
import {
  getUnseenItemsForBucket,
  hasUnseenInSubGroup,
  isMenuNotificationItemUnseen,
} from '../engine/seenNotifications';
import { AvatarBadge } from './AvatarBadge';
import { EnemyGlyph } from './EnemyGlyph';
import {
  NewItemPill,
  NotificationDot,
  ReadAllNotificationsButton,
} from './NotificationDot';
import { TowerSpriteCanvas } from './TowerSpriteCanvas';
import {
  ClassifiedBeaconBadge,
  ClassifiedIntelPeek,
  triggerRadarFeedback,
} from './WarRoomRadarKit';

export type CosmeticsSubTab = 'themes' | 'turrets' | 'effects' | 'enemies' | 'profile';

interface CosmeticsPanelProps {
  save: SaveData;
  notificationSave?: SaveData;
  activeTheme: ThemeId;
  unlockedThemes: ThemeId[];
  adminMode: boolean;
  isPcHoverClear?: boolean;
  onSelectTheme: (themeId: ThemeId) => void;
  onUpdateCosmetics: (patch: Partial<EquippedCosmetics>) => void;
  onUpdateAccount: (patch: { username?: string; avatarId?: AvatarId }) => void;
  onMarkNotificationSeen?: (
    bucketId: MenuNotificationBucketId,
    itemId: string | readonly string[]
  ) => void;
  onReadAll?: () => void;
  onOpenAccountTab: () => void;
  onNotify: (msg: string, tone: 'info' | 'success' | 'error') => void;
}

const PREVIEW_TURRETS = ['vulcan', 'pyro', 'railgun', 'tesla'] as const;
const PREVIEW_ENEMIES = [
  'shambler',
  'hazmat',
  'armored_brute',
  'riot_shielder',
  'boss_ironclad_ram',
] as const;

/**
 * Dedicated Cosmetics Tab (`v0.10.0-alpha`):
 * Houses Colour Themes (2 default + 10 Sector 1-10 unlocks), Turret Sprite Packs,
 * Effect Packs, Enemy Sprite Packs, and quick Profile customization.
 * Only accessible outside active matches (no mid-session theme/pack switching).
 */
export const CosmeticsPanel: React.FC<CosmeticsPanelProps> = ({
  save,
  notificationSave,
  activeTheme,
  unlockedThemes,
  adminMode,
  isPcHoverClear = false,
  onSelectTheme,
  onUpdateCosmetics,
  onUpdateAccount,
  onMarkNotificationSeen,
  onReadAll,
  onOpenAccountTab,
  onNotify,
}) => {
  const notifSource = notificationSave ?? save;
  const unseenCount = getUnseenItemsForBucket(notifSource, 'cosmetics').length;
  const [subTab, setSubTab] = useState<CosmeticsSubTab>('themes');
  const [peekedThemeId, setPeekedThemeId] = useState<ThemeId | null>(null);
  const equipped = sanitizeEquippedCosmetics(save.cosmetics);
  const account = sanitizeAccountProfile(save.account);
  const [nameDraft, setNameDraft] = useState(account.username);
  const levelInfo = getAccountLevelInfo(account.xp);
  const unlockedThemeSet = new Set<ThemeId>(unlockedThemes);
  const unlockedAvatars = new Set<AvatarId>(
    getEffectiveUnlockedAvatars(save, adminMode)
  );

  const subTabs: { id: CosmeticsSubTab; label: string; icon: React.ReactNode }[] = [
    { id: 'themes', label: 'Themes', icon: <Palette className="w-4 h-4 shrink-0" /> },
    { id: 'turrets', label: 'Turrets', icon: <Crosshair className="w-4 h-4 shrink-0" /> },
    { id: 'effects', label: 'Effects', icon: <Sparkles className="w-4 h-4 shrink-0" /> },
    { id: 'enemies', label: 'Enemies', icon: <Skull className="w-4 h-4 shrink-0" /> },
    { id: 'profile', label: 'Profile', icon: <User className="w-4 h-4 shrink-0" /> },
  ];

  const playTap = () => {
    const audio = getSharedAudio();
    audio.unlockFromGesture();
    audio.playMenuToggle(true);
    getSharedHaptics().uiTap();
  };

  return (
    <div data-testid="cosmetics-panel" className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-2 px-0.5">
        <div>
          <div className="font-mono-num text-[11px] font-bold uppercase tracking-widest text-[var(--sf-text-muted)]">
            Visual Customisation
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-[var(--sf-text)] leading-tight mt-0.5">
            Cosmetics
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-num text-xs font-semibold text-[var(--sf-text-muted)]">
            Zero gameplay stat changes
          </span>
          {onReadAll && (
            <ReadAllNotificationsButton
              unseenCount={unseenCount}
              onReadAll={onReadAll}
              testId="read-all-cosmetics-btn"
            />
          )}
        </div>
      </div>

      {/* Sub-tabs */}
      <div
        role="tablist"
        aria-label="Cosmetics Categories"
        className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
      >
        {subTabs.map((tab) => {
          const active = subTab === tab.id;
          const hasUnseen = hasUnseenInSubGroup(notifSource, 'cosmetics', tab.id);
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`cosmetics-subtab-${tab.id}`}
              onClick={() => {
                const audio = getSharedAudio();
                audio.unlockFromGesture();
                audio.playMenuTab();
                getSharedHaptics().uiTap();
                setSubTab(tab.id);
              }}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[48px] rounded-xl border font-display text-sm font-bold uppercase tracking-wide whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-[var(--sf-accent)] border-[var(--sf-accent)] text-[var(--sf-accent-fg)] shadow-sm'
                  : 'bg-[var(--sf-surface)] border-[var(--sf-border)] text-[var(--sf-text-secondary)] hover:border-[var(--sf-border-strong)]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {hasUnseen && (
                <NotificationDot
                  onAccentFill={active}
                  testId={`cosmetics-subtab-dot-${tab.id}`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* 1. COLOUR THEMES (2 Default + 10 Sector 1-10 Unlocks) */}
      {subTab === 'themes' && (
        <section data-testid="cosmetics-themes-section" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <p className="text-xs text-[var(--sf-text-muted)]">
              2 starter palettes + 1 unique colour theme unlocked by clearing each Sector (1–10).
            </p>
            <span className="font-mono-num text-xs font-bold text-[var(--sf-accent-text)]">
              {unlockedThemes.length} / {THEME_LIST.length} Unlocked
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {THEME_LIST.map((theme) => {
              const unlocked = unlockedThemeSet.has(theme.id);
              const active = activeTheme === theme.id;
              const unseen =
                unlocked &&
                isMenuNotificationItemUnseen(
                  notifSource,
                  'cosmetics',
                  `theme:${theme.id}`
                );
              const unlockHint =
                theme.unlockType === 'default'
                  ? 'Starter Theme'
                  : theme.unlockSectorLabel ?? 'Sector Clear';

              const isPeeked = !unlocked && peekedThemeId === theme.id;

              return (
                <button
                  key={theme.id}
                  type="button"
                  data-testid={`cosmetics-theme-card-${theme.id}`}
                  data-unlocked={unlocked ? 'true' : 'false'}
                  aria-pressed={unlocked ? active : isPeeked}
                  aria-disabled={!unlocked ? 'true' : undefined}
                  onMouseEnter={() => {
                    if (isPcHoverClear && unseen) {
                      onMarkNotificationSeen?.('cosmetics', `theme:${theme.id}`);
                    }
                  }}
                  onClick={() => {
                    if (!unlocked) {
                      triggerRadarFeedback();
                      setPeekedThemeId((prev) => (prev === theme.id ? null : theme.id));
                      return;
                    }
                    playTap();
                    onMarkNotificationSeen?.('cosmetics', `theme:${theme.id}`);
                    onSelectTheme(theme.id);
                  }}
                  className={`flex flex-col justify-between gap-2.5 p-3.5 rounded-xl border text-left transition-all min-h-[120px] ${
                    !unlocked
                      ? isPeeked
                        ? 'bg-[var(--sf-surface-2)] border-[var(--sf-accent)] cursor-pointer'
                        : 'bg-[var(--sf-surface-2)]/60 border-[var(--sf-border)] hover:border-[var(--sf-accent-border)] opacity-85 cursor-pointer'
                      : active
                        ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)] ring-1 ring-[var(--sf-accent)]'
                        : unseen
                          ? 'bg-[var(--sf-surface)] border-[var(--sf-accent)]'
                          : 'bg-[var(--sf-surface)] border-[var(--sf-border-strong)] hover:border-[var(--sf-accent-border)]'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base font-bold text-[var(--sf-text)] truncate">
                        {theme.name}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {unseen && (
                          <NewItemPill testId={`cosmetics-theme-unseen-${theme.id}`} />
                        )}
                        {!unlocked ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[var(--sf-text-dim)] font-mono-num text-[10px] font-bold uppercase shrink-0">
                            <Lock className="w-3 h-3" />
                            Locked
                          </span>
                        ) : active ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] font-mono-num text-[10px] font-extrabold uppercase shrink-0">
                            <Check className="w-3 h-3 stroke-[2.8]" />
                            Active
                          </span>
                        ) : (
                          <span className="text-[11px] font-mono-num font-bold text-[var(--sf-accent-text)] shrink-0">
                            Equip
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {theme.swatches.map((hex, i) => (
                        <span
                          key={i}
                          className={`h-4 flex-1 rounded border border-[var(--sf-border-strong)] ${
                            unlocked ? '' : 'grayscale opacity-70'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>

                    {!unlocked ? (
                      <div className="space-y-1.5">
                        <ClassifiedBeaconBadge active={isPeeked} />
                        {isPeeked ? (
                          <ClassifiedIntelPeek
                            testId={`cosmetics-theme-intel-${theme.id}`}
                            tag="CLASSIFIED · THEME"
                            subtitle={unlockHint}
                            title={theme.name}
                            detail={`${theme.shortDesc} Unlock condition: ${unlockHint}.`}
                            triggerKey={`theme:${theme.id}`}
                          />
                        ) : (
                          <p className="text-xs text-[var(--sf-text-secondary)] leading-snug">
                            {theme.shortDesc}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-[var(--sf-text-secondary)] leading-snug">
                        {theme.shortDesc}
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-[var(--sf-border)] flex items-center justify-between gap-2 text-[11px] font-mono-num">
                    <span
                      className={
                        unlocked
                          ? 'text-[var(--sf-bio-text)] font-semibold'
                          : 'text-[var(--sf-text-muted)] font-semibold'
                      }
                    >
                      {unlocked
                        ? theme.unlockType === 'default'
                          ? 'Unlocked · Default'
                          : adminMode
                            ? `${unlockHint} · Admin`
                            : `Unlocked · ${unlockHint}`
                        : `Unlock: ${unlockHint}`}
                    </span>
                    {theme.isLight && (
                      <span className="px-1.5 py-0.2 rounded bg-[var(--sf-surface-3)] border border-[var(--sf-border)] text-[10px] font-bold text-[var(--sf-text-secondary)]">
                        Light
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. TURRET SPRITE PACKS & COLOUR SETS */}
      {subTab === 'turrets' && (
        <section data-testid="cosmetics-turrets-section" className="space-y-5">
          <div className="space-y-2.5">
            <div className="px-0.5">
              <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[var(--sf-text)]">
                2.5D Turret Sprite Packs
              </h3>
              <p className="text-xs text-[var(--sf-text-muted)]">
                Swap articulated turret hull geometry across the battlefield, build bar, Armory, and previews.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {TURRET_SPRITE_PACKS.map((pack) => {
                const active = equipped.turretPack === pack.id;
                const unseen = isMenuNotificationItemUnseen(
                  notifSource,
                  'cosmetics',
                  `turret_pack:${pack.id}`
                );
                return (
                  <button
                    key={pack.id}
                    type="button"
                    data-testid={`cosmetics-turret-pack-${pack.id}`}
                    aria-pressed={active}
                    onMouseEnter={() => {
                      if (isPcHoverClear && unseen) {
                        onMarkNotificationSeen?.('cosmetics', `turret_pack:${pack.id}`);
                      }
                    }}
                    onClick={() => {
                      playTap();
                      onMarkNotificationSeen?.('cosmetics', `turret_pack:${pack.id}`);
                      onUpdateCosmetics({ turretPack: pack.id });
                    }}
                    className={`flex flex-col gap-3 p-4 rounded-2xl border text-left transition-all min-h-[140px] ${
                      active
                        ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)] ring-1 ring-[var(--sf-accent)]'
                        : unseen
                          ? 'bg-[var(--sf-surface)] border-[var(--sf-accent)]'
                          : 'bg-[var(--sf-surface)] border-[var(--sf-border-strong)] hover:border-[var(--sf-accent-border)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-display text-lg font-extrabold text-[var(--sf-text)]">
                          {pack.name}
                        </div>
                        <div className="text-xs text-[var(--sf-text-muted)]">
                          {pack.shortDesc}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {unseen && <NewItemPill />}
                        {active ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] font-mono-num text-[11px] font-extrabold uppercase shrink-0">
                            <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                            Active
                          </span>
                        ) : (
                          <span className="text-xs font-mono-num font-bold text-[var(--sf-accent-text)] shrink-0">
                            Equip
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Live Canvas preview row using the shared turret renderer */}
                    <div className="flex items-center justify-around gap-2 p-2.5 rounded-xl bg-[var(--sf-surface-2)] border border-[var(--sf-border)]">
                      {PREVIEW_TURRETS.map((tid) => (
                        <TowerSpriteCanvas
                          key={tid}
                          towerId={tid}
                          tier={2}
                          size={44}
                          spritePackId={pack.id}
                          themeId={activeTheme}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Starter Pluggable Colour Sets */}
          <div data-testid="cosmetics-colour-sets-section" className="space-y-2.5">
            <div className="px-0.5">
              <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[var(--sf-text)]">
                Turret &amp; Trap Colour Sets
              </h3>
              <p className="text-xs text-[var(--sf-text-muted)]">
                Recolours baseplates, armor plating, emissive trim, and 2.5D trap housings independently of hull geometry.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {COLOUR_SETS.map((cSet) => {
                const active = equipped.colourSet === cSet.id;
                const unseen = isMenuNotificationItemUnseen(
                  notifSource,
                  'cosmetics',
                  `colour_set:${cSet.id}`
                );
                return (
                  <button
                    key={cSet.id}
                    type="button"
                    data-testid={`cosmetics-colour-set-${cSet.id}`}
                    aria-pressed={active}
                    onMouseEnter={() => {
                      if (isPcHoverClear && unseen) {
                        onMarkNotificationSeen?.('cosmetics', `colour_set:${cSet.id}`);
                      }
                    }}
                    onClick={() => {
                      playTap();
                      onMarkNotificationSeen?.('cosmetics', `colour_set:${cSet.id}`);
                      onUpdateCosmetics({ colourSet: cSet.id });
                    }}
                    className={`flex flex-col gap-2.5 p-3.5 rounded-2xl border text-left transition-all min-h-[136px] ${
                      active
                        ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)] ring-1 ring-[var(--sf-accent)]'
                        : unseen
                          ? 'bg-[var(--sf-surface)] border-[var(--sf-accent)]'
                          : 'bg-[var(--sf-surface)] border-[var(--sf-border-strong)] hover:border-[var(--sf-accent-border)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-display text-base font-extrabold text-[var(--sf-text)] leading-tight">
                          {cSet.name}
                        </div>
                        <div className="text-xs text-[var(--sf-text-muted)] mt-0.5 leading-snug">
                          {cSet.shortDesc}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {unseen && <NewItemPill />}
                        {active ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] font-mono-num text-[10px] font-extrabold uppercase shrink-0">
                            <Check className="w-3 h-3 stroke-[2.8]" />
                            Active
                          </span>
                        ) : (
                          <span className="text-[11px] font-mono-num font-bold text-[var(--sf-accent-text)] shrink-0">
                            Equip
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {cSet.swatches.map((hex, idx) => (
                        <span
                          key={idx}
                          className="h-2.5 flex-1 rounded-sm border border-[var(--sf-border-strong)]"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>

                    <div className="flex items-center justify-around gap-2 p-2 rounded-xl bg-[var(--sf-surface-2)] border border-[var(--sf-border)]">
                      {PREVIEW_TURRETS.map((tid) => (
                        <TowerSpriteCanvas
                          key={tid}
                          towerId={tid}
                          tier={2}
                          size={38}
                          colourSetId={cSet.id}
                          themeId={activeTheme}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 3. EFFECT PACKS / EFFECT SETS (Flames, Burn, Explosions, Beams, Casings, Steam) */}
      {subTab === 'effects' && (
        <section data-testid="cosmetics-effects-section" className="space-y-3">
          <p className="text-xs text-[var(--sf-text-muted)] px-0.5">
            Changes muzzle flashes, tracers, Railgun beams, Pyro fire cones, blast rings, ejected shell casings &amp; heat-vent steam.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {EFFECT_PACKS.map((pack) => {
              const active = equipped.effectPack === pack.id;
              const unseen = isMenuNotificationItemUnseen(
                notifSource,
                'cosmetics',
                `effect_pack:${pack.id}`
              );
              return (
                <button
                  key={pack.id}
                  type="button"
                  data-testid={`cosmetics-effect-pack-${pack.id}`}
                  aria-pressed={active}
                  onMouseEnter={() => {
                    if (isPcHoverClear && unseen) {
                      onMarkNotificationSeen?.('cosmetics', `effect_pack:${pack.id}`);
                    }
                  }}
                  onClick={() => {
                    playTap();
                    onMarkNotificationSeen?.('cosmetics', `effect_pack:${pack.id}`);
                    onUpdateCosmetics({ effectPack: pack.id });
                  }}
                  className={`flex flex-col justify-between gap-3 p-4 rounded-2xl border text-left transition-all min-h-[150px] ${
                    active
                      ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)] ring-1 ring-[var(--sf-accent)]'
                      : unseen
                        ? 'bg-[var(--sf-surface)] border-[var(--sf-accent)]'
                        : 'bg-[var(--sf-surface)] border-[var(--sf-border-strong)] hover:border-[var(--sf-accent-border)]'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-lg font-extrabold text-[var(--sf-text)] leading-tight">
                        {pack.name}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {unseen && <NewItemPill />}
                        {active ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] font-mono-num text-[10px] font-extrabold uppercase shrink-0">
                            <Check className="w-3 h-3 stroke-[2.8]" />
                            Active
                          </span>
                        ) : (
                          <span className="text-[11px] font-mono-num font-bold text-[var(--sf-accent-text)] shrink-0">
                            Equip
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Theme-aware Visual FX Swatch Preview (Flame Cone + Tracer + Blast Ring) */}
                    <div className="rounded-xl p-2.5 border border-[var(--sf-border)] bg-[var(--sf-canvas-bg)] flex items-center justify-between gap-2">
                      <svg viewBox="0 0 120 36" className="w-full h-9" aria-hidden="true">
                        {/* Flame cone preview */}
                        <polygon
                          points="8,18 46,6 46,30"
                          fill={`rgba(${pack.flameConeStops[1]}, 0.72)`}
                        />
                        <polygon
                          points="8,18 32,12 32,24"
                          fill={`rgba(${pack.flameConeStops[0]}, 0.9)`}
                        />
                        {/* Tracer beam preview */}
                        <line
                          x1="50"
                          y1="12"
                          x2="86"
                          y2="12"
                          stroke={pack.railOuter}
                          strokeWidth="4"
                          strokeLinecap="round"
                        />
                        <line
                          x1="50"
                          y1="12"
                          x2="86"
                          y2="12"
                          stroke={pack.railCore}
                          strokeWidth="1.6"
                          strokeLinecap="round"
                        />
                        <line
                          x1="54"
                          y1="25"
                          x2="78"
                          y2="25"
                          stroke={pack.vulcanTracer}
                          strokeWidth="2.8"
                          strokeLinecap="round"
                        />
                        {/* Explosion ring preview */}
                        <circle
                          cx="103"
                          cy="18"
                          r="11"
                          fill="none"
                          stroke={pack.particlePalette[2]}
                          strokeWidth="2.5"
                        />
                        {pack.explosionRingStyle === 'double' && (
                          <circle
                            cx="103"
                            cy="18"
                            r="6.5"
                            fill="none"
                            stroke={pack.particlePalette[0]}
                            strokeWidth="1.6"
                          />
                        )}
                        {pack.explosionRingStyle === 'spiky' && (
                          <path
                            d="M103 3 V9 M103 27 V33 M88 18 H94 M112 18 H118"
                            stroke={pack.particlePalette[0]}
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                        )}
                      </svg>
                    </div>

                    <p className="text-xs text-[var(--sf-text-secondary)] leading-snug">
                      {pack.shortDesc}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {pack.swatches.map((hex, i) => (
                      <span
                        key={i}
                        className="h-3 flex-1 rounded-sm border border-[var(--sf-border-strong)]"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. ENEMY SPRITE PACKS */}
      {subTab === 'enemies' && (
        <section data-testid="cosmetics-enemies-section" className="space-y-3">
          <p className="text-xs text-[var(--sf-text-muted)] px-0.5">
            Visibly recolours and restyles enemy units and bosses on the battlefield and in previews.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ENEMY_SPRITE_PACKS.map((pack) => {
              const active = equipped.enemyPack === pack.id;
              const unseen = isMenuNotificationItemUnseen(
                notifSource,
                'cosmetics',
                `enemy_pack:${pack.id}`
              );
              return (
                <button
                  key={pack.id}
                  type="button"
                  data-testid={`cosmetics-enemy-pack-${pack.id}`}
                  aria-pressed={active}
                  onMouseEnter={() => {
                    if (isPcHoverClear && unseen) {
                      onMarkNotificationSeen?.('cosmetics', `enemy_pack:${pack.id}`);
                    }
                  }}
                  onClick={() => {
                    playTap();
                    onMarkNotificationSeen?.('cosmetics', `enemy_pack:${pack.id}`);
                    onUpdateCosmetics({ enemyPack: pack.id });
                  }}
                  className={`flex flex-col gap-3 p-4 rounded-2xl border text-left transition-all min-h-[140px] ${
                    active
                      ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)] ring-1 ring-[var(--sf-accent)]'
                      : unseen
                        ? 'bg-[var(--sf-surface)] border-[var(--sf-accent)]'
                        : 'bg-[var(--sf-surface)] border-[var(--sf-border-strong)] hover:border-[var(--sf-accent-border)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-display text-lg font-extrabold text-[var(--sf-text)]">
                        {pack.name}
                      </div>
                      <div className="text-xs text-[var(--sf-text-muted)]">
                        {pack.shortDesc}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {unseen && <NewItemPill />}
                      {active ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--sf-accent)] text-[var(--sf-accent-fg)] font-mono-num text-[11px] font-extrabold uppercase shrink-0">
                          <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                          Active
                        </span>
                      ) : (
                        <span className="text-xs font-mono-num font-bold text-[var(--sf-accent-text)] shrink-0">
                          Equip
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Live EnemyGlyph preview row */}
                  <div className="flex items-center justify-around gap-1.5 p-2.5 rounded-xl bg-[var(--sf-surface-2)] border border-[var(--sf-border)]">
                    {PREVIEW_ENEMIES.map((eid) => {
                      const def = ENEMY_BY_ID[eid];
                      if (!def) return null;
                      return (
                        <EnemyGlyph
                          key={eid}
                          shape={def.shape}
                          color={def.color}
                          enemyId={def.id}
                          enemyPackId={pack.id}
                          className="w-9 h-9"
                        />
                      );
                    })}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 5. QUICK PROFILE (Gamer Picture & Username) */}
      {subTab === 'profile' && (
        <section
          data-testid="cosmetics-profile-section"
          className="rounded-2xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <AvatarBadge avatarId={account.avatarId} size={56} />
              <div className="min-w-0">
                <div className="font-display text-xl font-extrabold text-[var(--sf-text)] truncate">
                  {account.username}
                  <span className="font-mono-num text-sm font-bold text-[var(--sf-accent-text)] ml-1">
                    #{account.discriminator}
                  </span>
                </div>
                <div className="text-xs text-[var(--sf-text-muted)]">
                  Lv {levelInfo.level} · {levelInfo.title}
                </div>
              </div>
            </div>

            <button
              type="button"
              data-testid="cosmetics-open-account-btn"
              onClick={() => {
                playTap();
                onOpenAccountTab();
              }}
              className="inline-flex items-center gap-1.5 px-4 min-h-[48px] rounded-xl bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-xs font-bold uppercase tracking-wider text-[var(--sf-text)]"
            >
              <span>Full Account &amp; Sync</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              maxLength={MAX_USERNAME_LENGTH}
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              aria-label="Quick edit username"
              className="flex-1 min-h-[48px] px-3.5 rounded-xl bg-[var(--sf-surface-2)] border border-[var(--sf-border-strong)] text-sm font-semibold text-[var(--sf-text)] focus:outline-none focus:border-[var(--sf-accent)]"
            />
            <button
              type="button"
              onClick={() => {
                const cleaned = sanitizeUsername(nameDraft);
                setNameDraft(cleaned);
                playTap();
                onUpdateAccount({ username: cleaned });
                onNotify(`Username updated to ${cleaned}#${account.discriminator}`, 'success');
              }}
              className="inline-flex items-center justify-center gap-2 px-5 min-h-[48px] rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] font-display text-base font-extrabold uppercase tracking-wider shrink-0"
            >
              <Save className="w-4 h-4" />
              Save
            </button>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-8 gap-2">
            {AVATAR_DEFS.map((avatar) => {
              const unlocked = unlockedAvatars.has(avatar.id);
              const active = account.avatarId === avatar.id;
              const unseen =
                unlocked &&
                isMenuNotificationItemUnseen(
                  notifSource,
                  'cosmetics',
                  `avatar:${avatar.id}`
                );
              return (
                <button
                  key={avatar.id}
                  type="button"
                  data-testid={`cosmetics-avatar-option-${avatar.id}`}
                  title={unlocked ? avatar.name : `Locked · ${avatar.unlockLabel}`}
                  onMouseEnter={() => {
                    if (isPcHoverClear && unseen) {
                      onMarkNotificationSeen?.('cosmetics', `avatar:${avatar.id}`);
                    }
                  }}
                  onClick={() => {
                    if (!unlocked) {
                      onNotify(`Locked — ${avatar.unlockLabel}`, 'info');
                      return;
                    }
                    playTap();
                    onMarkNotificationSeen?.('cosmetics', `avatar:${avatar.id}`);
                    onMarkNotificationSeen?.('account', `avatar:${avatar.id}`);
                    onUpdateAccount({ avatarId: avatar.id });
                  }}
                  className={`relative p-1 rounded-xl border flex items-center justify-center min-h-[48px] transition-all ${
                    active
                      ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)] ring-1 ring-[var(--sf-accent)]'
                      : unseen
                        ? 'bg-[var(--sf-surface-2)] border-[var(--sf-accent)]'
                        : 'bg-[var(--sf-surface-2)] border-[var(--sf-border)] hover:border-[var(--sf-border-strong)]'
                  }`}
                >
                  <AvatarBadge avatarId={avatar.id} size={38} locked={!unlocked} />
                  {unseen && (
                    <NotificationDot className="absolute -top-1 -right-1" />
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};

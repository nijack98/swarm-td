import React, { useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  HardDrive,
  Lock,
  Save,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  AVATAR_DEFS,
  MAX_USERNAME_LENGTH,
  formatPlayerTag,
  getAccountLevelInfo,
  sanitizeAccountProfile,
  sanitizeUsername,
} from '../config/account';
import {
  AvatarId,
  CloudAuthProviderId,
  MenuNotificationBucketId,
  SaveData,
} from '../config/types';
import { getEffectiveUnlockedAvatars } from '../engine/adminMode';
import { getSharedAudio } from '../engine/audio';
import { getCloudSaveManager } from '../engine/cloudSave';
import { getSharedHaptics } from '../engine/haptics';
import {
  getUnseenItemsForBucket,
  isMenuNotificationItemUnseen,
} from '../engine/seenNotifications';
import { AvatarBadge } from './AvatarBadge';
import { NewItemPill, ReadAllNotificationsButton } from './NotificationDot';

interface AccountPanelProps {
  save: SaveData;
  notificationSave?: SaveData;
  adminMode: boolean;
  isPcHoverClear?: boolean;
  onUpdateAccount: (patch: { username?: string; avatarId?: AvatarId }) => void;
  onMarkNotificationSeen?: (
    bucketId: MenuNotificationBucketId,
    itemId: string | readonly string[]
  ) => void;
  onReadAll?: () => void;
  onNotify: (msg: string, tone: 'info' | 'success' | 'error') => void;
}

/**
 * Dedicated Account page (`v0.10.0-alpha`):
 * - Custom Username + persistent unique #ID tag
 * - 10 default Gamer Pictures + 6 unlockable challenge/level slots
 * - 100% cosmetic XP bar & rank level (zero gameplay stat bonuses)
 * - Local-First Cloud Save framework ready for Google & Apple / iCloud
 */
export const AccountPanel: React.FC<AccountPanelProps> = ({
  save,
  notificationSave,
  adminMode,
  isPcHoverClear = false,
  onUpdateAccount,
  onMarkNotificationSeen,
  onReadAll,
  onNotify,
}) => {
  const notifSource = notificationSave ?? save;
  const unseenCount = getUnseenItemsForBucket(notifSource, 'account').length;
  const account = sanitizeAccountProfile(save.account);
  const [nameDraft, setNameDraft] = useState(account.username);
  const [copiedId, setCopiedId] = useState(false);
  const [syncingLocal, setSyncingLocal] = useState(false);

  const levelInfo = getAccountLevelInfo(account.xp);
  const unlockedAvatars = new Set<AvatarId>(
    getEffectiveUnlockedAvatars(save, adminMode)
  );
  const playerTag = formatPlayerTag(account);
  const cloudManager = getCloudSaveManager();
  const providers = cloudManager.listProviderMeta();

  const handleSaveName = () => {
    const cleaned = sanitizeUsername(nameDraft);
    setNameDraft(cleaned);
    getSharedAudio().playMenuToggle(true);
    getSharedHaptics().uiTap();
    onUpdateAccount({ username: cleaned });
    onNotify(`Username updated to ${cleaned}#${account.discriminator}`, 'success');
  };

  const handleCopyTag = async () => {
    getSharedAudio().playMenuToggle(true);
    getSharedHaptics().uiTap();
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(playerTag);
      }
      setCopiedId(true);
      onNotify(`Copied ${playerTag}`, 'success');
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      onNotify(`Player ID: ${playerTag}`, 'info');
    }
  };

  const handleSelectAvatar = (avatarId: AvatarId) => {
    if (!unlockedAvatars.has(avatarId)) {
      const meta = AVATAR_DEFS.find((a) => a.id === avatarId);
      onNotify(`Locked — ${meta?.unlockLabel ?? 'Complete challenge'} to unlock.`, 'info');
      return;
    }
    getSharedAudio().playMenuToggle(true);
    getSharedHaptics().uiTap();
    onMarkNotificationSeen?.('account', `avatar:${avatarId}`);
    onMarkNotificationSeen?.('cosmetics', `avatar:${avatarId}`);
    onUpdateAccount({ avatarId });
  };

  const rankItemId = `rank:lv_${levelInfo.level}`;
  const isRankUnseen = isMenuNotificationItemUnseen(
    notifSource,
    'account',
    rankItemId
  );

  const handleProviderClick = async (providerId: CloudAuthProviderId) => {
    getSharedAudio().playMenuTab();
    getSharedHaptics().uiTap();
    if (providerId === 'local') {
      setSyncingLocal(true);
      const res = await cloudManager.syncNow(save);
      setSyncingLocal(false);
      onNotify(res.message, res.ok ? 'success' : 'info');
      return;
    }
    const res = await cloudManager.requestSignIn(providerId);
    onNotify(res.message, 'info');
  };

  const lastSavedText = account.lastLocalSaveIso
    ? new Date(account.lastLocalSaveIso).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Saved automatically on this device';

  return (
    <div data-testid="account-panel" className="space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-2 px-0.5">
        <div>
          <div className="font-mono-num text-[11px] font-bold uppercase tracking-widest text-[var(--sf-text-muted)]">
            Profile &amp; Local Sync
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-[var(--sf-text)] leading-tight mt-0.5">
            Account
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--sf-surface-2)] border border-[var(--sf-border)] font-mono-num text-[11px] font-bold text-[var(--sf-secondary-text)]">
            <Sparkles className="w-3.5 h-3.5" />
            100% Cosmetic Profile
          </span>
          {onReadAll && (
            <ReadAllNotificationsButton
              unseenCount={unseenCount}
              onReadAll={onReadAll}
              testId="read-all-account-btn"
            />
          )}
        </div>
      </div>

      {/* 1. Profile Identity & Cosmetic XP Card */}
      <section
        data-testid="account-rank-card"
        onMouseEnter={() => {
          if (isPcHoverClear && isRankUnseen) {
            onMarkNotificationSeen?.('account', rankItemId);
          }
        }}
        className="rounded-2xl border border-[var(--sf-border-strong)] bg-[var(--sf-surface)] p-4 sm:p-5 space-y-4 shadow-sm"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <AvatarBadge avatarId={account.avatarId} size={76} className="shadow-md" />
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                data-testid="account-player-tag"
                className="font-display text-2xl font-extrabold text-[var(--sf-text)] leading-none truncate"
              >
                {account.username}
                <span className="font-mono-num text-base font-bold text-[var(--sf-accent-text)] ml-1">
                  #{account.discriminator}
                </span>
              </span>
              <button
                type="button"
                data-testid="account-copy-id-btn"
                onClick={handleCopyTag}
                className="inline-flex items-center gap-1.5 px-3 rounded-lg bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-xs font-mono-num font-bold text-[var(--sf-text-secondary)] min-h-[48px] sm:min-h-[36px]"
              >
                {copiedId ? (
                  <Check className="w-3.5 h-3.5 text-[var(--sf-success-text)]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedId ? 'Copied' : 'Copy ID'}</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                data-testid="account-level-badge"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--sf-accent-soft)] border border-[var(--sf-accent-border)] font-mono-num font-extrabold text-[var(--sf-accent-text)]"
              >
                Lv {levelInfo.level}
              </span>
              <span className="font-semibold text-[var(--sf-text-secondary)]">
                {levelInfo.title}
              </span>
              <span className="text-[var(--sf-text-dim)]">·</span>
              <span className="font-mono-num text-[var(--sf-text-muted)]">
                {levelInfo.totalXp.toLocaleString()} Total XP
              </span>
              {isRankUnseen && (
                <button
                  type="button"
                  data-testid="account-new-rank-btn"
                  onMouseEnter={() => {
                    if (isPcHoverClear) {
                      onMarkNotificationSeen?.('account', rankItemId);
                    }
                  }}
                  onClick={() => {
                    getSharedAudio().playMenuToggle(true);
                    getSharedHaptics().uiTap();
                    onMarkNotificationSeen?.('account', rankItemId);
                  }}
                  className="inline-flex items-center min-h-[48px] sm:min-h-[32px] px-1"
                >
                  <NewItemPill label={`Rank · Lv ${levelInfo.level}`} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Cosmetic XP Progress Bar */}
        <div className="space-y-1.5 pt-2 border-t border-[var(--sf-border)]">
          <div className="flex items-center justify-between gap-2 text-xs font-mono-num">
            <span className="font-bold text-[var(--sf-text-secondary)]">
              Level {levelInfo.level} → {levelInfo.level + 1}
            </span>
            <span
              data-testid="account-xp-readout"
              className="font-bold text-[var(--sf-accent-text)]"
            >
              {levelInfo.currentLevelXp.toLocaleString()} /{' '}
              {levelInfo.nextLevelXp.toLocaleString()} XP ({levelInfo.progressPct}%)
            </span>
          </div>
          <div className="h-3 w-full rounded-full bg-[var(--sf-surface-3)] border border-[var(--sf-border)] overflow-hidden">
            <div
              data-testid="account-xp-bar"
              style={{ width: `${Math.max(2, levelInfo.progressPct)}%` }}
              className="h-full rounded-full bg-[var(--sf-accent)] transition-all duration-300"
            />
          </div>
          <p className="text-xs text-[var(--sf-text-muted)]">
            Earn XP by completing waves, sectors, and challenges. Levels are{' '}
            <strong className="text-[var(--sf-text-secondary)]">100% cosmetic</strong>{' '}
            — zero combat stat bonuses.
          </p>
        </div>

        {/* Username Editor */}
        <div className="pt-2 border-t border-[var(--sf-border)] space-y-2">
          <label
            htmlFor="account-username-input"
            className="block text-xs font-bold uppercase tracking-wider text-[var(--sf-text-secondary)]"
          >
            Display Username
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="account-username-input"
              data-testid="account-username-input"
              type="text"
              maxLength={MAX_USERNAME_LENGTH}
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveName();
              }}
              placeholder="Enter commander name"
              className="flex-1 min-h-[48px] px-3.5 rounded-xl bg-[var(--sf-surface-2)] border border-[var(--sf-border-strong)] text-sm font-semibold text-[var(--sf-text)] placeholder:text-[var(--sf-text-dim)] focus:outline-none focus:border-[var(--sf-accent)]"
            />
            <button
              type="button"
              data-testid="account-save-name-btn"
              onClick={handleSaveName}
              className="inline-flex items-center justify-center gap-2 px-5 min-h-[48px] rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] font-display text-base font-extrabold uppercase tracking-wider shrink-0"
            >
              <Save className="w-4 h-4" />
              Save Name
            </button>
          </div>
          <p className="text-[11px] text-[var(--sf-text-muted)]">
            Your unique tag <span className="font-mono-num font-bold">#{account.discriminator}</span> stays linked to your profile automatically.
          </p>
        </div>
      </section>

      {/* 2. Gamer Picture Picker (10 Default + 6 Unlockable) */}
      <section className="rounded-2xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-[var(--sf-accent-text)]" />
            <h2 className="font-display text-lg font-bold uppercase tracking-wide text-[var(--sf-text)]">
              Gamer Picture
            </h2>
          </div>
          <span className="font-mono-num text-xs font-semibold text-[var(--sf-text-muted)]">
            {unlockedAvatars.size} / {AVATAR_DEFS.length} Unlocked
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {AVATAR_DEFS.map((avatar) => {
            const unlocked = unlockedAvatars.has(avatar.id);
            const active = account.avatarId === avatar.id;
            const unseen =
              unlocked &&
              isMenuNotificationItemUnseen(
                notifSource,
                'account',
                `avatar:${avatar.id}`
              );
            return (
              <button
                key={avatar.id}
                type="button"
                data-testid={`avatar-option-${avatar.id}`}
                data-unlocked={unlocked ? 'true' : 'false'}
                aria-pressed={active}
                onMouseEnter={() => {
                  if (isPcHoverClear && unseen) {
                    onMarkNotificationSeen?.('account', `avatar:${avatar.id}`);
                  }
                }}
                onClick={() => handleSelectAvatar(avatar.id)}
                className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all min-h-[64px] ${
                  !unlocked
                    ? 'bg-[var(--sf-surface-2)]/65 border-[var(--sf-border)] opacity-75'
                    : active
                      ? 'bg-[var(--sf-accent-soft)] border-[var(--sf-accent)] ring-1 ring-[var(--sf-accent)]'
                      : unseen
                        ? 'bg-[var(--sf-surface-2)] border-[var(--sf-accent-border)]'
                        : 'bg-[var(--sf-surface-2)] border-[var(--sf-border)] hover:border-[var(--sf-border-strong)]'
                }`}
              >
                <AvatarBadge avatarId={avatar.id} size={44} locked={!unlocked} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-display text-sm font-bold text-[var(--sf-text)] truncate">
                      {avatar.name}
                    </span>
                    {unseen ? (
                      <NewItemPill testId={`account-avatar-unseen-${avatar.id}`} />
                    ) : active ? (
                      <Check className="w-3.5 h-3.5 text-[var(--sf-accent-text)] shrink-0" />
                    ) : !unlocked ? (
                      <Lock className="w-3 h-3 text-[var(--sf-text-dim)] shrink-0" />
                    ) : null}
                  </div>
                  <div className="text-[11px] text-[var(--sf-text-muted)] leading-tight truncate">
                    {unlocked
                      ? avatar.unlockType === 'default'
                        ? 'Starter'
                        : adminMode
                          ? `${avatar.unlockLabel} · Admin`
                          : 'Unlocked'
                      : avatar.unlockLabel}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Cloud Save & Sign-In Framework (Local Profile Mode Active) */}
      <section className="rounded-2xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-[var(--sf-secondary-text)]" />
            <h2 className="font-display text-lg font-bold uppercase tracking-wide text-[var(--sf-text)]">
              Cloud Save &amp; Sign-In
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-[var(--sf-success-soft)] border border-[var(--sf-success-border)] font-mono-num text-[11px] font-bold text-[var(--sf-success-text)]">
            <ShieldCheck className="w-3.5 h-3.5" />
            Local Profile Mode
          </span>
        </div>

        <p className="text-xs text-[var(--sf-text-muted)] leading-relaxed">
          Your username, XP, unlocks, and cosmetics are safely saved on this device right now. Sign-in providers below are wired and ready for future cloud sync.
        </p>

        <div className="space-y-2.5">
          {providers.map((provider) => {
            const isLocal = provider.id === 'local';
            return (
              <div
                key={provider.id}
                data-testid={`cloud-provider-${provider.id}`}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border ${
                  isLocal
                    ? 'bg-[var(--sf-success-soft)]/50 border-[var(--sf-success-border)]'
                    : 'bg-[var(--sf-surface-2)] border-[var(--sf-border)]'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {isLocal ? (
                    <HardDrive className="w-5 h-5 text-[var(--sf-success-text)] shrink-0 mt-0.5" />
                  ) : (
                    <Cloud className="w-5 h-5 text-[var(--sf-text-muted)] shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="font-display text-base font-bold text-[var(--sf-text)]">
                      {provider.label}
                    </div>
                    <div className="text-xs text-[var(--sf-text-muted)] leading-snug">
                      {isLocal
                        ? `${provider.description} Last saved: ${lastSavedText}`
                        : provider.description}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid={`cloud-provider-btn-${provider.id}`}
                  disabled={syncingLocal && isLocal}
                  onClick={() => handleProviderClick(provider.id)}
                  className={`inline-flex items-center justify-center gap-1.5 px-4 min-h-[48px] rounded-xl text-xs font-bold uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors border ${
                    isLocal
                      ? 'bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-success-border)] text-[var(--sf-success-text)]'
                      : 'bg-[var(--sf-surface)] hover:bg-[var(--sf-surface-hover)] border-[var(--sf-border-strong)] text-[var(--sf-text-secondary)]'
                  }`}
                >
                  {isLocal
                    ? syncingLocal
                      ? 'Saving…'
                      : 'Save Snapshot'
                    : 'Cloud Sync — Connect Later'}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

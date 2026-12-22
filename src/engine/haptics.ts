/**
 * Safe, throttled tactile Haptic Feedback / Vibration controller (`v0.9.7-alpha`).
 *
 * - Wraps `navigator.vibrate?.(pattern)` in try/catch so unsupported browsers
 *   (iOS Safari, desktop browsers, headless test runners) silently no-op.
 * - Enforces per-channel cooldowns so dense 5x-speed waves never lock up a phone's
 *   vibration motor or produce continuous buzzing.
 */

export type HapticPattern = number | number[];

export type HapticChannel =
  | 'uiTap'
  | 'deploy'
  | 'place'
  | 'upgradeConfirm'
  | 'synergyBurst'
  | 'bossKill'
  | 'leak';

export const HAPTIC_PATTERNS: Record<HapticChannel, HapticPattern> = {
  /** Tiny sharp tap for menu tab switches, toggles, pills, and Armory buys. */
  uiTap: 10,
  /** Punchy lock-in confirmation pulse for the DEPLOY button. */
  deploy: [15, 25, 15],
  /** Crisp snap on turret or barricade placement. */
  place: 12,
  /** Firm lock-in on 2-stage tower upgrade confirmation. */
  upgradeConfirm: 18,
  /** Subtle thump on Thermal Detonation / Cryo Shatter (heavily throttled). */
  synergyBurst: 15,
  /** Distinct victory burst when a Boss is eliminated. */
  bossKill: [20, 30, 35],
  /** Short double-warn pulse when enemies leak into the base core. */
  leak: [25, 30, 25],
};

export const HAPTIC_COOLDOWNS_MS: Record<HapticChannel, number> = {
  uiTap: 36,
  deploy: 140,
  place: 60,
  upgradeConfirm: 85,
  synergyBurst: 140, // >= 120ms minimum cooldown for combo bursts
  bossKill: 220,
  leak: 280, // >= 250ms minimum cooldown for leaks
};

export type VibrateInvoker = (pattern: HapticPattern) => boolean | void;

/**
 * Safely invokes `navigator.vibrate?.(pattern)` inside a try/catch guard.
 * Silently no-ops on browsers without Vibration API support (e.g. iOS Safari, desktop).
 */
export function triggerHaptic(
  pattern: HapticPattern,
  customInvoker?: VibrateInvoker
): boolean {
  try {
    if (customInvoker) {
      customInvoker(pattern);
      return true;
    }
    if (
      typeof navigator === 'undefined' ||
      typeof navigator.vibrate !== 'function'
    ) {
      return false;
    }
    navigator.vibrate(pattern);
    return true;
  } catch {
    return false;
  }
}

export class HapticsController {
  private enabled: boolean;
  private lastTriggeredMs: Partial<Record<HapticChannel, number>> = {};
  private invoker?: VibrateInvoker;

  constructor(initialEnabled = true, customInvoker?: VibrateInvoker) {
    this.enabled = Boolean(initialEnabled);
    this.invoker = customInvoker;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = Boolean(enabled);
  }

  resetCooldowns(): void {
    this.lastTriggeredMs = {};
  }

  trigger(channel: HapticChannel, nowMs = performance.now()): boolean {
    if (!this.enabled) return false;
    const minGap = HAPTIC_COOLDOWNS_MS[channel] ?? 40;
    const prev = this.lastTriggeredMs[channel] ?? -Infinity;
    if (nowMs - prev < minGap) return false;
    this.lastTriggeredMs[channel] = nowMs;
    return triggerHaptic(HAPTIC_PATTERNS[channel], this.invoker);
  }

  uiTap(nowMs?: number): boolean {
    return this.trigger('uiTap', nowMs);
  }

  deploy(nowMs?: number): boolean {
    return this.trigger('deploy', nowMs);
  }

  place(nowMs?: number): boolean {
    return this.trigger('place', nowMs);
  }

  upgradeConfirm(nowMs?: number): boolean {
    return this.trigger('upgradeConfirm', nowMs);
  }

  synergyBurst(nowMs?: number): boolean {
    return this.trigger('synergyBurst', nowMs);
  }

  bossKill(nowMs?: number): boolean {
    return this.trigger('bossKill', nowMs);
  }

  leak(nowMs?: number): boolean {
    return this.trigger('leak', nowMs);
  }
}

let sharedHapticsInstance: HapticsController | null = null;

export function getSharedHaptics(): HapticsController {
  if (!sharedHapticsInstance) {
    sharedHapticsInstance = new HapticsController(true);
  }
  return sharedHapticsInstance;
}

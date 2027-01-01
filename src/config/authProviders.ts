/**
 * Boot phase state machine for the pre-menu flow:
 * `intro` / `tap_to_start` -> `auth` (Login / Register front page) -> `menu` (Main Menu).
 */
export type BootPhase = 'intro' | 'tap_to_start' | 'auth' | 'menu';

export type AuthProviderId = 'tester' | 'google' | 'apple' | 'email';

export interface AuthProviderSlot {
  id: AuthProviderId;
  label: string;
  enabled: boolean;
  comingSoon: boolean;
  helperText?: string;
}

/**
 * Typed placeholder auth slots ready to connect to Firebase Auth in a later release.
 * Zero network requests, SDK imports, or real billing flows live here.
 */
export const AUTH_PROVIDER_SLOTS: readonly AuthProviderSlot[] = [
  {
    id: 'tester',
    label: 'Login as Tester',
    enabled: true,
    comingSoon: false,
    helperText: 'Tester progress saves locally on this device (no account required).',
  },
  {
    id: 'google',
    label: 'Continue with Google',
    enabled: false,
    comingSoon: true,
  },
  {
    id: 'apple',
    label: 'Sign in with Apple',
    enabled: false,
    comingSoon: true,
  },
  {
    id: 'email',
    label: 'Register with Email',
    enabled: false,
    comingSoon: true,
  },
] as const;

export function getAuthProviderSlot(id: AuthProviderId): AuthProviderSlot {
  const found = AUTH_PROVIDER_SLOTS.find((slot) => slot.id === id);
  if (!found) {
    throw new Error(`Unknown auth provider slot: ${id}`);
  }
  return found;
}

export const INTRO_VIDEO_SRC = '/intro.mp4';
export const INTRO_VIDEO_HORIZONTAL_SRC = '/intro_h.mp4';
export const INTRO_SESSION_STORAGE_KEY = 'swarmfront_intro_seen_v1';

/**
 * Picks the landscape boot intro when viewport width exceeds height,
 * falling back to the default portrait/square intro otherwise.
 */
export function pickIntroVideoSrc(width: number, height: number): string {
  if (Number.isFinite(width) && Number.isFinite(height) && width > height) {
    return INTRO_VIDEO_HORIZONTAL_SRC;
  }
  return INTRO_VIDEO_SRC;
}

export interface MinimalSessionStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

function resolveSessionStorage(
  override?: MinimalSessionStorage | null
): MinimalSessionStorage | null {
  if (override !== undefined) return override;
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage ?? null;
  } catch {
    return null;
  }
}

export function hasSeenIntroInSession(
  storage?: MinimalSessionStorage | null
): boolean {
  const s = resolveSessionStorage(storage);
  if (!s) return false;
  try {
    return s.getItem(INTRO_SESSION_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markIntroSeenInSession(
  storage?: MinimalSessionStorage | null
): void {
  const s = resolveSessionStorage(storage);
  if (!s) return;
  try {
    s.setItem(INTRO_SESSION_STORAGE_KEY, '1');
  } catch {
    // Ignore storage quota/privacy mode failures safely
  }
}

export function clearIntroSeenInSession(
  storage?: MinimalSessionStorage | null
): void {
  const s = resolveSessionStorage(storage);
  if (!s) return;
  try {
    s.removeItem(INTRO_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage privacy mode failures safely
  }
}

export function getInitialBootPhase(
  storage?: MinimalSessionStorage | null
): BootPhase {
  return hasSeenIntroInSession(storage) ? 'auth' : 'intro';
}

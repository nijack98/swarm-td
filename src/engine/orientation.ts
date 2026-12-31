export type DeviceOrientationMode = 'landscape' | 'portrait';

export interface OrientationToggleResult {
  ok: boolean;
  target: DeviceOrientationMode;
  usedApi: 'lock' | 'fullscreen+lock' | 'fallback';
  message?: string;
}

export interface OrientationToggleDeps {
  width?: number;
  height?: number;
  requestFullscreen?: () => Promise<void>;
  lockOrientation?: (mode: 'landscape' | 'portrait') => Promise<void>;
  unlockOrientation?: () => void;
}

export function getCurrentOrientationMode(width?: number, height?: number): DeviceOrientationMode {
  const w = width ?? (typeof window !== 'undefined' ? window.innerWidth : 1280);
  const h = height ?? (typeof window !== 'undefined' ? window.innerHeight : 720);
  return w >= h ? 'landscape' : 'portrait';
}

export function getRotateTipMessage(target: DeviceOrientationMode): string {
  return target === 'landscape'
    ? 'Rotate your device sideways'
    : 'Rotate your device upright';
}

/**
 * Optional helper that tries fullscreen + `screen.orientation.lock(target)` where supported
 * (Android Chrome/Firefox/Samsung Internet) and catches `NotSupportedError` or rejections
 * cleanly with a brief non-blocking tip for iOS Safari / embedded WebViews.
 */
export async function requestOrientationToggle(
  explicitTarget?: DeviceOrientationMode,
  deps?: OrientationToggleDeps
): Promise<OrientationToggleResult> {
  const current = getCurrentOrientationMode(deps?.width, deps?.height);
  const target: DeviceOrientationMode =
    explicitTarget ?? (current === 'portrait' ? 'landscape' : 'portrait');

  let enteredFullscreen = false;
  const doFullscreen =
    deps?.requestFullscreen ??
    (typeof document !== 'undefined' &&
    document.documentElement &&
    !document.fullscreenElement &&
    typeof document.documentElement.requestFullscreen === 'function'
      ? () => document.documentElement.requestFullscreen()
      : undefined);

  const screenOrient =
    typeof screen !== 'undefined'
      ? (screen.orientation as (ScreenOrientation & { lock?: (o: string) => Promise<void>; unlock?: () => void }) | undefined)
      : undefined;
  const doLock =
    deps?.lockOrientation ??
    (screenOrient && typeof screenOrient.lock === 'function'
      ? (mode: 'landscape' | 'portrait') => screenOrient.lock!(mode)
      : undefined);

  if (!doLock) {
    return {
      ok: false,
      target,
      usedApi: 'fallback',
      message: getRotateTipMessage(target),
    };
  }

  // First try direct lock; if rejected because fullscreen is required, try fullscreen + lock.
  try {
    await doLock(target);
    return { ok: true, target, usedApi: 'lock' };
  } catch {
    if (doFullscreen) {
      try {
        await doFullscreen();
        enteredFullscreen = true;
      } catch {
        // Ignore fullscreen denial and try returning graceful fallback below
      }
    }
    if (enteredFullscreen) {
      try {
        await doLock(target);
        return { ok: true, target, usedApi: 'fullscreen+lock' };
      } catch {
        return {
          ok: false,
          target,
          usedApi: 'fallback',
          message: getRotateTipMessage(target),
        };
      }
    }
    return {
      ok: false,
      target,
      usedApi: 'fallback',
      message: getRotateTipMessage(target),
    };
  }
}

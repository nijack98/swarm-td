import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FastForward, Play, Volume2 } from 'lucide-react';
import {
  INTRO_VIDEO_HORIZONTAL_SRC,
  INTRO_VIDEO_SRC,
  markIntroSeenInSession,
  pickIntroVideoSrc,
} from '../config/authProviders';

interface BootIntroScreenProps {
  /** Called whenever the screen switches between active video playback and Tap to Start. */
  onPhaseChange: (phase: 'intro' | 'tap_to_start') => void;
  /** Called after the fade-out finishes (skip, natural end, or fallback). */
  onComplete: () => void;
}

const FADE_OUT_MS = 400;
const REDUCED_MOTION_FADE_MS = 120;
const LOAD_STALL_TIMEOUT_MS = 6000;

/**
 * Skippable full-viewport boot intro video (`/intro.mp4` portrait, `/intro_h.mp4` landscape
 * with fallback to `/intro.mp4`) on matte charcoal `#14181E`.
 * Attempts unmuted playback first; if the browser blocks unmuted autoplay, presents a
 * minimal 48px+ Tap to Start button so mobile players hear full intro audio.
 * Always fades cleanly into the `auth` (Login / Register) front page.
 */
export const BootIntroScreen: React.FC<BootIntroScreenProps> = ({
  onPhaseChange,
  onComplete,
}) => {
  const [videoSrc, setVideoSrc] = useState<string>(() =>
    typeof window !== 'undefined'
      ? pickIntroVideoSrc(window.innerWidth, window.innerHeight)
      : INTRO_VIDEO_SRC
  );
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const fadingRef = useRef(false);
  const fadeTimerRef = useRef<number | null>(null);
  const volRafRef = useRef<number | null>(null);
  const stallTimerRef = useRef<number | null>(null);
  const hasStartedPlaybackRef = useRef(false);
  const srcLockedRef = useRef(false);
  const fellBackToDefaultRef = useRef(false);
  const videoSrcRef = useRef(videoSrc);
  const prevAppliedSrcRef = useRef(videoSrc);
  const pendingFallbackPlayRef = useRef(false);
  const playAttemptIdRef = useRef(0);
  const unmountedRef = useRef(false);

  const [needsTapToStart, setNeedsTapToStart] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  videoSrcRef.current = videoSrc;

  const onPhaseChangeRef = useRef(onPhaseChange);
  onPhaseChangeRef.current = onPhaseChange;

  const clearTimers = useCallback(() => {
    if (stallTimerRef.current !== null) {
      window.clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
    if (fadeTimerRef.current !== null) {
      window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
    if (volRafRef.current !== null) {
      window.cancelAnimationFrame(volRafRef.current);
      volRafRef.current = null;
    }
  }, []);

  const stopAndResetVideo = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    try {
      video.pause();
      video.volume = 0;
      video.muted = true;
      video.currentTime = 0;
    } catch {
      // Ignore media element state errors during teardown
    }
  }, []);

  const beginFadeToAuth = useCallback(() => {
    if (completedRef.current || fadingRef.current) return;
    fadingRef.current = true;
    markIntroSeenInSession();

    if (stallTimerRef.current !== null) {
      window.clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }

    const durationMs = reducedMotion ? REDUCED_MOTION_FADE_MS : FADE_OUT_MS;
    const video = videoRef.current;

    if (video && !video.paused && !reducedMotion) {
      const startVol = Number.isFinite(video.volume) ? video.volume : 1;
      const startTime = performance.now();
      const rampDuration = Math.min(260, durationMs * 0.7);
      const step = (now: number) => {
        if (completedRef.current) return;
        const progress = Math.min(1, (now - startTime) / rampDuration);
        try {
          video.volume = Math.max(0, startVol * (1 - progress));
        } catch {
          // Ignore readonly volume platforms (e.g. iOS Safari)
        }
        if (progress < 1) {
          volRafRef.current = window.requestAnimationFrame(step);
        } else {
          try {
            video.pause();
            video.muted = true;
            video.currentTime = 0;
          } catch {
            // Ignore teardown errors
          }
          volRafRef.current = null;
        }
      };
      volRafRef.current = window.requestAnimationFrame(step);
    } else {
      stopAndResetVideo();
    }

    setFadingOut(true);
    fadeTimerRef.current = window.setTimeout(() => {
      fadeTimerRef.current = null;
      if (completedRef.current) return;
      completedRef.current = true;
      stopAndResetVideo();
      onComplete();
    }, durationMs);
  }, [onComplete, reducedMotion, stopAndResetVideo]);

  const armStallTimeout = useCallback(() => {
    if (stallTimerRef.current !== null) {
      window.clearTimeout(stallTimerRef.current);
    }
    stallTimerRef.current = window.setTimeout(() => {
      stallTimerRef.current = null;
      if (!hasStartedPlaybackRef.current && !fadingRef.current && !completedRef.current) {
        beginFadeToAuth();
      }
    }, LOAD_STALL_TIMEOUT_MS);
  }, [beginFadeToAuth]);

  const armStallTimeoutRef = useRef(armStallTimeout);
  armStallTimeoutRef.current = armStallTimeout;

  const fallbackToDefaultVideo = useCallback((): boolean => {
    if (fellBackToDefaultRef.current || videoSrcRef.current !== INTRO_VIDEO_HORIZONTAL_SRC) {
      return false;
    }
    fellBackToDefaultRef.current = true;
    hasStartedPlaybackRef.current = false;
    playAttemptIdRef.current += 1;
    pendingFallbackPlayRef.current = true;
    videoSrcRef.current = INTRO_VIDEO_SRC;
    armStallTimeoutRef.current();
    setVideoSrc(INTRO_VIDEO_SRC);
    return true;
  }, []);

  // Watch prefers-reduced-motion live
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  // Attempt unmuted autoplay on mount
  useEffect(() => {
    unmountedRef.current = false;
    const video = videoRef.current;
    if (!video) {
      beginFadeToAuth();
      return () => {
        unmountedRef.current = true;
        clearTimers();
      };
    }

    onPhaseChange('intro');
    video.muted = false;
    try {
      video.volume = 1;
    } catch {
      // iOS Safari may ignore programmatic volume assignment
    }

    armStallTimeout();

    const attemptId = ++playAttemptIdRef.current;
    let cancelled = false;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          if (
            cancelled ||
            unmountedRef.current ||
            attemptId !== playAttemptIdRef.current ||
            fadingRef.current ||
            completedRef.current
          ) {
            return;
          }
          srcLockedRef.current = true;
          hasStartedPlaybackRef.current = true;
          if (stallTimerRef.current !== null) {
            window.clearTimeout(stallTimerRef.current);
            stallTimerRef.current = null;
          }
          setNeedsTapToStart(false);
          onPhaseChange('intro');
        })
        .catch(() => {
          if (
            cancelled ||
            unmountedRef.current ||
            attemptId !== playAttemptIdRef.current ||
            fadingRef.current ||
            completedRef.current
          ) {
            return;
          }
          // Autoplay with sound was blocked — stop the stall timer and show Tap to Start
          if (stallTimerRef.current !== null) {
            window.clearTimeout(stallTimerRef.current);
            stallTimerRef.current = null;
          }
          setNeedsTapToStart(true);
          onPhaseChange('tap_to_start');
        });
    }

    return () => {
      cancelled = true;
      unmountedRef.current = true;
      clearTimers();
      stopAndResetVideo();
    };
  }, [armStallTimeout, beginFadeToAuth, clearTimers, onPhaseChange, stopAndResetVideo]);

  // Swap videoSrc cleanly on resize/orientationchange only while waiting on tap_to_start
  useEffect(() => {
    if (!needsTapToStart || srcLockedRef.current || fellBackToDefaultRef.current) {
      return;
    }
    if (typeof window === 'undefined') return;

    const handleOrientationSwap = () => {
      if (
        srcLockedRef.current ||
        fellBackToDefaultRef.current ||
        fadingRef.current ||
        completedRef.current
      ) {
        return;
      }
      const nextSrc = pickIntroVideoSrc(window.innerWidth, window.innerHeight);
      if (nextSrc !== videoSrcRef.current) {
        videoSrcRef.current = nextSrc;
        pendingFallbackPlayRef.current = false;
        setVideoSrc(nextSrc);
      }
    };

    window.addEventListener('resize', handleOrientationSwap);
    window.addEventListener('orientationchange', handleOrientationSwap);
    return () => {
      window.removeEventListener('resize', handleOrientationSwap);
      window.removeEventListener('orientationchange', handleOrientationSwap);
    };
  }, [needsTapToStart]);

  // Handle videoSrc changes (tap_to_start orientation swap vs /intro_h.mp4 -> /intro.mp4 fallback)
  useEffect(() => {
    if (prevAppliedSrcRef.current === videoSrc) return;
    prevAppliedSrcRef.current = videoSrc;

    const video = videoRef.current;
    if (!video || fadingRef.current || completedRef.current) return;

    const shouldAttemptPlay = pendingFallbackPlayRef.current;
    pendingFallbackPlayRef.current = false;

    try {
      video.load();
    } catch {
      // Ignore media load errors in constrained environments
    }

    if (!shouldAttemptPlay) {
      // Orientation swap while on tap_to_start: keep tap_to_start without forcing autoplay
      return;
    }

    // Fallback from /intro_h.mp4 -> /intro.mp4: re-arm stall timeout and attempt unmuted play()
    const attemptId = ++playAttemptIdRef.current;
    onPhaseChangeRef.current('intro');
    setNeedsTapToStart(false);
    hasStartedPlaybackRef.current = false;

    try {
      video.muted = false;
      video.volume = 1;
    } catch {
      // iOS Safari may ignore programmatic volume assignment
    }

    armStallTimeoutRef.current();

    const playPromise = video.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          if (
            unmountedRef.current ||
            attemptId !== playAttemptIdRef.current ||
            fadingRef.current ||
            completedRef.current
          ) {
            return;
          }
          srcLockedRef.current = true;
          hasStartedPlaybackRef.current = true;
          if (stallTimerRef.current !== null) {
            window.clearTimeout(stallTimerRef.current);
            stallTimerRef.current = null;
          }
          setNeedsTapToStart(false);
          onPhaseChangeRef.current('intro');
        })
        .catch(() => {
          if (
            unmountedRef.current ||
            attemptId !== playAttemptIdRef.current ||
            fadingRef.current ||
            completedRef.current
          ) {
            return;
          }
          if (stallTimerRef.current !== null) {
            window.clearTimeout(stallTimerRef.current);
            stallTimerRef.current = null;
          }
          setNeedsTapToStart(true);
          onPhaseChangeRef.current('tap_to_start');
        });
    }
  }, [videoSrc]);

  // Keyboard skip (Escape / Space) during playback
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        beginFadeToAuth();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [beginFadeToAuth]);

  const handleTapToStart = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      srcLockedRef.current = true;
      const video = videoRef.current;
      if (!video) {
        beginFadeToAuth();
        return;
      }

      setNeedsTapToStart(false);
      onPhaseChange('intro');
      hasStartedPlaybackRef.current = false;
      armStallTimeout();

      try {
        video.muted = false;
        video.volume = 1;
      } catch {
        // Ignore readonly volume platforms
      }

      const attemptId = ++playAttemptIdRef.current;
      const playPromise = video.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (
              unmountedRef.current ||
              attemptId !== playAttemptIdRef.current ||
              fadingRef.current ||
              completedRef.current
            ) {
              return;
            }
            srcLockedRef.current = true;
            hasStartedPlaybackRef.current = true;
            if (stallTimerRef.current !== null) {
              window.clearTimeout(stallTimerRef.current);
              stallTimerRef.current = null;
            }
          })
          .catch((err: unknown) => {
            if (
              unmountedRef.current ||
              attemptId !== playAttemptIdRef.current ||
              fadingRef.current ||
              completedRef.current
            ) {
              return;
            }
            const isMediaError =
              Boolean(video.error) ||
              (err instanceof Error && err.name === 'NotSupportedError');
            if (isMediaError && fallbackToDefaultVideo()) {
              return;
            }
            // If playback still fails even after a direct gesture, proceed smoothly to auth
            beginFadeToAuth();
          });
      }
    },
    [armStallTimeout, beginFadeToAuth, fallbackToDefaultVideo, onPhaseChange]
  );

  const handlePlaying = useCallback(() => {
    srcLockedRef.current = true;
    hasStartedPlaybackRef.current = true;
    if (stallTimerRef.current !== null) {
      window.clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
  }, []);

  const handleVideoError = useCallback(() => {
    if (fallbackToDefaultVideo()) {
      return;
    }
    beginFadeToAuth();
  }, [beginFadeToAuth, fallbackToDefaultVideo]);

  const handleStageClick = useCallback(() => {
    if (needsTapToStart) return;
    beginFadeToAuth();
  }, [beginFadeToAuth, needsTapToStart]);

  const fadeDurationMs = reducedMotion ? REDUCED_MOTION_FADE_MS : FADE_OUT_MS;

  return (
    <div
      data-testid="boot-intro-screen"
      onClick={handleStageClick}
      style={{
        backgroundColor: '#14181E',
        opacity: fadingOut ? 0 : 1,
        transition: `opacity ${fadeDurationMs}ms ease-out`,
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}
      className={`fixed inset-0 z-50 h-[100dvh] w-full overflow-hidden flex items-center justify-center select-none ${
        needsTapToStart ? '' : 'cursor-pointer'
      }`}
    >
      <video
        ref={videoRef}
        data-testid="boot-intro-video"
        src={videoSrc}
        playsInline
        preload="auto"
        onPlaying={handlePlaying}
        onTimeUpdate={handlePlaying}
        onEnded={beginFadeToAuth}
        onError={handleVideoError}
        className={`w-full h-full object-contain ${
          needsTapToStart ? 'opacity-20' : 'opacity-100'
        }`}
      />

      {/* Minimal Tap to Start overlay when unmuted autoplay is blocked */}
      {needsTapToStart && (
        <div
          data-testid="tap-to-start-overlay"
          className="absolute inset-0 flex flex-col items-center justify-center gap-5 px-6 text-center"
        >
          <div className="space-y-1.5">
            <h1 className="font-display text-4xl sm:text-5xl font-black tracking-[0.14em] uppercase text-[var(--sf-text)] drop-shadow-md">
              SWARMFRONT
            </h1>
            <p className="inline-flex items-center gap-1.5 text-xs font-mono-num uppercase tracking-wider text-[var(--sf-text-muted)]">
              <Volume2 className="w-3.5 h-3.5 text-[var(--sf-accent-text)]" aria-hidden="true" />
              <span>Sound enabled</span>
            </p>
          </div>

          <button
            type="button"
            data-testid="tap-to-start-btn"
            onClick={handleTapToStart}
            className="min-h-[52px] min-w-[200px] px-7 py-3 rounded-xl bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] active:scale-[0.98] text-[var(--sf-accent-fg)] border border-[var(--sf-accent-border)] font-display text-lg font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-2.5 shadow-xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-accent)] focus-visible:ring-offset-2"
          >
            <Play className="w-5 h-5 fill-current shrink-0" aria-hidden="true" />
            <span>Tap to Start</span>
          </button>

          <button
            type="button"
            data-testid="tap-to-start-skip-btn"
            onClick={(e) => {
              e.stopPropagation();
              beginFadeToAuth();
            }}
            className="min-h-[48px] px-5 rounded-lg bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border)] text-[var(--sf-text-secondary)] font-mono-num text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors"
          >
            <FastForward className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Skip Intro</span>
          </button>
        </div>
      )}

      {/* Subtle corner Skip pill during active playback (48px+ touch target, safe-area aware) */}
      {!needsTapToStart && (
        <button
          type="button"
          data-testid="boot-intro-skip-btn"
          onClick={(e) => {
            e.stopPropagation();
            beginFadeToAuth();
          }}
          style={{
            bottom: 'max(14px, env(safe-area-inset-bottom, 0px))',
            right: 'max(14px, env(safe-area-inset-right, 0px))',
          }}
          aria-label="Skip intro video"
          className="fixed z-[51] min-h-[48px] min-w-[88px] px-4 rounded-full bg-[var(--sf-surface)]/80 hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] font-mono-num text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 shadow-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-accent)]"
        >
          <span>Skip</span>
          <FastForward className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};

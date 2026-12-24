/**
 * Pure directional gesture classifier & thumb-offset helpers for the mobile-friendly
 * Tower Tray drag-out interaction.
 */

export const TRAY_PULLOUT_THRESHOLD_PX = 18;
export const TRAY_SCROLL_THRESHOLD_PX = 10;
export const TOUCH_THUMB_OFFSET_PX = 45;

export type TrayGestureDecision = 'undecided' | 'drag' | 'scroll';

export interface TrayGestureInput {
  dx: number;
  dy: number;
  clientX: number;
  clientY: number;
  isLandscapeSidebar: boolean;
  trayRect?: { left: number; top: number; right: number; bottom: number };
}

/**
 * Classifies an in-progress pointer gesture starting on a Tower Tray card:
 * - Portrait bottom strip (`isLandscapeSidebar === false`):
 *   - Upward pull (`dy <= -18` and steeper than horizontal, or crossing above tray top) -> `'drag'`
 *   - Horizontal movement (`|dx| >= 10` and wider than vertical) -> `'scroll'` (native pan-x)
 * - Landscape right sidebar (`isLandscapeSidebar === true`):
 *   - Leftward pull (`dx <= -18` and wider than vertical, or crossing left of tray) -> `'drag'`
 *   - Vertical movement (`|dy| >= 10` and steeper than horizontal) -> `'scroll'` (native pan-y)
 */
export function classifyTrayGesture(input: TrayGestureInput): TrayGestureDecision {
  const { dx, dy, clientX, clientY, isLandscapeSidebar, trayRect } = input;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  if (isLandscapeSidebar) {
    const crossedIntoCanvas =
      trayRect !== undefined && dx <= -8 && clientX < trayRect.left + 2;
    const pulledOutLeft =
      dx <= -TRAY_PULLOUT_THRESHOLD_PX && absX > absY;
    if (crossedIntoCanvas || pulledOutLeft) {
      return 'drag';
    }
    if (absY >= TRAY_SCROLL_THRESHOLD_PX && absY > absX * 1.1) {
      return 'scroll';
    }
    return 'undecided';
  }

  // Portrait horizontal bottom tray
  const crossedIntoCanvas =
    trayRect !== undefined && dy <= -8 && clientY < trayRect.top + 2;
  const pulledOutUp =
    dy <= -TRAY_PULLOUT_THRESHOLD_PX && absY > absX;
  if (crossedIntoCanvas || pulledOutUp) {
    return 'drag';
  }
  if (absX >= TRAY_SCROLL_THRESHOLD_PX && absX > absY * 1.1) {
    return 'scroll';
  }
  return 'undecided';
}

/**
 * Computes the screen-space Y coordinate for the dragged tower ghost.
 * Applies a ~45px upward thumb offset on touch/pen pointers so the player's finger
 * never obscures the tower's exact footprint hitbox.
 */
export function applyTrayDragThumbOffset(
  clientY: number,
  pointerType: string
): number {
  if (pointerType === 'mouse') {
    return clientY;
  }
  return clientY - TOUCH_THUMB_OFFSET_PX;
}

/**
 * Pure decision helper for desktop hover-preview + single-click bypass of
 * two-stage confirmation gates. Strictly false on touchscreens / compact viewports
 * so mobile keeps tap-to-preview -> tap-to-confirm protection.
 */
export function shouldUsePcSingleClick(
  isDesktopViewport: boolean,
  hasFinePointer: boolean
): boolean {
  return Boolean(isDesktopViewport && hasFinePointer);
}

/**
 * Browser-safe detection of a desktop viewport with a fine mouse/trackpad pointer.
 * Safely returns false in headless/non-DOM environments.
 */
export function detectFinePointerDesktop(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return shouldUsePcSingleClick(
    window.matchMedia('(min-width: 1024px)').matches,
    window.matchMedia('(pointer: fine)').matches
  );
}

import { ScreenState } from './types';

export interface PcControlBindingDef {
  id: string;
  keysLabel: string;
  actionTitle: string;
  description: string;
}

/**
 * Single source of truth for PC keyboard & mouse QoL controls (`v0.11.1-alpha`).
 * Imported directly by `manualData.ts` so the Field Manual stays automatically in sync.
 */
export const PC_CONTROL_BINDINGS: readonly PcControlBindingDef[] = [
  {
    id: 'slot_hotkeys',
    keysLabel: '1 – 8',
    actionTitle: 'Quick-Select Turret Slots',
    description:
      'Instantly select build-bar slots 1 through 8 (automatically paused while any menu, modal, or text/seed input is open).',
  },
  {
    id: 'shift_multi',
    keysLabel: 'Hold Shift',
    actionTitle: 'Shift-Click Multi-Place (xMULTI)',
    description:
      'Hold Shift while placing or Shift-clicking on the map to stamp multiple copies rapidly until Shift is released, cash runs out, or cancelled.',
  },
  {
    id: 'instant_cancel',
    keysLabel: 'Right-Click / Esc',
    actionTitle: 'Instant Cancel & Deselect',
    description:
      'Immediately cancels active placement, exits xMULTI stamp mode, or deselects the inspected turret/menu without opening the browser context menu.',
  },
  {
    id: 'clone_turret',
    keysLabel: 'Shift + Drag',
    actionTitle: 'Copy & Clone Placed Turret',
    description:
      'With no build slot selected, Shift + Click & Drag a placed combat turret to lift a clone ghost showing the full upgraded cost.',
  },
  {
    id: 'pc_undo',
    keysLabel: 'Ctrl + Z',
    actionTitle: 'Undo Last 2 Actions (100% Refund)',
    description:
      'Reverts your last 2 reversible single-click placements, clones, or upgrades with a full cash refund (PC only).',
  },
  {
    id: 'tactical_shortcuts',
    keysLabel: 'Space / P · W · R · B',
    actionTitle: 'Pause, Wave, Camera & Manual',
    description:
      'Space or P toggles tactical pause, Enter confirms placement/aim, W calls the next wave early, R (or 0) resets camera zoom, and B opens the Field Manual.',
  },
] as const;

export const MAX_NUMBER_HOTKEY_SLOTS = 8;

export interface HotkeyGuardContext {
  screen: ScreenState;
  activeOverlay: string;
  upgradeSheetOpen: boolean;
  hasActiveIntelAlert: boolean;
  isBarricadeSetupPhase: boolean;
  isResetDraining: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  targetTagName?: string | null;
  targetRole?: string | null;
  isTargetContentEditable?: boolean;
  isInsideModalDialog?: boolean;
}

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/**
 * Pure guardrail check ensuring number/gameplay hotkeys NEVER fire when a modal,
 * settings drawer, upgrade sheet, seed/username input, or non-match screen is active.
 */
export function shouldIgnoreGameplayHotkey(ctx: HotkeyGuardContext): boolean {
  if (ctx.isResetDraining) return true;
  if (ctx.ctrlKey || ctx.metaKey || ctx.altKey) return true;
  if (ctx.hasActiveIntelAlert) return true;
  if (ctx.activeOverlay !== 'none') return true;
  if (ctx.upgradeSheetOpen) return true;
  if (ctx.isBarricadeSetupPhase) return true;
  if (ctx.screen !== 'playing' && ctx.screen !== 'paused') return true;
  if (ctx.isTargetContentEditable) return true;
  if (ctx.isInsideModalDialog) return true;

  const tag = (ctx.targetTagName ?? '').toUpperCase();
  if (EDITABLE_TAGS.has(tag)) return true;

  const role = (ctx.targetRole ?? '').toLowerCase();
  if (role === 'textbox' || role === 'dialog' || role === 'slider' || role === 'spinbutton') {
    return true;
  }

  return false;
}

/**
 * Maps keys `1`–`8` (via `code` `Digit1`..`Digit8` or `key` `'1'`..`'8'`) to 0-based
 * build-bar slot index `0..7`, returning `-1` for any other key.
 * Using `Digit1..Digit8` allows `Shift + 1..8` to seamlessly quick-select while holding Shift!
 */
export function resolveBuildSlotHotkeyIndex(key: string, code?: string): number {
  if (code && /^Digit[1-8]$/.test(code)) {
    return Number(code.slice(5)) - 1;
  }
  if (/^[1-8]$/.test(key)) {
    return Number(key) - 1;
  }
  return -1;
}

/**
 * Extracts DOM target metadata safely from a browser `KeyboardEvent` for `shouldIgnoreGameplayHotkey`.
 */
export function inspectKeyboardEventTarget(target: EventTarget | null): {
  targetTagName: string | null;
  targetRole: string | null;
  isTargetContentEditable: boolean;
  isInsideModalDialog: boolean;
} {
  if (!target || typeof (target as HTMLElement).tagName !== 'string') {
    return {
      targetTagName: null,
      targetRole: null,
      isTargetContentEditable: false,
      isInsideModalDialog: false,
    };
  }
  const el = target as HTMLElement;
  const tagName = el.tagName.toUpperCase();
  const isSliderOrTextInput =
    EDITABLE_TAGS.has(tagName) ||
    Boolean(el.closest?.('input, textarea, select, [contenteditable="true"]'));
  const insideDialog = Boolean(el.closest?.('[role="dialog"], [aria-modal="true"]'));
  return {
    targetTagName: isSliderOrTextInput && !EDITABLE_TAGS.has(tagName) ? 'INPUT' : tagName,
    targetRole: el.getAttribute?.('role') ?? null,
    isTargetContentEditable: Boolean(el.isContentEditable),
    isInsideModalDialog: insideDialog,
  };
}

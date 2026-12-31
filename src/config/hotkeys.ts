import { ScreenState } from './types';

export interface PcControlBindingDef {
  id: string;
  keysLabel: string;
  actionTitle: string;
  description: string;
}

export interface MobileControlBindingDef {
  id: string;
  gestureLabel: string;
  actionTitle: string;
  description: string;
}

export type PcKeybindActionId =
  | 'slot_1'
  | 'slot_2'
  | 'slot_3'
  | 'slot_4'
  | 'slot_5'
  | 'slot_6'
  | 'slot_7'
  | 'slot_8'
  | 'undo'
  | 'cancel'
  | 'pause'
  | 'speed_down'
  | 'speed_up'
  | 'speed_half'
  | 'call_wave'
  | 'mute'
  | 'manual'
  | 'reset_view'
  | 'reaim_tower';

export interface PcKeybindSpec {
  code?: string;
  key: string;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
}

export type PcKeybindMap = Record<PcKeybindActionId, PcKeybindSpec>;

export interface PcKeybindDef {
  id: PcKeybindActionId;
  group: 'tactical' | 'slots';
  label: string;
  description: string;
  defaultSpec: PcKeybindSpec;
  /** When true, Shift may also be held while pressing this key (e.g. Shift+1..8 xMULTI). */
  allowShiftCombo?: boolean;
}

export const PC_KEYBINDS_STORAGE_KEY = 'swarmfront_pc_keybinds_v1';

export const PC_KEYBIND_DEFS: readonly PcKeybindDef[] = [
  // Tactical Shortcuts
  {
    id: 'undo',
    group: 'tactical',
    label: 'Undo Last Action',
    description: 'Reverts the last 2 reversible placements, clones, or upgrades with a 100% refund.',
    defaultSpec: { code: 'KeyZ', key: 'z', ctrl: true },
  },
  {
    id: 'cancel',
    group: 'tactical',
    label: 'Cancel / Deselect / Menu',
    description: 'Cancels placement or exits xMULTI mode; otherwise opens the Pause Menu.',
    defaultSpec: { code: 'Escape', key: 'Escape' },
  },
  {
    id: 'pause',
    group: 'tactical',
    label: 'Pause / Resume',
    description: 'Toggles tactical pause during combat.',
    defaultSpec: { code: 'Space', key: ' ' },
  },
  {
    id: 'speed_down',
    group: 'tactical',
    label: 'Speed Down (1x)',
    description: 'Drops game speed back to normal 1x speed.',
    defaultSpec: { code: 'KeyQ', key: 'q' },
  },
  {
    id: 'speed_up',
    group: 'tactical',
    label: 'Speed Up / Cycle',
    description: 'Cycles combat speed up through the speed dial tiers.',
    defaultSpec: { code: 'KeyE', key: 'e' },
  },
  {
    id: 'speed_half',
    group: 'tactical',
    label: 'Slow-Mo (0.5x)',
    description: 'Switches to half-speed tactical slow motion.',
    defaultSpec: { code: 'Backquote', key: '`' },
  },
  {
    id: 'call_wave',
    group: 'tactical',
    label: 'Start / Next Wave',
    description: 'Sends the next wave early when available.',
    defaultSpec: { code: 'KeyW', key: 'w' },
  },
  {
    id: 'mute',
    group: 'tactical',
    label: 'Toggle Mute',
    description: 'Mutes or unmutes all Music and SFX instantly.',
    defaultSpec: { code: 'KeyM', key: 'm' },
  },
  {
    id: 'manual',
    group: 'tactical',
    label: 'Open Field Manual',
    description: 'Opens the in-match Field Manual reference.',
    defaultSpec: { code: 'KeyB', key: 'b' },
  },
  {
    id: 'reset_view',
    group: 'tactical',
    label: 'Reset Camera View',
    description: 'Recenters the battlefield camera and zoom level.',
    defaultSpec: { code: 'KeyR', key: 'r' },
  },
  {
    id: 'reaim_tower',
    group: 'tactical',
    label: 'Re-Aim Target Zone / Cone',
    description: 'Enters free target-reticle mode for an inspected aimed turret or beacon.',
    defaultSpec: { code: 'KeyT', key: 't' },
  },
  // Loadout Slots 1–8
  {
    id: 'slot_1',
    group: 'slots',
    label: 'Loadout Slot 1',
    description: 'Quick-select turret slot 1 on the build bar.',
    defaultSpec: { code: 'Digit1', key: '1' },
    allowShiftCombo: true,
  },
  {
    id: 'slot_2',
    group: 'slots',
    label: 'Loadout Slot 2',
    description: 'Quick-select turret slot 2 on the build bar.',
    defaultSpec: { code: 'Digit2', key: '2' },
    allowShiftCombo: true,
  },
  {
    id: 'slot_3',
    group: 'slots',
    label: 'Loadout Slot 3',
    description: 'Quick-select turret slot 3 on the build bar.',
    defaultSpec: { code: 'Digit3', key: '3' },
    allowShiftCombo: true,
  },
  {
    id: 'slot_4',
    group: 'slots',
    label: 'Loadout Slot 4',
    description: 'Quick-select turret slot 4 on the build bar.',
    defaultSpec: { code: 'Digit4', key: '4' },
    allowShiftCombo: true,
  },
  {
    id: 'slot_5',
    group: 'slots',
    label: 'Loadout Slot 5',
    description: 'Quick-select turret slot 5 on the build bar.',
    defaultSpec: { code: 'Digit5', key: '5' },
    allowShiftCombo: true,
  },
  {
    id: 'slot_6',
    group: 'slots',
    label: 'Loadout Slot 6',
    description: 'Quick-select turret slot 6 on the build bar.',
    defaultSpec: { code: 'Digit6', key: '6' },
    allowShiftCombo: true,
  },
  {
    id: 'slot_7',
    group: 'slots',
    label: 'Loadout Slot 7',
    description: 'Quick-select turret slot 7 on the build bar.',
    defaultSpec: { code: 'Digit7', key: '7' },
    allowShiftCombo: true,
  },
  {
    id: 'slot_8',
    group: 'slots',
    label: 'Loadout Slot 8',
    description: 'Quick-select turret slot 8 on the build bar.',
    defaultSpec: { code: 'Digit8', key: '8' },
    allowShiftCombo: true,
  },
] as const;

export const PC_KEYBIND_SLOT_IDS: readonly PcKeybindActionId[] = [
  'slot_1',
  'slot_2',
  'slot_3',
  'slot_4',
  'slot_5',
  'slot_6',
  'slot_7',
  'slot_8',
] as const;

export const PC_KEYBIND_BY_ID: Record<PcKeybindActionId, PcKeybindDef> =
  PC_KEYBIND_DEFS.reduce(
    (acc, def) => {
      acc[def.id] = def;
      return acc;
    },
    {} as Record<PcKeybindActionId, PcKeybindDef>
  );

export const DEFAULT_PC_KEYBINDS: PcKeybindMap = PC_KEYBIND_DEFS.reduce(
  (acc, def) => {
    acc[def.id] = { ...def.defaultSpec };
    return acc;
  },
  {} as PcKeybindMap
);

/**
 * Strictly Mobile touch controls reference (zero PC keyboard/mouse terms).
 */
export const MOBILE_CONTROL_BINDINGS: readonly MobileControlBindingDef[] = [
  {
    id: 'touch_place',
    gestureLabel: 'Tap / Drag',
    actionTitle: 'Place & Confirm Turrets',
    description:
      'Tap or drag an unlocked turret onto valid terrain, aim if needed, then tap Confirm to build.',
  },
  {
    id: 'two_tap_buy',
    gestureLabel: '2-Tap Confirm',
    actionTitle: 'Safe Preview Upgrades',
    description:
      'First tap previews the upgrade stats and cost inside the compact bottom sheet; second tap buys it.',
  },
  {
    id: 'short_hold_copy',
    gestureLabel: 'Short-Hold',
    actionTitle: 'Copy & Clone Placed Turret',
    description:
      'Press and hold briefly on any placed combat turret to lift a clone ghost with its full upgraded cost.',
  },
  {
    id: 'two_finger_camera',
    gestureLabel: 'Pinch / 2-Finger Drag',
    actionTitle: 'Pan & Zoom Battlefield',
    description:
      'Use two fingers to pan smoothly around larger maps or pinch in and out to adjust zoom.',
  },
  {
    id: 'speed_dial',
    gestureLabel: 'Speed Dial',
    actionTitle: 'Adjust Combat Speed',
    description:
      'Tap the bottom-left speed dial to switch between pause, slow-motion, normal, and fast forward.',
  },
  {
    id: 'compact_sheet',
    gestureLabel: 'Tap Turret',
    actionTitle: 'Compact Upgrade Sheet',
    description:
      'Tap any placed turret or barricade to inspect upgrades, switch target priority, or sell.',
  },
  {
    id: 'touch_reaim',
    gestureLabel: 'Tap Re-Aim',
    actionTitle: 'Free Re-Aim (Zone / Cone)',
    description:
      'Tap Re-Aim on an aimed turret or beacon, then tap or drag the map to reposition for free.',
  },
] as const;

const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'NumLock']);

const FRIENDLY_KEY_LABELS: Record<string, string> = {
  ' ': 'Space',
  Space: 'Space',
  Escape: 'Esc',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  Enter: 'Enter',
  Backspace: 'Backspace',
  Tab: 'Tab',
  Delete: 'Del',
  BracketLeft: '[',
  BracketRight: ']',
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
};

export function normalizeKeybindSpec(spec: PcKeybindSpec): PcKeybindSpec {
  const key = spec.key === ' ' ? ' ' : spec.key.length === 1 ? spec.key.toLowerCase() : spec.key;
  const code = typeof spec.code === 'string' && spec.code.length > 0 ? spec.code : undefined;
  return {
    ...(code ? { code } : {}),
    key,
    ...(spec.ctrl ? { ctrl: true } : {}),
    ...(spec.shift ? { shift: true } : {}),
    ...(spec.alt ? { alt: true } : {}),
  };
}

export function formatKeybindLabel(spec: PcKeybindSpec): string {
  const parts: string[] = [];
  if (spec.ctrl) parts.push('Ctrl');
  if (spec.alt) parts.push('Alt');
  if (spec.shift) parts.push('Shift');

  let base = '';
  if (spec.code && spec.code in FRIENDLY_KEY_LABELS) {
    base = FRIENDLY_KEY_LABELS[spec.code];
  } else if (spec.code && /^Digit[0-9]$/.test(spec.code)) {
    base = spec.code.slice(5);
  } else if (spec.code && /^Key[A-Z]$/.test(spec.code)) {
    base = spec.code.slice(3);
  } else if (spec.key in FRIENDLY_KEY_LABELS) {
    base = FRIENDLY_KEY_LABELS[spec.key];
  } else if (spec.key.length === 1) {
    base = spec.key.toUpperCase();
  } else {
    base = spec.key;
  }

  parts.push(base);
  return parts.join(' + ');
}

function getCanonicalKeyToken(spec: PcKeybindSpec): string {
  if (spec.code && /^Digit[0-9]$/.test(spec.code)) return spec.code;
  if (spec.code && /^Key[A-Z]$/.test(spec.code)) return spec.code;
  if (spec.code === 'Space' || spec.key === ' ') return 'Space';
  return spec.key.length === 1 ? spec.key.toLowerCase() : spec.key;
}

export function areKeybindsEqual(a: PcKeybindSpec, b: PcKeybindSpec): boolean {
  return (
    Boolean(a.ctrl) === Boolean(b.ctrl) &&
    Boolean(a.alt) === Boolean(b.alt) &&
    Boolean(a.shift) === Boolean(b.shift) &&
    getCanonicalKeyToken(a) === getCanonicalKeyToken(b)
  );
}

export function matchesKeybind(
  e: { key: string; code?: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; shiftKey?: boolean },
  spec: PcKeybindSpec,
  options?: { allowShiftCombo?: boolean }
): boolean {
  const wantsCtrl = Boolean(spec.ctrl);
  const hasCtrl = Boolean(e.ctrlKey || e.metaKey);
  if (wantsCtrl !== hasCtrl) return false;

  const wantsAlt = Boolean(spec.alt);
  if (wantsAlt !== Boolean(e.altKey)) return false;

  if (!options?.allowShiftCombo) {
    const wantsShift = Boolean(spec.shift);
    if (wantsShift !== Boolean(e.shiftKey)) return false;
  } else if (spec.shift && !e.shiftKey) {
    return false;
  }

  if (spec.code && e.code && e.code === spec.code) {
    return true;
  }
  if (spec.key === ' ' && (e.key === ' ' || e.code === 'Space')) {
    return true;
  }
  if (spec.key.length === 1 && e.key.length === 1) {
    return spec.key.toLowerCase() === e.key.toLowerCase();
  }
  return spec.key === e.key;
}

/**
 * Converts a browser KeyboardEvent into a storable `PcKeybindSpec`.
 * Returns `null` for bare modifier keys (`Shift`, `Ctrl`, `Alt`, `Meta`) or unrecognized keys.
 */
export function eventToKeybindSpec(e: {
  key: string;
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
}): PcKeybindSpec | null {
  if (!e.key || e.key === 'Unidentified' || MODIFIER_KEYS.has(e.key)) {
    return null;
  }
  const hasCtrl = Boolean(e.ctrlKey || e.metaKey);
  const hasAlt = Boolean(e.altKey);
  const hasShift = Boolean(e.shiftKey);
  return normalizeKeybindSpec({
    code: e.code,
    key: e.key,
    ctrl: hasCtrl,
    alt: hasAlt,
    shift: hasShift,
  });
}

export function findKeybindConflict(
  map: PcKeybindMap,
  actionId: PcKeybindActionId,
  candidate: PcKeybindSpec
): PcKeybindDef | null {
  for (const def of PC_KEYBIND_DEFS) {
    if (def.id === actionId) continue;
    if (areKeybindsEqual(map[def.id], candidate)) {
      return def;
    }
  }
  return null;
}

function isValidKeybindSpec(value: unknown): value is PcKeybindSpec {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Record<string, unknown>;
  if (typeof obj.key !== 'string' || obj.key.length === 0) return false;
  if (MODIFIER_KEYS.has(obj.key)) return false;
  if (obj.code !== undefined && typeof obj.code !== 'string') return false;
  return true;
}

export function sanitizePcKeybinds(raw: unknown): PcKeybindMap {
  const result: PcKeybindMap = { ...DEFAULT_PC_KEYBINDS };
  for (const def of PC_KEYBIND_DEFS) {
    result[def.id] = { ...def.defaultSpec };
  }
  if (!raw || typeof raw !== 'object') {
    return result;
  }
  const obj = raw as Record<string, unknown>;
  for (const def of PC_KEYBIND_DEFS) {
    const entry = obj[def.id];
    if (isValidKeybindSpec(entry)) {
      result[def.id] = normalizeKeybindSpec(entry);
    }
  }
  return result;
}

export const PC_KEYBINDS_QE_MIGRATED_KEY = 'swarmfront_pc_keybinds_qe_migrated_v1';

export const LEGACY_SPEED_DOWN_SPEC: PcKeybindSpec = {
  code: 'BracketLeft',
  key: '[',
};

export const LEGACY_SPEED_UP_SPEC: PcKeybindSpec = {
  code: 'BracketRight',
  key: ']',
};

/**
 * Gracefully migrates untouched legacy `[` / `]` speed defaults to `Q` / `E`
 * without overwriting custom binds or creating collisions if a player already
 * bound `Q` or `E` to another action.
 */
export function migrateLegacySpeedKeybinds(map: PcKeybindMap): {
  map: PcKeybindMap;
  migrated: boolean;
} {
  let next: PcKeybindMap = map;
  let migrated = false;

  const targetDown: PcKeybindSpec = { code: 'KeyQ', key: 'q' };
  if (
    areKeybindsEqual(next.speed_down, LEGACY_SPEED_DOWN_SPEC) &&
    !findKeybindConflict(next, 'speed_down', targetDown)
  ) {
    next = { ...next, speed_down: { ...targetDown } };
    migrated = true;
  }

  const targetUp: PcKeybindSpec = { code: 'KeyE', key: 'e' };
  if (
    areKeybindsEqual(next.speed_up, LEGACY_SPEED_UP_SPEC) &&
    !findKeybindConflict(next, 'speed_up', targetUp)
  ) {
    next = { ...next, speed_up: { ...targetUp } };
    migrated = true;
  }

  return { map: next, migrated };
}

export function loadPcKeybinds(): PcKeybindMap {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return sanitizePcKeybinds(null);
    }
    const raw = window.localStorage.getItem(PC_KEYBINDS_STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(PC_KEYBINDS_QE_MIGRATED_KEY, '1');
      return sanitizePcKeybinds(null);
    }
    const parsed = JSON.parse(raw);
    const sanitized = sanitizePcKeybinds(parsed);
    const alreadyMigrated =
      window.localStorage.getItem(PC_KEYBINDS_QE_MIGRATED_KEY) === '1';
    if (!alreadyMigrated) {
      const { map: migratedMap, migrated } = migrateLegacySpeedKeybinds(sanitized);
      if (migrated) {
        window.localStorage.setItem(
          PC_KEYBINDS_STORAGE_KEY,
          JSON.stringify(migratedMap)
        );
      }
      window.localStorage.setItem(PC_KEYBINDS_QE_MIGRATED_KEY, '1');
      return migratedMap;
    }
    return sanitized;
  } catch {
    return sanitizePcKeybinds(null);
  }
}

export function persistPcKeybinds(map: PcKeybindMap): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(PC_KEYBINDS_STORAGE_KEY, JSON.stringify(map));
    window.localStorage.setItem(PC_KEYBINDS_QE_MIGRATED_KEY, '1');
  } catch {
    // Ignore storage quota or private-mode errors safely.
  }
}

export function buildPcControlBindings(
  keybinds: PcKeybindMap = DEFAULT_PC_KEYBINDS
): readonly PcControlBindingDef[] {
  const slotLabels = PC_KEYBIND_SLOT_IDS.map((id) => formatKeybindLabel(keybinds[id]));
  const isDefaultSlots = slotLabels.every((lbl, idx) => lbl === String(idx + 1));
  const slotSummary = isDefaultSlots ? '1 – 8' : slotLabels.join(' · ');

  return [
    {
      id: 'slot_hotkeys',
      keysLabel: slotSummary,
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
      keysLabel: `Right-Click / ${formatKeybindLabel(keybinds.cancel)}`,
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
      keysLabel: formatKeybindLabel(keybinds.undo),
      actionTitle: 'Undo Last 2 Actions (100% Refund)',
      description:
        'Reverts your last 2 reversible single-click placements, clones, or upgrades with a full cash refund (PC only).',
    },
    {
      id: 'reaim_tower',
      keysLabel: formatKeybindLabel(keybinds.reaim_tower),
      actionTitle: 'Free Re-Aim (Zone / Cone)',
      description:
        'While inspecting an aimed turret or beacon, enter target-reticle mode for free.',
    },
    {
      id: 'tactical_shortcuts',
      keysLabel: `${formatKeybindLabel(keybinds.pause)} · ${formatKeybindLabel(keybinds.call_wave)} · ${formatKeybindLabel(keybinds.reset_view)} · ${formatKeybindLabel(keybinds.manual)} · ${formatKeybindLabel(keybinds.mute)}`,
      actionTitle: 'Pause, Wave, Camera, Manual & Mute',
      description: `Pause (${formatKeybindLabel(keybinds.pause)}), Next Wave (${formatKeybindLabel(keybinds.call_wave)}), Camera Reset (${formatKeybindLabel(keybinds.reset_view)}), Manual (${formatKeybindLabel(keybinds.manual)}), Mute (${formatKeybindLabel(keybinds.mute)}), and Speed (${formatKeybindLabel(keybinds.speed_half)} / ${formatKeybindLabel(keybinds.speed_down)} / ${formatKeybindLabel(keybinds.speed_up)}). Rebindable anytime in Settings → Controls.`,
    },
  ];
}

/**
 * Single source of truth for default PC keyboard & mouse QoL controls.
 * Imported directly by `manualData.ts` so the Field Manual stays automatically in sync.
 */
export const PC_CONTROL_BINDINGS: readonly PcControlBindingDef[] = buildPcControlBindings(
  DEFAULT_PC_KEYBINDS
);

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

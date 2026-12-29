import { BarricadeBranchId, TowerBranchPathId, TowerTrackId } from '../config/types';

/**
 * Maximum number of reversible PC single-click actions held in the Undo stack.
 * When a 3rd action is pushed, the oldest entry is dropped.
 */
export const MAX_UNDO_STACK_SIZE = 2;

export type UndoActionEntry =
  | {
      kind: 'place_tower';
      towerInstanceId: number;
      towerName: string;
      cost: number;
      isClone: boolean;
      mountedOnBarricadeId: number | null;
    }
  | {
      kind: 'place_barricade';
      towerInstanceId: number;
      towerName: string;
      cost: number;
      slotId: string;
    }
  | {
      kind: 'upgrade_track';
      towerInstanceId: number;
      towerName: string;
      cost: number;
      trackId: TowerTrackId;
      prevRank: number;
      prevPerkPath?: TowerBranchPathId | null;
      prevTotalInvested: number;
    }
  | {
      kind: 'specialize_barricade';
      towerInstanceId: number;
      towerName: string;
      cost: number;
      slotId: string;
      branch: BarricadeBranchId;
      prevTotalInvested: number;
      openedLane: boolean;
      wasBlueprint?: boolean;
    }
  | {
      kind: 'upgrade_barricade';
      towerInstanceId: number;
      towerName: string;
      cost: number;
      prevTier: number;
      prevTotalInvested: number;
    }
  | {
      kind: 'buy_barricade_lure';
      towerInstanceId: number;
      towerName: string;
      cost: number;
      prevTotalInvested: number;
    };

/**
 * Pushes a new reversible action onto the stack, keeping only the most recent
 * MAX_UNDO_STACK_SIZE (2) entries.
 */
export function pushUndoAction(
  stack: UndoActionEntry[],
  entry: UndoActionEntry,
  maxSize: number = MAX_UNDO_STACK_SIZE
): UndoActionEntry[] {
  const next = [...stack, entry];
  if (next.length > maxSize) {
    return next.slice(next.length - maxSize);
  }
  return next;
}

/**
 * Removes any Undo entries targeting turrets/barricades that were sold or removed
 * so the stack count stays honest and sold items can never be double-refunded.
 */
export function pruneUndoStackForRemovedTowers(
  stack: UndoActionEntry[],
  removedIds: Iterable<number>
): UndoActionEntry[] {
  const removed = new Set(removedIds);
  if (removed.size === 0 || stack.length === 0) return stack;
  return stack.filter((entry) => !removed.has(entry.towerInstanceId));
}

/**
 * Pops the top Undo entry (or returns null when empty), returning the remaining stack.
 */
export function popUndoAction(stack: UndoActionEntry[]): {
  entry: UndoActionEntry | null;
  remaining: UndoActionEntry[];
} {
  if (stack.length === 0) {
    return { entry: null, remaining: [] };
  }
  return {
    entry: stack[stack.length - 1],
    remaining: stack.slice(0, stack.length - 1),
  };
}

import { WORLD_HEIGHT, WORLD_WIDTH } from '../config/types';

export const CAMERA_MAX_ZOOM_FACTOR = 2.5;
export const CAMERA_FIT_PADDING_WORLD = 28;
export const CAMERA_PAN_PADDING_WORLD = 140;

/**
 * Pure 2D Tactical Camera (`x`, `y`, `zoom`) with clamped pan bounds,
 * focal-point zoom (pinch / wheel), fit-to-viewport reset, and exact
 * inverse screenToWorld / worldToScreen transforms.
 */
export class Camera2D {
  x = WORLD_WIDTH * 0.5;
  y = WORLD_HEIGHT * 0.5;
  zoom = 1;
  minZoom = 0.5;
  maxZoom = 2.5;
  viewWidth = 1000;
  viewHeight = 620;

  private lastOrientationPortrait: boolean | null = null;

  updateViewport(
    viewWidth: number,
    viewHeight: number,
    forceReset = false
  ): void {
    if (viewWidth <= 0 || viewHeight <= 0) return;
    const isPortrait = viewHeight > viewWidth;
    const orientationChanged =
      this.lastOrientationPortrait !== null &&
      this.lastOrientationPortrait !== isPortrait;
    this.lastOrientationPortrait = isPortrait;

    const prevMinZoom = this.minZoom;
    this.viewWidth = viewWidth;
    this.viewHeight = viewHeight;

    const fitW = viewWidth / (WORLD_WIDTH + CAMERA_FIT_PADDING_WORLD * 2);
    const fitH = viewHeight / (WORLD_HEIGHT + CAMERA_FIT_PADDING_WORLD * 2);
    const fitZoom = Math.max(0.15, Math.min(fitW, fitH));

    this.minZoom = fitZoom;
    this.maxZoom = fitZoom * CAMERA_MAX_ZOOM_FACTOR;

    if (forceReset || orientationChanged) {
      this.resetToFit();
    } else {
      // Preserve relative zoom ratio smoothly on non-orientation window resizes
      const rel = prevMinZoom > 0 ? this.zoom / prevMinZoom : 1;
      this.zoom = this.clampZoom(fitZoom * rel);
      this.clampPosition();
    }
  }

  resetToFit(): void {
    this.x = WORLD_WIDTH * 0.5;
    this.y = WORLD_HEIGHT * 0.5;
    this.zoom = this.minZoom;
  }

  getRelativeZoom(): number {
    return this.minZoom > 0 ? this.zoom / this.minZoom : 1;
  }

  isMovedFromDefault(): boolean {
    const zoomDelta = Math.abs(this.getRelativeZoom() - 1);
    const posDelta = Math.hypot(
      this.x - WORLD_WIDTH * 0.5,
      this.y - WORLD_HEIGHT * 0.5
    );
    return zoomDelta > 0.03 || posDelta > 6;
  }

  panByScreenDelta(dxScreen: number, dyScreen: number): void {
    if (this.zoom <= 0) return;
    this.x -= dxScreen / this.zoom;
    this.y -= dyScreen / this.zoom;
    this.clampPosition();
  }

  zoomAtScreenPoint(
    newZoom: number,
    localX: number,
    localY: number
  ): void {
    const clamped = this.clampZoom(newZoom);
    if (Math.abs(clamped - this.zoom) < 0.0001) return;

    // Anchor world point beneath the pointer/pinch midpoint
    const worldBefore = this.screenToWorld(localX, localY);
    this.zoom = clamped;
    this.x = worldBefore.x - (localX - this.viewWidth * 0.5) / this.zoom;
    this.y = worldBefore.y - (localY - this.viewHeight * 0.5) / this.zoom;
    this.clampPosition();
  }

  screenToWorld(localX: number, localY: number): { x: number; y: number } {
    return {
      x: this.x + (localX - this.viewWidth * 0.5) / this.zoom,
      y: this.y + (localY - this.viewHeight * 0.5) / this.zoom,
    };
  }

  worldToScreen(worldX: number, worldY: number): { x: number; y: number } {
    return {
      x: this.viewWidth * 0.5 + (worldX - this.x) * this.zoom,
      y: this.viewHeight * 0.5 + (worldY - this.y) * this.zoom,
    };
  }

  getVisibleWorldBounds(): {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  } {
    const halfW = (this.viewWidth * 0.5) / this.zoom;
    const halfH = (this.viewHeight * 0.5) / this.zoom;
    return {
      minX: this.x - halfW,
      maxX: this.x + halfW,
      minY: this.y - halfH,
      maxY: this.y + halfH,
    };
  }

  private clampZoom(z: number): number {
    return Math.max(this.minZoom, Math.min(this.maxZoom, z));
  }

  private clampPosition(): void {
    const halfVisW = (this.viewWidth * 0.5) / this.zoom;
    const halfVisH = (this.viewHeight * 0.5) / this.zoom;

    const paddedMinX = -CAMERA_PAN_PADDING_WORLD;
    const paddedMaxX = WORLD_WIDTH + CAMERA_PAN_PADDING_WORLD;
    const paddedMinY = -CAMERA_PAN_PADDING_WORLD;
    const paddedMaxY = WORLD_HEIGHT + CAMERA_PAN_PADDING_WORLD;

    // If the viewport is wider than padded map bounds, allow gentle centering slack
    const minCamX = Math.min(WORLD_WIDTH * 0.5, paddedMinX + halfVisW * 0.5);
    const maxCamX = Math.max(WORLD_WIDTH * 0.5, paddedMaxX - halfVisW * 0.5);
    const minCamY = Math.min(WORLD_HEIGHT * 0.5, paddedMinY + halfVisH * 0.5);
    const maxCamY = Math.max(WORLD_HEIGHT * 0.5, paddedMaxY - halfVisH * 0.5);

    this.x = Math.max(minCamX, Math.min(maxCamX, this.x));
    this.y = Math.max(minCamY, Math.min(maxCamY, this.y));
  }
}

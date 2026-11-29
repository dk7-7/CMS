import type { AlignmentGuide, BoundingBox } from '../../../types/builder';

interface SnapResult {
  x: number;
  y: number;
  guides: AlignmentGuide[];
}

interface ResizeSnapResult {
  width: number;
  height: number;
  guides: AlignmentGuide[];
}

const SNAP_THRESHOLD = 6; // pixels

/**
 * Snapping math engine for free positioning and alignment guides.
 */
export function calculateSnapping(
  x: number,
  y: number,
  width: number,
  height: number,
  otherBoxes: BoundingBox[],
  canvasWidth: number,
  canvasHeight: number,
  gridSize: number = 8
): SnapResult {
  let snappedX = x;
  let snappedY = y;
  const guides: AlignmentGuide[] = [];

  // 1. Grid Snapping
  if (gridSize > 0) {
    const gridX = Math.round(x / gridSize) * gridSize;
    if (Math.abs(x - gridX) <= SNAP_THRESHOLD) {
      snappedX = gridX;
    }
    const gridY = Math.round(y / gridSize) * gridSize;
    if (Math.abs(y - gridY) <= SNAP_THRESHOLD) {
      snappedY = gridY;
    }
  }

  // 2. Canvas Center Snapping
  const elementCenterX = snappedX + width / 2;
  const canvasCenterX = canvasWidth / 2;
  if (Math.abs(elementCenterX - canvasCenterX) <= SNAP_THRESHOLD) {
    snappedX = canvasCenterX - width / 2;
    guides.push({
      type: 'vertical',
      coordinate: canvasCenterX,
      start: 0,
      end: canvasHeight,
    });
  }

  // 3. Other Element Alignment (Edges & Center)
  for (const box of otherBoxes) {
    const targetCenterX = box.x + box.width / 2;
    const targetCenterY = box.y + box.height / 2;

    // Horizontal Alignment (Vertical Guidelines)
    // Left-to-Left
    if (Math.abs(snappedX - box.x) <= SNAP_THRESHOLD) {
      snappedX = box.x;
      guides.push({
        type: 'vertical',
        coordinate: box.x,
        start: Math.min(snappedY, box.y),
        end: Math.max(snappedY + height, box.y + box.height),
      });
    }
    // Right-to-Right
    else if (Math.abs(snappedX + width - (box.x + box.width)) <= SNAP_THRESHOLD) {
      snappedX = box.x + box.width - width;
      guides.push({
        type: 'vertical',
        coordinate: box.x + box.width,
        start: Math.min(snappedY, box.y),
        end: Math.max(snappedY + height, box.y + box.height),
      });
    }
    // Center-to-Center
    else if (Math.abs(snappedX + width / 2 - targetCenterX) <= SNAP_THRESHOLD) {
      snappedX = targetCenterX - width / 2;
      guides.push({
        type: 'vertical',
        coordinate: targetCenterX,
        start: Math.min(snappedY, box.y),
        end: Math.max(snappedY + height, box.y + box.height),
      });
    }

    // Vertical Alignment (Horizontal Guidelines)
    // Top-to-Top
    if (Math.abs(snappedY - box.y) <= SNAP_THRESHOLD) {
      snappedY = box.y;
      guides.push({
        type: 'horizontal',
        coordinate: box.y,
        start: Math.min(snappedX, box.x),
        end: Math.max(snappedX + width, box.x + box.width),
      });
    }
    // Bottom-to-Bottom
    else if (Math.abs(snappedY + height - (box.y + box.height)) <= SNAP_THRESHOLD) {
      snappedY = box.y + box.height - height;
      guides.push({
        type: 'horizontal',
        coordinate: box.y + box.height,
        start: Math.min(snappedX, box.x),
        end: Math.max(snappedX + width, box.x + box.width),
      });
    }
    // Center-to-Center
    else if (Math.abs(snappedY + height / 2 - targetCenterY) <= SNAP_THRESHOLD) {
      snappedY = targetCenterY - height / 2;
      guides.push({
        type: 'horizontal',
        coordinate: targetCenterY,
        start: Math.min(snappedX, box.x),
        end: Math.max(snappedX + width, box.x + box.width),
      });
    }
  }

  return { x: snappedX, y: snappedY, guides };
}

/**
 * Snap width and height during resizing.
 */
export function calculateResizeSnapping(
  width: number,
  height: number,
  gridSize: number = 8
): ResizeSnapResult {
  let snappedW = width;
  let snappedH = height;

  if (gridSize > 0) {
    const gridW = Math.round(width / gridSize) * gridSize;
    if (Math.abs(width - gridW) <= SNAP_THRESHOLD) {
      snappedW = gridW;
    }
    const gridH = Math.round(height / gridSize) * gridSize;
    if (Math.abs(height - gridH) <= SNAP_THRESHOLD) {
      snappedH = gridH;
    }
  }

  return { width: Math.max(20, snappedW), height: Math.max(20, snappedH), guides: [] };
}

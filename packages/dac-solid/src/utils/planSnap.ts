import { evaluateExpression } from '@aeckit/dac-json-solver';

export interface SnapPlanPointOptions {
  x: number;
  y: number;
  anchorX?: number;
  anchorY?: number;
  shiftKey?: boolean;
  doc?: any;
  excludeComponentId?: string;
  resolvedParams?: Record<string, any>;
  snapTolerance?: number;
}

export interface SnapPlanPointResult {
  x: number;
  y: number;
  snappedTo: 'endpoint' | 'grid' | 'ortho' | null;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function evalNum(val: unknown, params: Record<string, any>): number | null {
  if (val === undefined || val === null || val === '') return null;
  const n = Number(evaluateExpression(val, params));
  return isNaN(n) ? null : n;
}

/**
 * Snaps a dragged plan point to Shift-orthogonal axes, nearby wall endpoints,
 * and CAD::Plan::Grid lines (X to vertical grids, Y to horizontal grids).
 */
export function snapPlanPoint({
  x,
  y,
  anchorX,
  anchorY,
  shiftKey = false,
  doc,
  excludeComponentId,
  resolvedParams = {},
  snapTolerance = 6,
}: SnapPlanPointOptions): SnapPlanPointResult {
  let sx = x;
  let sy = y;
  let snappedTo: SnapPlanPointResult['snappedTo'] = null;

  // 1. Shift-ortho lock
  if (shiftKey && anchorX !== undefined && anchorY !== undefined) {
    if (Math.abs(sx - anchorX) >= Math.abs(sy - anchorY)) {
      sy = anchorY;
    } else {
      sx = anchorX;
    }
    snappedTo = 'ortho';
  }

  const geometry = Array.isArray(doc?.geometry) ? doc.geometry : [];

  // 2. Snap to nearby wall endpoints (highest geometric priority)
  let bestDist = snapTolerance;
  let bestEndpoint: [number, number] | null = null;
  for (const item of geometry) {
    if (!item || (item.type !== 'CAD::Plan::Wall' && item.type !== 'Wall')) continue;
    if (excludeComponentId && item.componentId === excludeComponentId) continue;

    const pairs: Array<[unknown, unknown]> = [
      [item.x1, item.y1],
      [item.x2, item.y2],
    ];
    for (const [rx, ry] of pairs) {
      const px = evalNum(rx, resolvedParams);
      const py = evalNum(ry, resolvedParams);
      if (px === null || py === null) continue;
      const d = Math.hypot(sx - px, sy - py);
      if (d <= bestDist) {
        bestDist = d;
        bestEndpoint = [px, py];
      }
    }
  }

  if (bestEndpoint) {
    return {
      x: round2(bestEndpoint[0]),
      y: round2(bestEndpoint[1]),
      snappedTo: 'endpoint',
    };
  }

  // 3. Snap X to vertical grids and Y to horizontal grids
  let bestGridDx = snapTolerance;
  let bestGridX: number | null = null;
  let bestGridDy = snapTolerance;
  let bestGridY: number | null = null;

  for (const item of geometry) {
    if (!item || (item.type !== 'CAD::Plan::Grid' && item.type !== 'Grid')) continue;
    const pos = evalNum(item.position, resolvedParams);
    if (pos === null) continue;

    if (item.orientation === 'vertical' || !item.orientation) {
      const dx = Math.abs(sx - pos);
      if (dx <= bestGridDx) {
        bestGridDx = dx;
        bestGridX = pos;
      }
    } else if (item.orientation === 'horizontal') {
      const dy = Math.abs(sy - pos);
      if (dy <= bestGridDy) {
        bestGridDy = dy;
        bestGridY = pos;
      }
    }
  }

  if (bestGridX !== null) {
    sx = bestGridX;
    snappedTo = 'grid';
  }
  if (bestGridY !== null) {
    sy = bestGridY;
    snappedTo = 'grid';
  }

  return {
    x: round2(sx),
    y: round2(sy),
    snappedTo,
  };
}

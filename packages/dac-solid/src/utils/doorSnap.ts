import {
  computeDoorPlacement,
  evaluatePlanWalls,
  extractPlanGrids,
  type EvaluatedWall,
} from '@aeckit/dac-json-solver';

export const STANDARD_DOOR_WIDTHS = [24, 28, 30, 32, 36, 42, 48, 60, 72] as const;

export function findEvaluatedHostWall(
  door: any,
  doc: any,
  globalParams: Record<string, any>
): EvaluatedWall | null {
  if (!door?.hostWallId || !Array.isArray(doc?.geometry)) return null;
  const walls = evaluatePlanWalls(doc.geometry, doc, globalParams);
  return walls.find((w) => w.componentId === door.hostWallId) ?? null;
}

export interface SlideDoorParams {
  door: any;
  doc: any;
  initialOffset: number;
  dx: number;
  dy: number;
  globalParams: Record<string, any>;
  shiftKey?: boolean;
  gridSnapRadius?: number;
}

/**
 * Projects a pointer drag delta (SVG dx, dy) onto the host wall axis,
 * clamps the door opening within the wall bounds, and snaps to midpoint/grids/1" increments.
 */
export function computeSlidDoorOffset({
  door,
  doc,
  initialOffset,
  dx,
  dy,
  globalParams,
  shiftKey = false,
  gridSnapRadius = 4,
}: SlideDoorParams): number {
  const wall = findEvaluatedHostWall(door, doc, globalParams);
  if (!wall || wall.length <= 1e-6) return initialOffset;

  const placement = computeDoorPlacement(
    { ...door, offset: initialOffset },
    wall,
    doc ?? {},
    globalParams
  );

  // Convert SVG dy (+down) to Cartesian (+up)
  const deltaAlong = dx * wall.tx + -dy * wall.ty;
  const halfW = placement.width / 2;
  const minCenter = Math.min(halfW, wall.length / 2);
  const maxCenter = Math.max(wall.length - halfW, wall.length / 2);

  let nextCenter = Math.max(minCenter, Math.min(maxCenter, placement.centerAlong + deltaAlong));

  if (!shiftKey) {
    let snapped = false;
    // 1. Snap to wall midpoint
    if (Math.abs(nextCenter - wall.length / 2) <= gridSnapRadius) {
      nextCenter = wall.length / 2;
      snapped = true;
    }

    // 2. Snap to intersecting orthogonal gridlines
    if (!snapped && Array.isArray(doc?.geometry)) {
      const { grids } = extractPlanGrids(doc.geometry, globalParams);
      for (const g of grids) {
        let hitAlong: number | null = null;
        if (g.orientation === 'vertical' && g.position !== undefined && Math.abs(wall.tx) > 0.2) {
          hitAlong = (g.position - wall.x1) / wall.tx;
        } else if (g.orientation === 'horizontal' && g.position !== undefined && Math.abs(wall.ty) > 0.2) {
          hitAlong = (g.position - wall.y1) / wall.ty;
        }
        if (hitAlong !== null && hitAlong >= minCenter && hitAlong <= maxCenter) {
          if (Math.abs(nextCenter - hitAlong) <= gridSnapRadius) {
            nextCenter = hitAlong;
            snapped = true;
            break;
          }
        }
      }
    }

    // 3. Snap to 1" increments
    if (!snapped) {
      nextCenter = Math.round(nextCenter);
      nextCenter = Math.max(minCenter, Math.min(maxCenter, nextCenter));
    }
  }

  // Convert target centerAlong back to door's (offsetFrom, anchor) representation
  const anchor = door.anchor ?? 'center';
  const offsetFrom = door.offsetFrom ?? 'center';
  let refPos = nextCenter;
  if (anchor === 'start') refPos = nextCenter - halfW;
  else if (anchor === 'end') refPos = nextCenter + halfW;

  let nextOffset = refPos - wall.length / 2;
  if (offsetFrom === 'start') nextOffset = refPos;
  else if (offsetFrom === 'end') nextOffset = wall.length - refPos;

  return Math.round(nextOffset * 100) / 100;
}

export interface ResizeDoorWidthParams {
  door: any;
  doc: any;
  initialWidth: number;
  end: 'start' | 'end';
  dx: number;
  dy: number;
  globalParams: Record<string, any>;
  shiftKey?: boolean;
}

/**
 * Computes a resized door width when dragging its start or end jamb handle along the host wall,
 * snapping to standard architectural door widths (24", 28", 30", 32", 36", 42", 48", 60", 72").
 */
export function computeResizedDoorWidth({
  door,
  doc,
  initialWidth,
  end,
  dx,
  dy,
  globalParams,
  shiftKey = false,
}: ResizeDoorWidthParams): number {
  const wall = findEvaluatedHostWall(door, doc, globalParams);
  if (!wall || wall.length <= 1e-6) return initialWidth;

  const deltaAlong = dx * wall.tx + -dy * wall.ty;
  const anchor = door.anchor ?? 'center';
  const mult = anchor === 'center' ? 2 : 1;
  const signedDelta = end === 'end' ? deltaAlong : -deltaAlong;

  let nextWidth = Math.max(12, Math.min(wall.length, initialWidth + signedDelta * mult));

  if (!shiftKey) {
    let matched = false;
    for (const std of STANDARD_DOOR_WIDTHS) {
      if (Math.abs(nextWidth - std) <= 2 && std <= wall.length) {
        nextWidth = std;
        matched = true;
        break;
      }
    }
    if (!matched) {
      nextWidth = Math.round(nextWidth);
    }
  }

  return Math.round(nextWidth * 100) / 100;
}

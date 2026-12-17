import { resolveScaleMultiplier } from '@aeckit/dac-json-solver';
import { computeNextConstructLength, toFiniteNumber } from './gizmoMath';
import {
  isDoorGizmoType,
  isGridGizmoType,
  isLinearArrayGizmoType,
  isWallGizmoType,
  supportsEightWayResize,
  usesCenterCoordinates,
} from './gizmoCapabilities';
import { snapPlanPoint } from './planSnap';
import { computeResizedDoorWidth, computeSlidDoorOffset } from './doorSnap';

export interface GizmoDragInitialState {
  x: number;
  y: number;
  w: number;
  h: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cx: number;
  cy: number;
  r: number;
  dx: number;
  dy: number;
  offset: number;
  position: number;
  cropX?: number;
  cropY?: number;
  points: any[];
}

export interface ConstructLengthMeta {
  initialLength: number;
  rotDeg: number;
  scaleFactor: number;
  min?: number;
  max?: number;
  step?: number;
}

export interface ApplyGizmoDragParams {
  mode: string;
  shape: any;
  initial: GizmoDragInitialState;
  dx: number;
  dy: number;
  globalParams: Record<string, any>;
  selectedEl?: Element | null;
  constructLengthMeta: ConstructLengthMeta | null;
  doc?: any;
  shiftKey?: boolean;
  altKey?: boolean;
  moveWallEndpoint?: (
    id: string,
    end: 'start' | 'end',
    x: number,
    y: number,
    options?: { moveConnectedCorners?: boolean; isTransient?: boolean }
  ) => void;
  moveDoorAlongWall?: (
    id: string,
    nextOffset: number,
    options?: { isTransient?: boolean }
  ) => void;
  updateShape: (id: string, properties: any, isTransient?: boolean) => void;
}

/**
 * Computes and applies transient geometry mutations for a SelectionGizmo pointer drag.
 */
export function applyGizmoDragDelta({
  mode,
  shape,
  initial,
  dx,
  dy,
  globalParams,
  selectedEl,
  constructLengthMeta,
  doc,
  shiftKey = false,
  altKey = false,
  moveWallEndpoint,
  moveDoorAlongWall,
  updateShape,
}: ApplyGizmoDragParams): void {
  const isCircleShape = shape.type === 'Circle' || shape.type === 'CAD::Shape::Circle';
  const isPolylineShape = shape.type === 'Polyline' || shape.type === 'CAD::Shape::Polyline';
  const isLineShape = shape.type === 'Line' || shape.type === 'CAD::Shape::Line';
  const isDimShape = shape.type === 'Dimension' || shape.type === 'CAD::Annotation::Dimension';
  const isWallShape = isWallGizmoType(shape.type);
  const isGridShape = isGridGizmoType(shape.type);
  const isDoorShape = isDoorGizmoType(shape.type);

  if (mode === 'door-slide' || (mode === 'move' && isDoorShape)) {
    const nextOffset = computeSlidDoorOffset({
      door: shape,
      doc,
      initialOffset: initial.offset,
      dx,
      dy,
      globalParams,
      shiftKey,
    });
    if (moveDoorAlongWall) {
      moveDoorAlongWall(shape.componentId, nextOffset, { isTransient: true });
    } else {
      updateShape(shape.componentId, { offset: nextOffset }, true);
    }
    return;
  }

  if (mode === 'door-width-start' || mode === 'door-width-end') {
    const fallbackWidth =
      initial.w > 0
        ? initial.w
        : toFiniteNumber(
            shape.doorType ? doc?.doorTypes?.[shape.doorType]?.width : undefined,
            globalParams,
            36
          );
    const nextWidth = computeResizedDoorWidth({
      door: shape,
      doc,
      initialWidth: fallbackWidth,
      end: mode === 'door-width-start' ? 'start' : 'end',
      dx,
      dy,
      globalParams,
      shiftKey,
    });
    updateShape(shape.componentId, { width: nextWidth }, true);
    return;
  }

  if (mode === 'move') {
    if (isLineShape || isDimShape || isWallShape) {
      updateShape(shape.componentId, {
        x1: initial.x1 + dx,
        y1: initial.y1 - dy,
        x2: initial.x2 + dx,
        y2: initial.y2 - dy,
      }, true);
    } else if (isGridShape) {
      if (shape.orientation === 'horizontal') {
        updateShape(shape.componentId, { position: initial.position - dy }, true);
      } else if (shape.orientation === 'angled') {
        updateShape(shape.componentId, {
          x1: initial.x1 + dx,
          y1: initial.y1 - dy,
          x2: initial.x2 + dx,
          y2: initial.y2 - dy,
        }, true);
      } else {
        updateShape(shape.componentId, { position: initial.position + dx }, true);
      }
    } else if (usesCenterCoordinates(shape.type)) {
      updateShape(shape.componentId, { cx: initial.cx + dx, cy: initial.cy - dy }, true);
    } else if (isLinearArrayGizmoType(shape.type)) {
      return;
    } else if (isPolylineShape) {
      const newPoints = initial.points.map((pt: any) => {
        const px = toFiniteNumber(pt[0], globalParams, 0) + dx;
        const py = toFiniteNumber(pt[1], globalParams, 0) - dy;
        return [px, py];
      });
      updateShape(shape.componentId, { points: newPoints }, true);
    } else {
      updateShape(shape.componentId, { x: initial.x + dx, y: initial.y - dy }, true);
    }
    return;
  }

  if (mode === 'construct-length') {
    if (!constructLengthMeta) return;
    const nextLength = computeNextConstructLength({
      initialLength: constructLengthMeta.initialLength,
      dx,
      dy,
      rotDeg: constructLengthMeta.rotDeg,
      scaleFactor: constructLengthMeta.scaleFactor,
      min: constructLengthMeta.min,
      max: constructLengthMeta.max,
      step: constructLengthMeta.step,
    });
    updateShape(
      shape.componentId,
      {
        parameterOverrides: {
          ...(shape.parameterOverrides || {}),
          length: nextLength,
        },
      },
      true
    );
    return;
  }

  if (mode === 'wall-start' || mode === 'wall-end') {
    const isStart = mode === 'wall-start';
    const rawX = (isStart ? initial.x1 : initial.x2) + dx;
    const rawY = (isStart ? initial.y1 : initial.y2) - dy;
    const anchorX = isStart ? initial.x2 : initial.x1;
    const anchorY = isStart ? initial.y2 : initial.y1;
    const snapped = snapPlanPoint({
      x: rawX,
      y: rawY,
      anchorX,
      anchorY,
      shiftKey,
      doc,
      excludeComponentId: shape.componentId,
      resolvedParams: globalParams,
    });

    if (moveWallEndpoint) {
      moveWallEndpoint(shape.componentId, isStart ? 'start' : 'end', snapped.x, snapped.y, {
        moveConnectedCorners: !altKey,
        isTransient: true,
      });
    } else {
      updateShape(
        shape.componentId,
        isStart ? { x1: snapped.x, y1: snapped.y } : { x2: snapped.x, y2: snapped.y },
        true
      );
    }
    return;
  }

  if (mode === 'line-start' || mode === 'dim-start') {
    updateShape(shape.componentId, { x1: initial.x1 + dx, y1: initial.y1 - dy }, true);
    return;
  }
  if (mode === 'line-end' || mode === 'dim-end') {
    updateShape(shape.componentId, { x2: initial.x2 + dx, y2: initial.y2 - dy }, true);
    return;
  }

  if (mode.startsWith('poly-vertex-')) {
    const vIdx = parseInt(mode.replace('poly-vertex-', ''), 10);
    if (!isNaN(vIdx) && initial.points[vIdx]) {
      const newPoints = initial.points.map((pt: any, i: number) => {
        if (i === vIdx) {
          const px = toFiniteNumber(pt[0], globalParams, 0) + dx;
          const py = toFiniteNumber(pt[1], globalParams, 0) - dy;
          return [Math.round(px * 100) / 100, Math.round(py * 100) / 100];
        }
        return pt;
      });
      updateShape(shape.componentId, { points: newPoints }, true);
    }
    return;
  }

  if (mode.startsWith('poly-midpoint-')) {
    const segIdx = parseInt(mode.replace('poly-midpoint-', ''), 10);
    if (!isNaN(segIdx) && initial.points[segIdx]) {
      const pA = initial.points[segIdx];
      const nextIdx = (segIdx + 1) % initial.points.length;
      const pB = initial.points[nextIdx];
      const mx = (toFiniteNumber(pA[0], globalParams, 0) + toFiniteNumber(pB[0], globalParams, 0)) / 2;
      const my = (toFiniteNumber(pA[1], globalParams, 0) + toFiniteNumber(pB[1], globalParams, 0)) / 2;
      const clonedPts = [...initial.points];
      clonedPts.splice(segIdx + 1, 0, [Math.round((mx + dx) * 100) / 100, Math.round((my - dy) * 100) / 100]);
      updateShape(shape.componentId, { points: clonedPts }, true);
    }
    return;
  }

  if (mode === 'dim-offset') {
    const vX = initial.x2 - initial.x1;
    const vY = initial.y2 - initial.y1;
    const len = Math.hypot(vX, vY);
    if (len > 0.001) {
      const dimLine = selectedEl?.querySelector('.dimension-main-line') as SVGLineElement | null;
      const scale = parseFloat(dimLine?.getAttribute('data-scale') || '1');
      const ux = vX / len;
      const uy = -vY / len;
      const nx = -uy;
      const ny = ux;
      const proj = dx * (-nx) + dy * (-ny);
      const deltaOffset = proj * 72 * scale;
      updateShape(shape.componentId, { offset: Math.round(initial.offset + deltaOffset) }, true);
    }
    return;
  }

  if (mode === 'leader-anchor') {
    updateShape(shape.componentId, {
      x: initial.x + dx,
      y: initial.y - dy,
      dx: initial.dx - dx,
      dy: initial.dy + dy,
    }, true);
    return;
  }

  if (mode === 'leader-landing') {
    updateShape(shape.componentId, {
      dx: initial.dx + dx,
      dy: initial.dy - dy,
    }, true);
    return;
  }

  if (!supportsEightWayResize(shape.type)) return;

  if (isCircleShape) {
    let dr = 0;
    if (mode.includes('e')) dr = dx;
    else if (mode.includes('w')) dr = -dx;
    else if (mode.includes('s')) dr = dy;
    else if (mode.includes('n')) dr = -dy;

    const newR = Math.max(0.1, initial.r + dr);
    updateShape(shape.componentId, { r: newR }, true);
    return;
  }

  let newX = initial.x;
  let newY = initial.y;
  let newW = initial.w;
  let newH = initial.h;
  const isViewport = shape.type === 'CAD::Viewport';

  if (mode.includes('w')) {
    newX = initial.x + dx;
    newW = initial.w - dx;
  }
  if (mode.includes('e')) {
    newW = initial.w + dx;
  }
  if (mode.includes('n')) {
    newH = initial.h - dy;
  }
  if (mode.includes('s')) {
    newY = initial.y - dy;
    newH = initial.h + dy;
  }

  const minSize = 0.1;
  if (newW < minSize) {
    if (mode.includes('w')) newX -= (minSize - newW);
    newW = minSize;
  }
  if (newH < minSize) {
    if (mode.includes('s')) newY -= (minSize - newH);
    newH = minSize;
  }

  const updatePayload: any = {};
  if (mode.includes('w')) updatePayload.x = newX;
  if (mode.includes('s')) updatePayload.y = newY;
  if (mode.includes('w') || mode.includes('e')) updatePayload.width = newW;
  if (mode.includes('n') || mode.includes('s')) updatePayload.height = newH;

  if (isViewport) {
    const scale = resolveScaleMultiplier(shape.scale || '1:1');
    let cropX = initial.cropX || 0;
    let cropY = initial.cropY || 0;
    const effDx = newX - initial.x;
    const effDy = initial.y - newY;

    if (mode.includes('w')) cropX += effDx / scale;
    if (mode.includes('s')) cropY -= effDy / scale;

    if (mode.includes('w')) updatePayload.cropX = cropX;
    if (mode.includes('s')) updatePayload.cropY = cropY;
  }

  if (Object.keys(updatePayload).length > 0) {
    updateShape(shape.componentId, updatePayload, true);
  }
}

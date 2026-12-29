import type {
  DiagnosticWarning,
  GeometryPrimitive,
  PlanDocument,
  SolvedPrimitive,
} from './types';
import type {
  WallDefaults,
  WallExteriorSide,
  WallJustification,
  WallRole,
  WallType,
} from '@aeckit/dac-schema';
import { evaluateExpression, evaluateStringTemplate } from './expressions';
import { isShapeVisible } from './visibility';

export function isWallType(type?: string): boolean {
  return type === 'CAD::Plan::Wall' || type === 'Wall';
}

export interface ResolvedWallLayer {
  name: string;
  role: string;
  thickness: number;
  /** Signed distance from baseline along left normal for this layer's outer edge */
  leftOffset: number;
  /** Signed distance from baseline along left normal for this layer's inner edge */
  rightOffset: number;
  fill?: string;
  hatch?: string;
  hatchScale?: number;
  strokeWidth?: number;
}

export interface EvaluatedWall {
  componentId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  length: number;
  tx: number;
  ty: number;
  /** Left normal (-ty, tx) */
  nx: number;
  ny: number;
  role: WallRole;
  wallType?: string;
  totalThickness: number;
  coreStart: number;
  coreEnd: number;
  justification: WallJustification;
  requestedExteriorSide: WallExteriorSide;
  resolvedExteriorSide: 'left' | 'right';
  justificationOffset: number;
  /** Signed distance along left normal to the left-most face of the wall */
  leftOffset: number;
  /** Signed distance along left normal to the right-most face of the wall */
  rightOffset: number;
  layers: ResolvedWallLayer[];
  color: string;
  strokeWidth: number;
  strokeDasharray?: string;
  fill?: string;
  hatch?: string;
  hatchScale?: number;
  visible: boolean;
  warnings: DiagnosticWarning[];
}

const SNAP_EPS = 1e-3;

function ptKey(x: number, y: number): string {
  return `${Math.round(x / SNAP_EPS)},${Math.round(y / SNAP_EPS)}`;
}

/**
 * Detects outward exterior side ('left' or 'right' relative to each wall's P1 -> P2 direction)
 * for exterior walls forming closed perimeter loops using the signed shoelace area.
 * Walls not part of a closed loop default to 'left' (clockwise perimeter convention).
 */
export function detectAutoExteriorSides(
  walls: Array<{ componentId: string; x1: number; y1: number; x2: number; y2: number; role: WallRole }>
): Map<string, 'left' | 'right'> {
  const result = new Map<string, 'left' | 'right'>();
  const exteriorWalls = walls.filter((w) => w.role === 'exterior');
  if (exteriorWalls.length < 3) return result;

  interface Edge {
    wallId: string;
    fromKey: string;
    toKey: string;
    fromPt: [number, number];
    toPt: [number, number];
    reversed: boolean;
  }

  const adj = new Map<string, Edge[]>();
  const addEdge = (e: Edge) => {
    const list = adj.get(e.fromKey) ?? [];
    list.push(e);
    adj.set(e.fromKey, list);
  };

  for (const w of exteriorWalls) {
    const k1 = ptKey(w.x1, w.y1);
    const k2 = ptKey(w.x2, w.y2);
    if (k1 === k2) continue;
    addEdge({ wallId: w.componentId, fromKey: k1, toKey: k2, fromPt: [w.x1, w.y1], toPt: [w.x2, w.y2], reversed: false });
    addEdge({ wallId: w.componentId, fromKey: k2, toKey: k1, fromPt: [w.x2, w.y2], toPt: [w.x1, w.y1], reversed: true });
  }

  const visitedWalls = new Set<string>();

  for (const startWall of exteriorWalls) {
    if (visitedWalls.has(startWall.componentId)) continue;
    const startKey = ptKey(startWall.x1, startWall.y1);
    const nextKey = ptKey(startWall.x2, startWall.y2);
    if (startKey === nextKey) continue;

    // Walk a simple cycle starting along startWall (startKey -> nextKey)
    const loopEdges: Edge[] = [
      {
        wallId: startWall.componentId,
        fromKey: startKey,
        toKey: nextKey,
        fromPt: [startWall.x1, startWall.y1],
        toPt: [startWall.x2, startWall.y2],
        reversed: false,
      },
    ];
    const usedInWalk = new Set<string>([startWall.componentId]);
    let currKey = nextKey;
    let closed = false;

    for (let step = 0; step < exteriorWalls.length; step++) {
      if (currKey === startKey && loopEdges.length >= 3) {
        closed = true;
        break;
      }
      const candidates = (adj.get(currKey) ?? []).filter((e) => !usedInWalk.has(e.wallId));
      if (candidates.length === 0) break;
      const chosen = candidates[0];
      loopEdges.push(chosen);
      usedInWalk.add(chosen.wallId);
      currKey = chosen.toKey;
    }

    if (!closed) continue;

    // Signed shoelace area: A > 0 => CCW (outward = right), A < 0 => CW (outward = left)
    let area2 = 0;
    for (const e of loopEdges) {
      area2 += e.fromPt[0] * e.toPt[1] - e.toPt[0] * e.fromPt[1];
    }
    if (Math.abs(area2) < 1e-6) continue;

    const outwardForLoopEdge: 'left' | 'right' = area2 < 0 ? 'left' : 'right';
    for (const e of loopEdges) {
      visitedWalls.add(e.wallId);
      const sideForWall: 'left' | 'right' = e.reversed
        ? outwardForLoopEdge === 'left'
          ? 'right'
          : 'left'
        : outwardForLoopEdge;
      result.set(e.wallId, sideForWall);
    }
  }

  return result;
}

/**
 * Computes signed offsets along the wall's left normal (-ty, tx) for outer/inner faces
 * and each composite layer band.
 */
export function computeWallFaceOffsets(
  justification: WallJustification,
  totalThickness: number,
  coreStart: number,
  coreEnd: number,
  exteriorSide: 'left' | 'right',
  justificationOffset: number
): { leftOffset: number; rightOffset: number; dExtAlongExt: number } {
  if (justification === 'left') {
    return {
      leftOffset: 0 + justificationOffset,
      rightOffset: -totalThickness + justificationOffset,
      dExtAlongExt: exteriorSide === 'left' ? justificationOffset : totalThickness - justificationOffset,
    };
  }
  if (justification === 'right') {
    return {
      leftOffset: totalThickness + justificationOffset,
      rightOffset: 0 + justificationOffset,
      dExtAlongExt: exteriorSide === 'left' ? totalThickness + justificationOffset : -justificationOffset,
    };
  }

  let dExt = 0;
  switch (justification) {
    case 'exteriorFace':
      dExt = 0;
      break;
    case 'coreExterior':
      dExt = coreStart;
      break;
    case 'center':
      dExt = totalThickness / 2;
      break;
    case 'coreCenter':
      dExt = (coreStart + coreEnd) / 2;
      break;
    case 'coreInterior':
      dExt = coreEnd;
      break;
    case 'interiorFace':
      dExt = totalThickness;
      break;
  }

  dExt += justificationOffset;
  const dInt = dExt - totalThickness;

  if (exteriorSide === 'left') {
    return { leftOffset: dExt, rightOffset: dInt, dExtAlongExt: dExt };
  }
  // exteriorSide === 'right' => exterior normal is -leftNormal
  return { leftOffset: -dInt, rightOffset: -dExt, dExtAlongExt: dExt };
}

/**
 * Evaluates all visible Wall primitives in a plan document (resolving wallDefaults,
 * wallTypes layers, justification offsets, and 'auto' exterior side orientation).
 */
export function evaluatePlanWalls(
  geometry: GeometryPrimitive[],
  doc: Pick<PlanDocument, 'wallDefaults' | 'wallTypes'>,
  params: Record<string, any>
): EvaluatedWall[] {
  const wallDefaults: Partial<WallDefaults> = doc.wallDefaults ?? {};
  const wallTypes: Record<string, WallType> = doc.wallTypes ?? {};
  const defaultThickness = Number(evaluateExpression(wallDefaults.defaultThickness ?? 5.5, params)) || 5.5;

  const prelim: Array<{
    raw: any;
    componentId: string;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    role: WallRole;
    wallTypeDef?: WallType;
    visible: boolean;
    warnings: DiagnosticWarning[];
  }> = [];

  let autoIndex = 0;
  for (const shape of geometry) {
    if (!isWallType(shape.type)) continue;
    const s: any = shape;
    const visible = isShapeVisible(s, params);

    const warnings: DiagnosticWarning[] = [];
    const cid = String(s.componentId || `wall_${autoIndex++}`);
    if (!s.componentId) {
      warnings.push({ componentId: cid, message: 'Missing componentId. Interactivity may be unstable.' });
    }

    const x1 = Number(evaluateExpression(s.x1 ?? 0, params));
    const y1 = Number(evaluateExpression(s.y1 ?? 0, params));
    const x2 = Number(evaluateExpression(s.x2 ?? 0, params));
    const y2 = Number(evaluateExpression(s.y2 ?? 0, params));

    const wallTypeDef = s.wallType ? wallTypes[s.wallType] : undefined;
    if (s.wallType && !wallTypeDef) {
      warnings.push({ componentId: cid, message: `Unknown wallType "${s.wallType}". Falling back to single layer.` });
    }

    const role: WallRole = s.role ?? wallTypeDef?.defaultRole ?? 'interior';
    prelim.push({ raw: s, componentId: cid, x1, y1, x2, y2, role, wallTypeDef, visible, warnings });
  }

  const autoSides = detectAutoExteriorSides(prelim);

  return prelim.map((item) => {
    const s = item.raw;
    const dx = item.x2 - item.x1;
    const dy = item.y2 - item.y1;
    const length = Math.hypot(dx, dy);
    const tx = length > 1e-6 ? dx / length : 1;
    const ty = length > 1e-6 ? dy / length : 0;
    const nx = -ty;
    const ny = tx;

    if (length <= 1e-6) {
      item.warnings.push({ componentId: item.componentId, message: 'Wall has zero length.' });
    }

    const rawColor = s.color !== undefined ? evaluateStringTemplate(s.color, params) : '';
    const color = rawColor === 'auto' ? '' : rawColor;
    const strokeWidth = s.strokeWidth !== undefined ? Number(evaluateExpression(s.strokeWidth, params)) : 2;
    const strokeDasharray = s.strokeDasharray !== undefined ? evaluateStringTemplate(s.strokeDasharray, params) : undefined;
    const rawFill = s.fill !== undefined ? evaluateStringTemplate(s.fill, params) : undefined;
    const fill = rawFill === 'auto' ? '' : rawFill;
    const hatch = s.hatch !== undefined ? evaluateStringTemplate(s.hatch, params) : undefined;
    const resolvePositiveScale = (raw: unknown): number | undefined => {
      if (raw === undefined || raw === null || raw === '') return undefined;
      const val = Number(evaluateExpression(raw, params));
      return Number.isFinite(val) && val > 0 ? val : undefined;
    };
    const hatchScale = resolvePositiveScale(s.hatchScale);

    // Resolve layers & core bounds
    let rawLayers: Array<{
      name: string;
      role: string;
      thickness: number;
      fill?: string;
      hatch?: string;
      hatchScale?: number;
      strokeWidth?: number;
    }>;

    if (item.wallTypeDef && item.wallTypeDef.layers.length > 0) {
      rawLayers = item.wallTypeDef.layers.map((l) => ({
        name: l.name,
        role: l.role,
        thickness: Math.max(0.01, Number(evaluateExpression(l.thickness, params)) || 0.5),
        fill: l.fill !== undefined ? evaluateStringTemplate(l.fill, params) : fill,
        hatch: l.hatch !== undefined ? evaluateStringTemplate(l.hatch, params) : hatch,
        hatchScale: l.hatchScale !== undefined ? resolvePositiveScale(l.hatchScale) : hatchScale,
        strokeWidth: l.strokeWidth !== undefined ? Number(evaluateExpression(l.strokeWidth, params)) : undefined,
      }));
    } else {
      const t =
        s.thickness !== undefined
          ? Math.max(0.01, Number(evaluateExpression(s.thickness, params)) || defaultThickness)
          : defaultThickness;
      rawLayers = [{ name: 'Wall', role: 'core', thickness: t, fill, hatch, hatchScale, strokeWidth }];
    }

    let cursor = 0;
    let coreStart = Infinity;
    let coreEnd = -Infinity;
    for (const layer of rawLayers) {
      if (layer.role === 'core') {
        if (cursor < coreStart) coreStart = cursor;
        if (cursor + layer.thickness > coreEnd) coreEnd = cursor + layer.thickness;
      }
      cursor += layer.thickness;
    }
    const totalThickness = cursor;
    if (!isFinite(coreStart)) {
      coreStart = 0;
      coreEnd = totalThickness;
    }

    const justification: WallJustification =
      s.justification ??
      item.wallTypeDef?.justification ??
      (item.role === 'exterior'
        ? (wallDefaults.exteriorJustification ?? 'exteriorFace')
        : (wallDefaults.interiorJustification ?? 'center'));

    const requestedExteriorSide: WallExteriorSide =
      s.exteriorSide ?? wallDefaults.exteriorSide ?? 'auto';
    const resolvedExteriorSide: 'left' | 'right' =
      requestedExteriorSide === 'auto'
        ? (autoSides.get(item.componentId) ?? 'left')
        : requestedExteriorSide;

    const justificationOffset =
      s.justificationOffset !== undefined ? Number(evaluateExpression(s.justificationOffset, params)) || 0 : 0;

    const { leftOffset, rightOffset, dExtAlongExt } = computeWallFaceOffsets(
      justification,
      totalThickness,
      coreStart,
      coreEnd,
      resolvedExteriorSide,
      justificationOffset
    );

    // Map each layer band to signed left-normal offsets
    let layerCursor = 0;
    const layers: ResolvedWallLayer[] = rawLayers.map((l) => {
      const bandOuterExt = dExtAlongExt - layerCursor;
      const bandInnerExt = dExtAlongExt - (layerCursor + l.thickness);
      layerCursor += l.thickness;
      const lLeft = resolvedExteriorSide === 'left' ? bandOuterExt : -bandInnerExt;
      const lRight = resolvedExteriorSide === 'left' ? bandInnerExt : -bandOuterExt;
      return {
        ...l,
        leftOffset: lLeft,
        rightOffset: lRight,
      };
    });

    return {
      componentId: item.componentId,
      x1: item.x1,
      y1: item.y1,
      x2: item.x2,
      y2: item.y2,
      length,
      tx,
      ty,
      nx,
      ny,
      role: item.role,
      wallType: s.wallType,
      totalThickness,
      coreStart,
      coreEnd,
      justification,
      requestedExteriorSide,
      resolvedExteriorSide,
      justificationOffset,
      leftOffset,
      rightOffset,
      layers,
      color,
      strokeWidth,
      strokeDasharray,
      fill,
      hatch,
      hatchScale,
      visible: item.visible,
      warnings: item.warnings,
    };
  });
}

/**
 * Expands a single EvaluatedWall into closed Polyline leaf primitives (one per layer).
 */
export function expandWallToPolylines(wall: EvaluatedWall): SolvedPrimitive[] {
  if (wall.length <= 1e-6) return [];

  return wall.layers.map((layer, idx) => {
    const p1L: [number, number] = [wall.x1 + wall.nx * layer.leftOffset, wall.y1 + wall.ny * layer.leftOffset];
    const p2L: [number, number] = [wall.x2 + wall.nx * layer.leftOffset, wall.y2 + wall.ny * layer.leftOffset];
    const p2R: [number, number] = [wall.x2 + wall.nx * layer.rightOffset, wall.y2 + wall.ny * layer.rightOffset];
    const p1R: [number, number] = [wall.x1 + wall.nx * layer.rightOffset, wall.y1 + wall.ny * layer.rightOffset];

    const poly: SolvedPrimitive = {
      type: 'CAD::Shape::Polyline',
      componentId: wall.layers.length === 1 ? wall.componentId : `${wall.componentId}_layer_${idx}`,
      points: [p1L, p2L, p2R, p1R],
      closed: true,
      color: wall.color,
      strokeWidth: layer.strokeWidth ?? wall.strokeWidth,
      ...(wall.strokeDasharray ? { strokeDasharray: wall.strokeDasharray } : {}),
      ...(layer.fill ? { fill: layer.fill } : {}),
      ...(layer.hatch ? { hatch: layer.hatch } : {}),
      ...(layer.hatchScale !== undefined ? { hatchScale: layer.hatchScale } : {}),
      ...(wall.visible === false ? { visible: false } : {}),
    };
    return poly;
  });
}

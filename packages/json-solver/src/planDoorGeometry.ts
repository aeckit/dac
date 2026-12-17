import type { DoorHingeSide, DoorStyle } from '@aeckit/dac-schema';
import type { SolvedPrimitive } from './types';
import type { EvaluatedWall } from './planWallMath';

export interface DoorGeometryInput {
  componentId: string;
  wall: EvaluatedWall;
  startAlong: number;
  width: number;
  doorStyle: DoorStyle;
  swingSign: 1 | -1;
  hingeSide: DoorHingeSide;
  swingAngle: number;
  leafThickness: number;
  frameWidth: number;
  showThreshold: boolean;
  tag?: string;
  color: string;
  strokeWidth: number;
  swingDasharray?: string;
  scaleMultiplier: number;
}

type Pt = [number, number];

function rotateLocal(u: number, v: number, rad: number): Pt {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [u * c - v * s, u * s + v * c];
}

/**
 * Generates L1 leaf primitives (jamb frames, door leaves, swing arcs, threshold, optional tag)
 * for built-in architectural door styles in the host wall's coordinate frame.
 */
export function buildDoorLeafShapes(input: DoorGeometryInput): SolvedPrimitive[] {
  const {
    componentId,
    wall,
    startAlong,
    width,
    doorStyle,
    swingSign,
    hingeSide,
    swingAngle,
    leafThickness,
    color,
    strokeWidth,
    swingDasharray,
    showThreshold,
    tag,
    scaleMultiplier,
  } = input;

  const shapes: SolvedPrimitive[] = [];
  const midOffset = (wall.leftOffset + wall.rightOffset) / 2;
  const halfT = Math.max((wall.leftOffset - wall.rightOffset) / 2, 0.5);
  const effFrameW = input.frameWidth > 0 && input.frameWidth * 2 < width - 1 ? input.frameWidth : 0;
  const clearW = Math.max(width - 2 * effFrameW, 1);
  const wallAngleDeg = (Math.atan2(wall.ty, wall.tx) * 180) / Math.PI;

  const baseX = wall.x1 + wall.tx * startAlong + wall.nx * midOffset;
  const baseY = wall.y1 + wall.ty * startAlong + wall.ny * midOffset;
  const toWorld = (u: number, v: number): Pt => [
    baseX + wall.tx * u + wall.nx * v,
    baseY + wall.ty * u + wall.ny * v,
  ];

  const pushRect = (idSuffix: string, u1: number, v1: number, u2: number, v2: number, extra: Record<string, any> = {}) => {
    shapes.push({
      type: 'CAD::Shape::Polyline',
      componentId: `${componentId}_${idSuffix}`,
      points: [toWorld(u1, v1), toWorld(u2, v1), toWorld(u2, v2), toWorld(u1, v2)],
      closed: true,
      color,
      strokeWidth,
      ...extra,
    });
  };

  // 1. Jamb frames
  if (effFrameW > 0) {
    pushRect('jamb_start', 0, -halfT, effFrameW, halfT);
    pushRect('jamb_end', width - effFrameW, -halfT, width, halfT);
  }

  // 2. Optional threshold / sill lines spanning the opening
  if (showThreshold) {
    const sillStroke = Math.max(strokeWidth * 0.5, 0.75);
    const [sl1x, sl1y] = toWorld(effFrameW, halfT);
    const [sl2x, sl2y] = toWorld(width - effFrameW, halfT);
    const [sr1x, sr1y] = toWorld(effFrameW, -halfT);
    const [sr2x, sr2y] = toWorld(width - effFrameW, -halfT);
    shapes.push(
      {
        type: 'CAD::Shape::Line',
        componentId: `${componentId}_sill_left`,
        x1: sl1x,
        y1: sl1y,
        x2: sl2x,
        y2: sl2y,
        color,
        strokeWidth: sillStroke,
      },
      {
        type: 'CAD::Shape::Line',
        componentId: `${componentId}_sill_right`,
        x1: sr1x,
        y1: sr1y,
        x2: sr2x,
        y2: sr2y,
        color,
        strokeWidth: sillStroke,
      }
    );
  }

  const pushSwingingLeaf = (suffix: string, uHinge: number, uDir: 1 | -1, leafLen: number) => {
    const vHinge = swingSign * halfT;
    const clampedAngle = Math.max(5, Math.min(180, swingAngle));
    const rotSign = uDir * swingSign;
    const signedRad = (rotSign * clampedAngle * Math.PI) / 180;

    const rawCorners: Pt[] = [
      [0, 0],
      [uDir * leafLen, 0],
      [uDir * leafLen, -swingSign * leafThickness],
      [0, -swingSign * leafThickness],
    ];
    const leafPts = rawCorners.map(([lu, lv]) => {
      const [ru, rv] = rotateLocal(lu, lv, signedRad);
      return toWorld(uHinge + ru, vHinge + rv);
    });

    shapes.push({
      type: 'CAD::Shape::Polyline',
      componentId: `${componentId}_leaf_${suffix}`,
      points: leafPts,
      closed: true,
      color,
      strokeWidth,
    });

    const [hcx, hcy] = toWorld(uHinge, vHinge);
    const startDeg = wallAngleDeg + (uDir === 1 ? 0 : 180);
    const endDeg = startDeg + rotSign * clampedAngle;
    shapes.push({
      type: 'CAD::Shape::Arc',
      componentId: `${componentId}_swing_${suffix}`,
      cx: hcx,
      cy: hcy,
      r: leafLen,
      startAngle: startDeg,
      endAngle: endDeg,
      sweepDirection: rotSign > 0 ? 'ccw' : 'cw',
      color,
      strokeWidth: Math.max(strokeWidth * 0.55, 0.75),
      ...(swingDasharray ? { strokeDasharray: swingDasharray } : {}),
    });
  };

  // 3. Door leaves & swings by style
  if (doorStyle === 'single') {
    const uHinge = hingeSide === 'start' ? effFrameW : width - effFrameW;
    const uDir: 1 | -1 = hingeSide === 'start' ? 1 : -1;
    pushSwingingLeaf('main', uHinge, uDir, clearW);
  } else if (doorStyle === 'double') {
    const halfLeaf = clearW / 2;
    pushSwingingLeaf('start', effFrameW, 1, halfLeaf);
    pushSwingingLeaf('end', width - effFrameW, -1, halfLeaf);
  } else if (doorStyle === 'sliding') {
    const panelW = clearW * 0.54;
    const offsetV = Math.min(leafThickness * 0.7, halfT * 0.45);
    pushRect('panel_start', effFrameW, offsetV - leafThickness / 2, effFrameW + panelW, offsetV + leafThickness / 2);
    pushRect('panel_end', width - effFrameW - panelW, -offsetV - leafThickness / 2, width - effFrameW, -offsetV + leafThickness / 2);
  } else if (doorStyle === 'pocket') {
    const exposedW = clearW * 0.5;
    const dir: 1 | -1 = hingeSide === 'start' ? 1 : -1;
    const uEdge = hingeSide === 'start' ? effFrameW : width - effFrameW;
    const uExposedEnd = uEdge + dir * exposedW;
    const uPocketEnd = uEdge - dir * clearW;
    pushRect('leaf_pocket', Math.min(uEdge, uExposedEnd), -leafThickness / 2, Math.max(uEdge, uExposedEnd), leafThickness / 2);
    pushRect('pocket_cavity', Math.min(uEdge, uPocketEnd), -leafThickness * 0.75, Math.max(uEdge, uPocketEnd), leafThickness * 0.75, {
      strokeWidth: Math.max(strokeWidth * 0.5, 0.75),
      strokeDasharray: '0.08,0.08',
    });
  }
  // 'casedOpening' intentionally renders jamb frames (+ optional threshold) only.

  // 4. Optional scale-aware door tag bubble
  if (tag && tag.trim().length > 0) {
    const safeScale = scaleMultiplier > 0 ? scaleMultiplier : 1 / 48;
    const bubbleR = 0.14 / safeScale;
    const tagDist = halfT + (doorStyle === 'single' || doorStyle === 'double' ? Math.max(clearW * 0.45, bubbleR * 1.4) : bubbleR * 1.6);
    const [tx, ty] = toWorld(width / 2, swingSign * tagDist);
    shapes.push(
      {
        type: 'CAD::Shape::Circle',
        componentId: `${componentId}_tag_circle`,
        cx: tx,
        cy: ty,
        r: bubbleR,
        color,
        strokeWidth: Math.max(strokeWidth * 0.6, 0.8),
        fill: 'var(--cad-bg)',
      },
      {
        type: 'CAD::Annotation::Text',
        componentId: `${componentId}_tag_text`,
        x: tx,
        y: ty,
        text: tag.trim(),
        fontSize: 8,
        textAnchor: 'middle',
        dominantBaseline: 'central',
        color,
      }
    );
  }

  return shapes;
}

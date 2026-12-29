import type { SolvedPrimitive } from './types';
import type { EvaluatedWall, ResolvedWallLayer } from './planWallMath';
import {
  splitWallQuadsForOpenings,
  type LayerQuad,
  type Point2D,
  type WallOpeningInterval,
} from './planWallOpenings';

const ENDPOINT_EPS = 1e-3;
const COLLINEAR_DET_EPS = 0.05;

function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function intersectLines(
  p1: Point2D,
  d1: Point2D,
  p2: Point2D,
  d2: Point2D
): Point2D | null {
  const det = d1[0] * d2[1] - d1[1] * d2[0];
  if (Math.abs(det) < COLLINEAR_DET_EPS) return null;
  const rx = p2[0] - p1[0];
  const ry = p2[1] - p1[1];
  const t = (rx * d2[1] - ry * d2[0]) / det;
  return [p1[0] + t * d1[0], p1[1] + t * d1[1]];
}

interface WallEndRef {
  wallIndex: number;
  end: 'start' | 'end';
}

interface OutgoingFrame {
  origin: Point2D;
  dir: Point2D; // unit vector pointing away from junction
  leftNorm: Point2D; // CCW 90 deg from dir
  outerLeftOffset: number; // wall boundary offset along leftNorm
  outerRightOffset: number; // wall boundary offset along leftNorm
}

function getOutgoingFrame(wall: EvaluatedWall, end: 'start' | 'end'): OutgoingFrame {
  if (end === 'start') {
    return {
      origin: [wall.x1, wall.y1],
      dir: [wall.tx, wall.ty],
      leftNorm: [wall.nx, wall.ny],
      outerLeftOffset: wall.leftOffset,
      outerRightOffset: wall.rightOffset,
    };
  }
  return {
    origin: [wall.x2, wall.y2],
    dir: [-wall.tx, -wall.ty],
    leftNorm: [-wall.nx, -wall.ny],
    outerLeftOffset: -wall.rightOffset,
    outerRightOffset: -wall.leftOffset,
  };
}

function getLayerOutgoingOffsets(
  layer: ResolvedWallLayer,
  end: 'start' | 'end'
): { outLeft: number; outRight: number } {
  if (end === 'start') {
    return { outLeft: layer.leftOffset, outRight: layer.rightOffset };
  }
  return { outLeft: -layer.rightOffset, outRight: -layer.leftOffset };
}

function offsetOrigin(origin: Point2D, leftNorm: Point2D, offset: number): Point2D {
  return [origin[0] + leftNorm[0] * offset, origin[1] + leftNorm[1] * offset];
}

function initLayerQuads(wall: EvaluatedWall): LayerQuad[] {
  return wall.layers.map((layer) => ({
    startLeft: [wall.x1 + wall.nx * layer.leftOffset, wall.y1 + wall.ny * layer.leftOffset],
    endLeft: [wall.x2 + wall.nx * layer.leftOffset, wall.y2 + wall.ny * layer.leftOffset],
    endRight: [wall.x2 + wall.nx * layer.rightOffset, wall.y2 + wall.ny * layer.rightOffset],
    startRight: [wall.x1 + wall.nx * layer.rightOffset, wall.y1 + wall.ny * layer.rightOffset],
    suppressStartCap: false,
    suppressEndCap: false,
  }));
}

function assignOutgoingVertices(
  quad: LayerQuad,
  end: 'start' | 'end',
  outLeftPt: Point2D | null,
  outRightPt: Point2D | null
): void {
  if (end === 'start') {
    if (outLeftPt) quad.startLeft = outLeftPt;
    if (outRightPt) quad.startRight = outRightPt;
  } else {
    // At 'end', outgoing-left corresponds to canonical right face, outgoing-right to canonical left face
    if (outLeftPt) quad.endRight = outLeftPt;
    if (outRightPt) quad.endLeft = outRightPt;
  }
}

/**
 * Resolves document-level L-corner miters and T-junction trims across all evaluated walls,
 * emitting closed Polyline leaf primitives per wall (supporting multi-layer wallTypes).
 */
export function resolvePlanWallJoins(
  walls: EvaluatedWall[],
  openingsByWall?: Map<string, WallOpeningInterval[]>
): Map<string, SolvedPrimitive[]> {
  const quadsByWall: LayerQuad[][] = walls.map((w) => initLayerQuads(w));
  const joinedEndpoints = new Set<string>();

  // 1. Cluster coincident endpoints for L-corner joins
  const clusters: Array<{ pt: Point2D; refs: WallEndRef[] }> = [];
  const addEnd = (wallIndex: number, end: 'start' | 'end', pt: Point2D) => {
    for (const c of clusters) {
      if (dist(c.pt, pt) <= ENDPOINT_EPS) {
        c.refs.push({ wallIndex, end });
        return;
      }
    }
    clusters.push({ pt, refs: [{ wallIndex, end }] });
  };

  walls.forEach((w, idx) => {
    if (w.length <= 1e-6) return;
    addEnd(idx, 'start', [w.x1, w.y1]);
    addEnd(idx, 'end', [w.x2, w.y2]);
  });

  // 2. Miter degree-2 L-corners
  for (const cluster of clusters) {
    if (cluster.refs.length !== 2) continue;
    const [refA, refB] = cluster.refs;
    if (refA.wallIndex === refB.wallIndex) continue;

    const wallA = walls[refA.wallIndex];
    const wallB = walls[refB.wallIndex];
    const frameA = getOutgoingFrame(wallA, refA.end);
    const frameB = getOutgoingFrame(wallB, refB.end);
    const maxMiterDist = 4 * Math.max(wallA.totalThickness, wallB.totalThickness);

    const clampIntersect = (pA: Point2D, pB: Point2D): Point2D | null => {
      const hit = intersectLines(pA, frameA.dir, pB, frameB.dir);
      if (!hit) return null;
      if (dist(hit, cluster.pt) > maxMiterDist) return null;
      return hit;
    };

    const sameLayerCount = wallA.layers.length === wallB.layers.length && wallA.layers.length >= 1;
    // Check whether layer ordering aligns across the corner (A's layer[0] outer-left meets B's layer[0] outer-right)
    const layerOrderMatches =
      sameLayerCount &&
      Math.abs(
        getLayerOutgoingOffsets(wallA.layers[0], refA.end).outLeft - frameA.outerLeftOffset
      ) < 1e-4 &&
      Math.abs(
        getLayerOutgoingOffsets(wallB.layers[0], refB.end).outRight - frameB.outerRightOffset
      ) < 1e-4;
    const layerOrderMatchesFlipped =
      sameLayerCount &&
      Math.abs(
        getLayerOutgoingOffsets(wallA.layers[0], refA.end).outRight - frameA.outerRightOffset
      ) < 1e-4 &&
      Math.abs(
        getLayerOutgoingOffsets(wallB.layers[0], refB.end).outLeft - frameB.outerLeftOffset
      ) < 1e-4;

    if (layerOrderMatches || layerOrderMatchesFlipped) {
      for (let k = 0; k < wallA.layers.length; k++) {
        const offA = getLayerOutgoingOffsets(wallA.layers[k], refA.end);
        const offB = getLayerOutgoingOffsets(wallB.layers[k], refB.end);
        const hitALeft_BRight = clampIntersect(
          offsetOrigin(frameA.origin, frameA.leftNorm, offA.outLeft),
          offsetOrigin(frameB.origin, frameB.leftNorm, offB.outRight)
        );
        const hitARight_BLeft = clampIntersect(
          offsetOrigin(frameA.origin, frameA.leftNorm, offA.outRight),
          offsetOrigin(frameB.origin, frameB.leftNorm, offB.outLeft)
        );
        assignOutgoingVertices(quadsByWall[refA.wallIndex][k], refA.end, hitALeft_BRight, hitARight_BLeft);
        assignOutgoingVertices(quadsByWall[refB.wallIndex][k], refB.end, hitARight_BLeft, hitALeft_BRight);
      }
    } else {
      // Mismatched layer counts: intersect each layer's face lines with partner's outer envelope
      for (let k = 0; k < wallA.layers.length; k++) {
        const offA = getLayerOutgoingOffsets(wallA.layers[k], refA.end);
        const hitLeft = clampIntersect(
          offsetOrigin(frameA.origin, frameA.leftNorm, offA.outLeft),
          offsetOrigin(frameB.origin, frameB.leftNorm, frameB.outerRightOffset)
        );
        const hitRight = clampIntersect(
          offsetOrigin(frameA.origin, frameA.leftNorm, offA.outRight),
          offsetOrigin(frameB.origin, frameB.leftNorm, frameB.outerLeftOffset)
        );
        assignOutgoingVertices(quadsByWall[refA.wallIndex][k], refA.end, hitLeft, hitRight);
      }
      for (let k = 0; k < wallB.layers.length; k++) {
        const offB = getLayerOutgoingOffsets(wallB.layers[k], refB.end);
        const hitLeft = clampIntersect(
          offsetOrigin(frameA.origin, frameA.leftNorm, frameA.outerRightOffset),
          offsetOrigin(frameB.origin, frameB.leftNorm, offB.outLeft)
        );
        const hitRight = clampIntersect(
          offsetOrigin(frameA.origin, frameA.leftNorm, frameA.outerLeftOffset),
          offsetOrigin(frameB.origin, frameB.leftNorm, offB.outRight)
        );
        assignOutgoingVertices(quadsByWall[refB.wallIndex][k], refB.end, hitLeft, hitRight);
      }
    }

    joinedEndpoints.add(`${refA.wallIndex}:${refA.end}`);
    joinedEndpoints.add(`${refB.wallIndex}:${refB.end}`);
  }

  // 3. T-Junction trimming: unjoined endpoint of Wall A landing on Wall B's segment
  for (let i = 0; i < walls.length; i++) {
    const wallA = walls[i];
    if (wallA.length <= 1e-6) continue;

    for (const end of ['start', 'end'] as const) {
      if (joinedEndpoints.has(`${i}:${end}`)) continue;

      const frameA = getOutgoingFrame(wallA, end);
      const ptA = frameA.origin;

      for (let j = 0; j < walls.length; j++) {
        if (i === j) continue;
        const wallB = walls[j];
        if (wallB.length <= 1e-6) continue;

        // Project ptA onto Wall B's baseline
        const vx = ptA[0] - wallB.x1;
        const vy = ptA[1] - wallB.y1;
        const along = vx * wallB.tx + vy * wallB.ty;
        if (along <= ENDPOINT_EPS || along >= wallB.length - ENDPOINT_EPS) continue;

        const perp = vx * wallB.nx + vy * wallB.ny;
        const maxPerp = Math.max(Math.abs(wallB.leftOffset), Math.abs(wallB.rightOffset)) + ENDPOINT_EPS;
        if (Math.abs(perp) > maxPerp) continue;

        // Determine which side of Wall B Wall A extends toward
        const dotApproach = frameA.dir[0] * wallB.nx + frameA.dir[1] * wallB.ny;
        if (Math.abs(dotApproach) < COLLINEAR_DET_EPS) continue;

        const targetFaceOffset = dotApproach > 0 ? wallB.leftOffset : wallB.rightOffset;
        const facePtB: Point2D = [
          wallB.x1 + wallB.nx * targetFaceOffset,
          wallB.y1 + wallB.ny * targetFaceOffset,
        ];
        const dirB: Point2D = [wallB.tx, wallB.ty];

        const sameTypeOrFill =
          (wallA.wallType !== undefined && wallA.wallType === wallB.wallType) ||
          (wallA.wallType === undefined &&
            wallB.wallType === undefined &&
            wallA.fill === wallB.fill &&
            wallA.hatch === wallB.hatch &&
            wallA.hatchScale === wallB.hatchScale);

        for (let k = 0; k < wallA.layers.length; k++) {
          const offA = getLayerOutgoingOffsets(wallA.layers[k], end);
          const hitLeft = intersectLines(
            offsetOrigin(frameA.origin, frameA.leftNorm, offA.outLeft),
            frameA.dir,
            facePtB,
            dirB
          );
          const hitRight = intersectLines(
            offsetOrigin(frameA.origin, frameA.leftNorm, offA.outRight),
            frameA.dir,
            facePtB,
            dirB
          );
          assignOutgoingVertices(quadsByWall[i][k], end, hitLeft, hitRight);
          if (sameTypeOrFill) {
            if (end === 'start') quadsByWall[i][k].suppressStartCap = true;
            else quadsByWall[i][k].suppressEndCap = true;
          }
        }
        joinedEndpoints.add(`${i}:${end}`);
        break;
      }
    }
  }

  // 4. Emit leaf primitives per wall
  const output = new Map<string, SolvedPrimitive[]>();
  walls.forEach((wall, idx) => {
    if (wall.length <= 1e-6) {
      output.set(wall.componentId, []);
      return;
    }

    const shapes: SolvedPrimitive[] = [];
    const splitLayers = splitWallQuadsForOpenings(
      wall,
      quadsByWall[idx],
      openingsByWall?.get(wall.componentId)
    );

    wall.layers.forEach((layer, layerIdx) => {
      const segments = splitLayers[layerIdx] ?? [];
      const baseLayerId = wall.layers.length === 1 ? wall.componentId : `${wall.componentId}_layer_${layerIdx}`;
      const strokeWidth = layer.strokeWidth ?? wall.strokeWidth;

      segments.forEach((q, segIdx) => {
        const baseId = segments.length === 1 ? baseLayerId : `${baseLayerId}_seg_${segIdx}`;
        const pts: Point2D[] = [q.startLeft, q.endLeft, q.endRight, q.startRight];

        if (!q.suppressStartCap && !q.suppressEndCap) {
          shapes.push({
            type: 'CAD::Shape::Polyline',
            componentId: baseId,
            points: pts,
            closed: true,
            color: wall.color,
            strokeWidth,
            ...(wall.strokeDasharray ? { strokeDasharray: wall.strokeDasharray } : {}),
            ...(layer.fill ? { fill: layer.fill } : {}),
            ...(layer.hatch ? { hatch: layer.hatch } : {}),
            ...(layer.hatchScale !== undefined ? { hatchScale: layer.hatchScale } : {}),
          });
        } else {
          // Suppress dividing seam cap at matching T-junction: fill-only polygon + explicit perimeter edge lines
          shapes.push({
            type: 'CAD::Shape::Polyline',
            componentId: `${baseId}_fill`,
            points: pts,
            closed: true,
            color: 'transparent',
            strokeWidth: 0,
            ...(layer.fill ? { fill: layer.fill } : {}),
            ...(layer.hatch ? { hatch: layer.hatch } : {}),
            ...(layer.hatchScale !== undefined ? { hatchScale: layer.hatchScale } : {}),
          });

          const edges: Array<[Point2D, Point2D, string]> = [
            [q.startLeft, q.endLeft, 'left'],
            [q.startRight, q.endRight, 'right'],
          ];
          if (!q.suppressStartCap) edges.push([q.startLeft, q.startRight, 'start']);
          if (!q.suppressEndCap) edges.push([q.endLeft, q.endRight, 'end']);

          for (const [p1, p2, edgeName] of edges) {
            shapes.push({
              type: 'CAD::Shape::Line',
              componentId: `${baseId}_edge_${edgeName}`,
              x1: p1[0],
              y1: p1[1],
              x2: p2[0],
              y2: p2[1],
              color: wall.color,
              strokeWidth,
              ...(wall.strokeDasharray ? { strokeDasharray: wall.strokeDasharray } : {}),
            });
          }
        }
      });
    });

    output.set(wall.componentId, shapes);
  });

  return output;
}

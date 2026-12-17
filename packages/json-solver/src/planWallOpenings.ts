import type { EvaluatedWall } from './planWallMath';

export type Point2D = [number, number];

export interface LayerQuad {
  startLeft: Point2D;
  endLeft: Point2D;
  endRight: Point2D;
  startRight: Point2D;
  suppressStartCap: boolean;
  suppressEndCap: boolean;
}

export interface WallOpeningInterval {
  openingId: string;
  startAlong: number;
  endAlong: number;
}

const SEG_EPS = 1e-4;

function projectAlongWall(wall: EvaluatedWall, pt: Point2D): number {
  return (pt[0] - wall.x1) * wall.tx + (pt[1] - wall.y1) * wall.ty;
}

function pointOnWallFace(wall: EvaluatedWall, along: number, normalOffset: number): Point2D {
  return [
    wall.x1 + wall.tx * along + wall.nx * normalOffset,
    wall.y1 + wall.ty * along + wall.ny * normalOffset,
  ];
}

/**
 * Merges and clamps opening intervals into sorted, non-overlapping spans within [0, wallLength].
 */
export function mergeOpeningIntervals(
  openings: WallOpeningInterval[],
  wallLength: number
): Array<{ startAlong: number; endAlong: number }> {
  const valid = openings
    .map((o) => ({
      startAlong: Math.max(0, Math.min(wallLength, o.startAlong)),
      endAlong: Math.max(0, Math.min(wallLength, o.endAlong)),
    }))
    .filter((o) => o.endAlong - o.startAlong > SEG_EPS)
    .sort((a, b) => a.startAlong - b.startAlong);

  if (valid.length === 0) return [];

  const merged: Array<{ startAlong: number; endAlong: number }> = [valid[0]];
  for (let i = 1; i < valid.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = valid[i];
    if (curr.startAlong <= prev.endAlong + SEG_EPS) {
      prev.endAlong = Math.max(prev.endAlong, curr.endAlong);
    } else {
      merged.push(curr);
    }
  }
  return merged;
}

/**
 * Splits each layer's joined LayerQuad across sorted wall opening intervals,
 * preserving mitered/trimmed outer corners while emitting perpendicular jamb cuts at openings.
 */
export function splitWallQuadsForOpenings(
  wall: EvaluatedWall,
  layerQuads: LayerQuad[],
  openings?: WallOpeningInterval[]
): LayerQuad[][] {
  if (!openings || openings.length === 0) {
    return layerQuads.map((q) => [q]);
  }

  const merged = mergeOpeningIntervals(openings, wall.length);
  if (merged.length === 0) {
    return layerQuads.map((q) => [q]);
  }

  return layerQuads.map((q, layerIdx) => {
    const layer = wall.layers[layerIdx];
    const segments: LayerQuad[] = [];

    const startMaxProj = Math.max(
      projectAlongWall(wall, q.startLeft),
      projectAlongWall(wall, q.startRight)
    );
    const endMinProj = Math.min(
      projectAlongWall(wall, q.endLeft),
      projectAlongWall(wall, q.endRight)
    );

    const firstOpen = merged[0];
    if (firstOpen.startAlong > startMaxProj + SEG_EPS) {
      segments.push({
        startLeft: q.startLeft,
        startRight: q.startRight,
        endLeft: pointOnWallFace(wall, firstOpen.startAlong, layer.leftOffset),
        endRight: pointOnWallFace(wall, firstOpen.startAlong, layer.rightOffset),
        suppressStartCap: q.suppressStartCap,
        suppressEndCap: false,
      });
    }

    for (let i = 0; i < merged.length - 1; i++) {
      const segStart = merged[i].endAlong;
      const segEnd = merged[i + 1].startAlong;
      if (segEnd - segStart > SEG_EPS) {
        segments.push({
          startLeft: pointOnWallFace(wall, segStart, layer.leftOffset),
          startRight: pointOnWallFace(wall, segStart, layer.rightOffset),
          endLeft: pointOnWallFace(wall, segEnd, layer.leftOffset),
          endRight: pointOnWallFace(wall, segEnd, layer.rightOffset),
          suppressStartCap: false,
          suppressEndCap: false,
        });
      }
    }

    const lastOpen = merged[merged.length - 1];
    if (lastOpen.endAlong < endMinProj - SEG_EPS) {
      segments.push({
        startLeft: pointOnWallFace(wall, lastOpen.endAlong, layer.leftOffset),
        startRight: pointOnWallFace(wall, lastOpen.endAlong, layer.rightOffset),
        endLeft: q.endLeft,
        endRight: q.endRight,
        suppressStartCap: false,
        suppressEndCap: q.suppressEndCap,
      });
    }

    return segments;
  });
}

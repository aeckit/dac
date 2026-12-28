import type {
  ConstructDocument,
  PlanDocument,
  SolvedGroup,
} from './types';
import { computeBoundingBox } from './bounds';
import { resolveDocumentParameters } from './constructs';
import { extractPlanGrids, expandPlanGrids, isGridType } from './planGrids';
import { evaluatePlanWalls, isWallType } from './planWallMath';
import { resolvePlanWallJoins } from './planWallJoins';
import { evaluatePlanDoors, isDoorType } from './planDoors';

/**
 * Resolves document parameters AND plan `{grids.<label>}` coordinates into a unified scope
 * for expression evaluation (used by both the solver and UI inspectors).
 */
export function resolvePlanParameters(
  doc?: PlanDocument | { parameters?: Record<string, any>; geometry?: any[] } | null,
  initialParams: Record<string, any> = {}
): Record<string, any> {
  const baseParams = resolveDocumentParameters(doc, initialParams);
  if (!doc || !Array.isArray((doc as any).geometry)) return baseParams;
  const { gridsMap } = extractPlanGrids((doc as any).geometry, baseParams);
  return {
    ...baseParams,
    grids: gridsMap,
  };
}

/**
 * Orchestrates the 3-pass CAD::Plan solving pipeline:
 *  - Pass 1: Extract Grids & inject `{grids.<label>}` into expression scope
 *  - Pass 2: Evaluate & expand Walls + all non-grid primitives
 *  - Pass 3: Expand Grids using the bounding box of non-grid geometry
 */
export function solvePlanGeometry(
  doc: PlanDocument,
  scaleMultiplier: number,
  globalParams: Record<string, any> = {},
  canvasHeight = 18,
  constructResolver?: (id: string) => ConstructDocument | undefined,
  solveStandardGeometry?: (
    geometry: any[],
    resolvedParams: Record<string, any>,
    constructResolver?: (id: string) => ConstructDocument | undefined
  ) => SolvedGroup[]
): SolvedGroup[] {
  const baseParams = resolveDocumentParameters(doc, globalParams);

  // Pass 1: Grid pre-pass
  const { grids, gridsMap } = extractPlanGrids(doc.geometry, baseParams);
  const planParams: Record<string, any> = {
    ...baseParams,
    grids: gridsMap,
  };

  // Pass 2a: Walls & hosted Doors (with document-level L/T join resolution + opening cuts)
  const evaluatedWalls = evaluatePlanWalls(doc.geometry, doc, planParams);
  const { openingsByWall, doorGroups } = evaluatePlanDoors(
    doc.geometry,
    evaluatedWalls,
    doc,
    planParams,
    scaleMultiplier,
    constructResolver
  );
  const joinedShapes = resolvePlanWallJoins(evaluatedWalls, openingsByWall);
  const wallGroups: SolvedGroup[] = evaluatedWalls.map((wall) => {
    const shapes = joinedShapes.get(wall.componentId) ?? [];
    if (!wall.visible) {
      for (const shape of shapes) {
        shape.visible = false;
      }
    }
    return {
      componentId: wall.componentId,
      componentType: 'Wall',
      shapes,
      ...(wall.visible === false ? { visible: false } : {}),
      warnings: wall.warnings,
    };
  });

  // Pass 2b: Remaining non-grid, non-wall, non-door primitives (dimensions, text, constructs, polylines, etc.)
  const otherPrimitives = doc.geometry.filter(
    (shape) => !isGridType(shape.type) && !isWallType(shape.type) && !isDoorType(shape.type)
  );
  const otherGroups = solveStandardGeometry
    ? solveStandardGeometry(otherPrimitives, planParams, constructResolver)
    : [];

  const nonGridGroups = [...wallGroups, ...doorGroups, ...otherGroups];

  // Pass 3: Auto-span Grids across non-grid bounds (rendered underneath walls)
  const contentBounds = computeBoundingBox(nonGridGroups);
  const gridGroups = expandPlanGrids(grids, contentBounds, scaleMultiplier);

  return [...gridGroups, ...nonGridGroups];
}

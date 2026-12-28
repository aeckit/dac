import type {
  DoorAnchor,
  DoorHingeSide,
  DoorOffsetFrom,
  DoorStyle,
  DoorSwingSide,
  DoorType,
} from '@aeckit/dac-schema';
import type {
  ConstructDocument,
  DiagnosticWarning,
  GeometryPrimitive,
  PlanDocument,
  SolvedGroup,
  SolvedPrimitive,
} from './types';
import { evaluateExpression, evaluateStringTemplate } from './expressions';
import { isShapeVisible } from './visibility';
import { resolveConstructGeometry, resolveConstructParameters } from './constructs';
import { evaluatePrimitive } from './evaluatePrimitive';
import { mirrorPrimitive, rotatePrimitiveAround, translatePrimitive } from './transforms';
import type { EvaluatedWall } from './planWallMath';
import type { WallOpeningInterval } from './planWallOpenings';
import { buildDoorLeafShapes } from './planDoorGeometry';

export function isDoorType(type?: string): boolean {
  return type === 'CAD::Plan::Door' || type === 'Door';
}

export interface ComputedDoorPlacement {
  componentId: string;
  hostWallId: string;
  startAlong: number;
  endAlong: number;
  centerAlong: number;
  width: number;
  swingSign: 1 | -1;
  hingeSide: DoorHingeSide;
  doorStyle: DoorStyle;
  swingAngle: number;
  leafThickness: number;
  frameWidth: number;
  showThreshold: boolean;
  constructId?: string;
  centerWorld: [number, number];
  startWorld: [number, number];
  endWorld: [number, number];
  wallAngleDeg: number;
}

function resolveSwingSign(swingSide: DoorSwingSide, wall: EvaluatedWall): 1 | -1 {
  if (swingSide === 'left') return 1;
  if (swingSide === 'right') return -1;
  const extSign: 1 | -1 = wall.resolvedExteriorSide === 'left' ? 1 : -1;
  return swingSide === 'outward' ? extSign : (extSign === 1 ? -1 : 1);
}

/**
 * Computes the resolved geometric placement of a single Door along its host wall.
 * Shared between the solver and interactive UI DoorGrips so math stays in one place.
 */
export function computeDoorPlacement(
  rawDoor: any,
  wall: EvaluatedWall,
  doc: Pick<PlanDocument, 'doorTypes'>,
  params: Record<string, any>,
  constructResolver?: (id: string) => ConstructDocument | undefined
): ComputedDoorPlacement {
  const doorTypeDef: DoorType | undefined =
    rawDoor.doorType && doc.doorTypes ? doc.doorTypes[rawDoor.doorType] : undefined;

  const constructId: string | undefined = rawDoor.constructId ?? doorTypeDef?.constructId;
  const mergedOverrides = {
    ...(doorTypeDef?.parameterOverrides ?? {}),
    ...(rawDoor.parameterOverrides ?? {}),
  };

  let rawWidth = rawDoor.width ?? doorTypeDef?.width;
  if (rawWidth === undefined && constructId && constructResolver) {
    const constructDoc = constructResolver(constructId);
    if (constructDoc) {
      const cParams = resolveConstructParameters(constructDoc, mergedOverrides, params);
      if (typeof cParams.width === 'number' && cParams.width > 0) {
        rawWidth = cParams.width;
      }
    }
  }
  const width = Number(evaluateExpression(rawWidth ?? 36, params));

  const offset = Number(evaluateExpression(rawDoor.offset ?? 0, params)) || 0;
  const offsetFrom: DoorOffsetFrom = rawDoor.offsetFrom ?? 'center';
  const anchor: DoorAnchor = rawDoor.anchor ?? 'center';

  let refPos = wall.length / 2 + offset;
  if (offsetFrom === 'start') refPos = offset;
  else if (offsetFrom === 'end') refPos = wall.length - offset;

  let startAlong = refPos - width / 2;
  let endAlong = refPos + width / 2;
  if (anchor === 'start') {
    startAlong = refPos;
    endAlong = refPos + width;
  } else if (anchor === 'end') {
    startAlong = refPos - width;
    endAlong = refPos;
  }

  const centerAlong = (startAlong + endAlong) / 2;
  const midOffset = (wall.leftOffset + wall.rightOffset) / 2;
  const toCenterPt = (along: number): [number, number] => [
    wall.x1 + wall.tx * along + wall.nx * midOffset,
    wall.y1 + wall.ty * along + wall.ny * midOffset,
  ];

  const swingSide: DoorSwingSide = rawDoor.swingSide ?? 'inward';
  const hingeSide: DoorHingeSide = rawDoor.hingeSide ?? 'start';
  const doorStyle: DoorStyle = rawDoor.doorStyle ?? doorTypeDef?.doorStyle ?? 'single';
  const swingAngle = Number(evaluateExpression(rawDoor.swingAngle ?? doorTypeDef?.swingAngle ?? 90, params)) || 90;
  const leafThickness = Number(evaluateExpression(rawDoor.leafThickness ?? doorTypeDef?.leafThickness ?? 1.75, params)) || 1.75;
  const frameWidth = Number(evaluateExpression(rawDoor.frameWidth ?? doorTypeDef?.frameWidth ?? 1.5, params));
  const showThreshold = rawDoor.showThreshold ?? doorTypeDef?.showThreshold ?? wall.role === 'exterior';

  return {
    componentId: rawDoor.componentId || 'door',
    hostWallId: rawDoor.hostWallId,
    startAlong,
    endAlong,
    centerAlong,
    width,
    swingSign: resolveSwingSign(swingSide, wall),
    hingeSide,
    doorStyle,
    swingAngle,
    leafThickness,
    frameWidth: isNaN(frameWidth) ? 1.5 : frameWidth,
    showThreshold,
    constructId,
    centerWorld: toCenterPt(centerAlong),
    startWorld: toCenterPt(startAlong),
    endWorld: toCenterPt(endAlong),
    wallAngleDeg: (Math.atan2(wall.ty, wall.tx) * 180) / Math.PI,
  };
}

/**
 * Evaluates all visible CAD::Plan::Door primitives, producing:
 *  - `openingsByWall`: intervals to cut into host wall polygons
 *  - `doorGroups`: solved L1 leaf shapes (built-in styles or hosted CAD::Construct geometry)
 */
export function evaluatePlanDoors(
  geometry: GeometryPrimitive[],
  evaluatedWalls: EvaluatedWall[],
  doc: Pick<PlanDocument, 'doorTypes'>,
  params: Record<string, any>,
  scaleMultiplier: number,
  constructResolver?: (id: string) => ConstructDocument | undefined
): {
  openingsByWall: Map<string, WallOpeningInterval[]>;
  doorGroups: SolvedGroup[];
} {
  const wallById = new Map<string, EvaluatedWall>();
  for (const w of evaluatedWalls) {
    wallById.set(w.componentId, w);
  }

  const openingsByWall = new Map<string, WallOpeningInterval[]>();
  const doorGroups: SolvedGroup[] = [];
  let autoIdx = 0;

  for (const raw of geometry as any[]) {
    if (!isDoorType(raw.type)) continue;
    const visible = isShapeVisible(raw, params);

    const componentId = raw.componentId || `door_${autoIdx++}`;
    const warnings: DiagnosticWarning[] = [];
    const wall = wallById.get(raw.hostWallId);

    if (!wall) {
      warnings.push({
        componentId,
        message: `Door "${componentId}" references missing host wall "${raw.hostWallId}".`,
      });
      doorGroups.push({
        componentId,
        componentType: 'Door',
        shapes: [],
        ...(visible === false ? { visible: false } : {}),
        warnings,
      });
      continue;
    }

    const doorTypeDef: DoorType | undefined =
      raw.doorType && doc.doorTypes ? doc.doorTypes[raw.doorType] : undefined;
    if (raw.doorType && !doorTypeDef) {
      warnings.push({
        componentId,
        message: `Door "${componentId}" references unknown doorType "${raw.doorType}".`,
      });
    }

    const placement = computeDoorPlacement(
      { ...raw, componentId },
      wall,
      doc,
      params,
      constructResolver
    );

    if (isNaN(placement.width) || placement.width <= 0) {
      warnings.push({
        componentId,
        message: `Door "${componentId}" has invalid width (${placement.width}).`,
      });
      doorGroups.push({ componentId, componentType: 'Door', shapes: [], warnings });
      continue;
    }

    if (placement.startAlong < -1e-3 || placement.endAlong > wall.length + 1e-3) {
      warnings.push({
        componentId,
        message: `Door "${componentId}" opening [${placement.startAlong.toFixed(1)}, ${placement.endAlong.toFixed(1)}] extends outside host wall "${wall.componentId}" length (${wall.length.toFixed(1)}).`,
      });
    }

    const existingList = openingsByWall.get(wall.componentId) ?? [];
    for (const prev of existingList) {
      if (placement.startAlong < prev.endAlong - 1e-3 && placement.endAlong > prev.startAlong + 1e-3) {
        warnings.push({
          componentId,
          message: `Door "${componentId}" overlaps with opening "${prev.openingId}" on wall "${wall.componentId}".`,
        });
      }
    }
    existingList.push({
      openingId: componentId,
      startAlong: placement.startAlong,
      endAlong: placement.endAlong,
    });
    openingsByWall.set(wall.componentId, existingList);

    const colorRaw = raw.color !== undefined ? evaluateStringTemplate(raw.color, params) : '';
    const color = colorRaw === 'auto' ? '' : colorRaw;
    const strokeWidth = Number(evaluateExpression(raw.strokeWidth ?? 1.5, params)) || 1.5;
    const swingDasharray = raw.swingDasharray ?? doorTypeDef?.swingDasharray;
    const tag = raw.tag !== undefined ? evaluateStringTemplate(raw.tag, params) : undefined;

    let shapes: SolvedPrimitive[] = [];
    let resolvedViaConstruct = false;

    if (placement.constructId) {
      const constructDoc = constructResolver?.(placement.constructId);
      if (!constructDoc) {
        warnings.push({
          componentId,
          message: `Door "${componentId}" construct "${placement.constructId}" could not be resolved; falling back to built-in geometry.`,
        });
      } else {
        resolvedViaConstruct = true;
        const hostContextParams: Record<string, any> = {
          ...params,
          width: placement.width,
          wallThickness: wall.totalThickness,
          swingSide: raw.swingSide ?? 'inward',
          hingeSide: placement.hingeSide,
          swingAngle: placement.swingAngle,
          frameWidth: placement.frameWidth,
          leafThickness: placement.leafThickness,
        };
        const mergedOverrides = {
          ...(doorTypeDef?.parameterOverrides ?? {}),
          ...(raw.parameterOverrides ?? {}),
          width: placement.width,
          wallThickness: wall.totalThickness,
        };
        const localShapes = resolveConstructGeometry(
          {
            type: 'ConstructReference',
            componentId,
            x: 0,
            y: 0,
            rotation: 0,
            constructId: placement.constructId,
            parameterOverrides: mergedOverrides,
          } as any,
          constructDoc,
          hostContextParams
        );

        const [originX, originY] = placement.startWorld;
        shapes = localShapes.map((ls) => {
          let cur: any = ls;
          if (placement.hingeSide === 'end') {
            cur = mirrorPrimitive(cur, 'x', placement.width / 2);
          }
          if (placement.swingSign < 0) {
            cur = mirrorPrimitive(cur, 'y', 0);
          }
          if (placement.wallAngleDeg !== 0) {
            cur = rotatePrimitiveAround(cur, 0, 0, placement.wallAngleDeg, true);
          }
          if (originX !== 0 || originY !== 0) {
            cur = translatePrimitive(cur, originX, originY);
          }
          return evaluatePrimitive(cur, hostContextParams);
        });

        if (tag && tag.trim().length > 0) {
          const safeScale = scaleMultiplier > 0 ? scaleMultiplier : 1 / 48;
          const bubbleR = 0.14 / safeScale;
          const halfT = (wall.leftOffset - wall.rightOffset) / 2;
          const tagDist = halfT + Math.max(placement.width * 0.45, bubbleR * 1.4);
          const [cx, cy] = placement.centerWorld;
          const tx = cx + wall.nx * placement.swingSign * tagDist;
          const ty = cy + wall.ny * placement.swingSign * tagDist;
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
      }
    }

    if (!resolvedViaConstruct) {
      shapes = buildDoorLeafShapes({
        componentId,
        wall,
        startAlong: placement.startAlong,
        width: placement.width,
        doorStyle: placement.doorStyle,
        swingSign: placement.swingSign,
        hingeSide: placement.hingeSide,
        swingAngle: placement.swingAngle,
        leafThickness: placement.leafThickness,
        frameWidth: placement.frameWidth,
        showThreshold: placement.showThreshold,
        tag,
        color,
        strokeWidth,
        swingDasharray,
        scaleMultiplier,
      });
    }

    if (!visible) {
      for (const s of shapes) {
        s.visible = false;
      }
    }

    doorGroups.push({
      componentId,
      componentType: 'Door',
      shapes,
      ...(visible === false ? { visible: false } : {}),
      warnings,
    });
  }

  return { openingsByWall, doorGroups };
}

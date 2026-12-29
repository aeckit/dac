import type { GeometryPrimitive, DiagnosticWarning } from './types';
import { evaluateExpression, evaluateStringTemplate, hasExpressionToken, STRING_TEMPLATE_FIELDS } from './expressions';
import { translatePrimitive, rotatePrimitiveAround } from './transforms';
import { isShapeVisible } from './visibility';

export const MAX_ARRAY_ITEMS = 1000;
export const MAX_ARRAY_DEPTH = 4;

const IDENTITY_FIELDS = new Set(['type', 'componentId', 'constructId', 'visible']);

export function isPolygonType(type?: string): boolean {
  return type === 'CAD::Shape::Polygon' || type === 'Polygon';
}

export function isLinearArrayType(type?: string): boolean {
  return type === 'CAD::Array::Linear' || type === 'LinearArray';
}

export function isPolarArrayType(type?: string): boolean {
  return type === 'CAD::Array::Polar' || type === 'PolarArray';
}

export function isExpandableType(type?: string): boolean {
  return isPolygonType(type) || isLinearArrayType(type) || isPolarArrayType(type);
}

/**
 * Expands a CAD::Shape::Polygon (regular or star polygon) into a closed CAD::Shape::Polyline.
 */
export function expandPolygon(
  shape: any,
  params: Record<string, any>
): GeometryPrimitive {
  const cx = Number(evaluateExpression(shape.cx ?? 0, params));
  const cy = Number(evaluateExpression(shape.cy ?? 0, params));
  const r = Number(evaluateExpression(shape.r ?? 1, params));
  const rawSides = Number(evaluateExpression(shape.sides ?? 6, params));
  const sides = Math.max(3, Math.round(isNaN(rawSides) ? 6 : rawSides));
  const rotationDeg = Number(evaluateExpression(shape.rotation ?? 90, params));
  const startRad = (rotationDeg * Math.PI) / 180;

  const hasInnerRadius = shape.innerRadius !== undefined && shape.innerRadius !== '';
  const innerRadius = hasInnerRadius ? Number(evaluateExpression(shape.innerRadius, params)) : 0;
  const isStar = hasInnerRadius && !isNaN(innerRadius) && innerRadius > 0;

  const points: [number, number][] = [];
  if (isStar) {
    const totalVertices = sides * 2;
    const step = (2 * Math.PI) / totalVertices;
    for (let i = 0; i < totalVertices; i++) {
      const radius = i % 2 === 0 ? r : innerRadius;
      const theta = startRad + i * step;
      points.push([cx + radius * Math.cos(theta), cy + radius * Math.sin(theta)]);
    }
  } else {
    const step = (2 * Math.PI) / sides;
    for (let i = 0; i < sides; i++) {
      const theta = startRad + i * step;
      points.push([cx + r * Math.cos(theta), cy + r * Math.sin(theta)]);
    }
  }

  const polyline: any = {
    type: 'CAD::Shape::Polyline',
    points,
    closed: true,
    rotation: 0,
  };

  if (shape.componentId !== undefined) polyline.componentId = shape.componentId;
  if (shape.visible !== undefined) polyline.visible = shape.visible;
  if (shape.color !== undefined) polyline.color = evaluateStringTemplate(shape.color, params);
  if (shape.strokeWidth !== undefined) polyline.strokeWidth = evaluateExpression(shape.strokeWidth, params);
  if (shape.strokeDasharray !== undefined) polyline.strokeDasharray = evaluateStringTemplate(shape.strokeDasharray, params);
  if (shape.fill !== undefined) polyline.fill = evaluateStringTemplate(shape.fill, params);
  if (shape.hatch !== undefined) polyline.hatch = evaluateStringTemplate(shape.hatch, params);
  if (shape.hatchScale !== undefined && shape.hatchScale !== '') {
    polyline.hatchScale = evaluateExpression(shape.hatchScale, params);
  }
  if (shape.cornerRadius !== undefined) polyline.cornerRadius = evaluateExpression(shape.cornerRadius, params);

  return polyline as GeometryPrimitive;
}

function preEvaluateLeafFields(shape: any, params: Record<string, any>): any {
  const cloned = JSON.parse(JSON.stringify(shape));
  for (const key of Object.keys(cloned)) {
    if (IDENTITY_FIELDS.has(key)) continue;

    if (key === 'points' && Array.isArray(cloned.points)) {
      cloned.points = cloned.points.map((pt: any) => [
        evaluateExpression(pt[0], params),
        evaluateExpression(pt[1], params),
      ]);
      continue;
    }

    if (key === 'parameterOverrides' && cloned.parameterOverrides && typeof cloned.parameterOverrides === 'object') {
      const nextOverrides: Record<string, any> = {};
      for (const [oKey, oVal] of Object.entries(cloned.parameterOverrides)) {
        nextOverrides[oKey] =
          hasExpressionToken(oVal)
            ? evaluateStringTemplate(oVal, params)
            : oVal;
      }
      cloned.parameterOverrides = nextOverrides;
      continue;
    }

    const val = cloned[key];
    if (typeof val === 'string') {
      cloned[key] = STRING_TEMPLATE_FIELDS.has(key)
        ? evaluateStringTemplate(val, params)
        : evaluateExpression(val, params);
    }
  }
  return cloned;
}

export interface ExpandContext {
  depth: number;
  budget: { remaining: number };
  warnings: DiagnosticWarning[];
  rootComponentId?: string;
  parentVisible?: boolean;
}

/**
 * Recursively expands Polygon, LinearArray, and PolarArray primitives into
 * flat leaf primitives with expressions resolved against local/array scopes.
 */
export function expandPrimitive(
  shape: any,
  params: Record<string, any>,
  ctx?: ExpandContext
): { shapes: GeometryPrimitive[]; warnings: DiagnosticWarning[] } {
  const context: ExpandContext = ctx ?? {
    depth: 0,
    budget: { remaining: MAX_ARRAY_ITEMS },
    warnings: [],
    rootComponentId: shape?.componentId,
    parentVisible: true,
  };

  const effectiveVisible = (context.parentVisible ?? true) && isShapeVisible(shape, params);

  if (isPolygonType(shape.type)) {
    const poly: any = expandPolygon(shape, params);
    if (!effectiveVisible) {
      poly.visible = false;
    } else if (shape.visible !== undefined) {
      poly.visible = true;
    }
    return { shapes: [poly], warnings: context.warnings };
  }

  if (!isLinearArrayType(shape.type) && !isPolarArrayType(shape.type)) {
    const leaf = preEvaluateLeafFields(shape, params);
    if (!effectiveVisible) {
      leaf.visible = false;
    } else if (shape.visible !== undefined) {
      leaf.visible = true;
    }
    return { shapes: [leaf], warnings: context.warnings };
  }

  if (context.depth >= MAX_ARRAY_DEPTH) {
    context.warnings.push({
      componentId: context.rootComponentId,
      message: `Array nesting exceeded maximum depth (${MAX_ARRAY_DEPTH}); nested array skipped.`,
    });
    return { shapes: [], warnings: context.warnings };
  }

  const items = Array.isArray(shape.items) ? shape.items : [];
  const rawCount = Number(evaluateExpression(shape.count ?? 0, params));
  const count = Math.max(0, Math.floor(isNaN(rawCount) ? 0 : rawCount));
  const expanded: GeometryPrimitive[] = [];

  if (isLinearArrayType(shape.type)) {
    const dx = Number(evaluateExpression(shape.dx ?? 0, params));
    const dy = Number(evaluateExpression(shape.dy ?? 0, params));

    for (let i = 0; i < count; i++) {
      if (context.budget.remaining <= 0) {
        context.warnings.push({
          componentId: context.rootComponentId,
          message: `Array expansion reached safety limit (${MAX_ARRAY_ITEMS} shapes) and was truncated.`,
        });
        break;
      }

      const childParams = { ...params, index: i };
      for (const item of items) {
        if (context.budget.remaining <= 0) break;
        const sub = expandPrimitive(item, childParams, {
          ...context,
          depth: context.depth + 1,
          parentVisible: effectiveVisible,
        });
        for (const leaf of sub.shapes) {
          if (context.budget.remaining <= 0) break;
          expanded.push(translatePrimitive(leaf, i * dx, i * dy));
          context.budget.remaining--;
        }
      }
    }
    return { shapes: expanded, warnings: context.warnings };
  }

  // PolarArray
  const cx = Number(evaluateExpression(shape.cx ?? 0, params));
  const cy = Number(evaluateExpression(shape.cy ?? 0, params));
  const startAngle = Number(evaluateExpression(shape.startAngle ?? 0, params));
  const sweepAngle = Number(evaluateExpression(shape.sweepAngle ?? 360, params));
  const includeEnd = Boolean(shape.includeEnd ?? false);
  const rotateItems = shape.rotateItems !== undefined ? Boolean(shape.rotateItems) : true;
  const stepAngle =
    count <= 0
      ? 0
      : includeEnd && count > 1
        ? sweepAngle / (count - 1)
        : sweepAngle / count;

  for (let i = 0; i < count; i++) {
    if (context.budget.remaining <= 0) {
      context.warnings.push({
        componentId: context.rootComponentId,
        message: `Array expansion reached safety limit (${MAX_ARRAY_ITEMS} shapes) and was truncated.`,
      });
      break;
    }

    const angleDeg = startAngle + i * stepAngle;
    const childParams = { ...params, index: i };
    for (const item of items) {
      if (context.budget.remaining <= 0) break;
      const sub = expandPrimitive(item, childParams, {
        ...context,
        depth: context.depth + 1,
      });
      for (const leaf of sub.shapes) {
        if (context.budget.remaining <= 0) break;
        expanded.push(rotatePrimitiveAround(leaf, cx, cy, angleDeg, rotateItems));
        context.budget.remaining--;
      }
    }
  }

  return { shapes: expanded, warnings: context.warnings };
}

import type { GeometryPrimitive, ConstructDocument } from './types';
import { evaluateExpression, evaluateStringTemplate } from './expressions';
import { expandPrimitive, MAX_ARRAY_ITEMS } from './expanders';
import { rotatePrimitiveAround, translatePrimitive } from './transforms';
import { isShapeVisible } from './visibility';

export function resolveDocumentParameters(
  doc?: { parameters?: Record<string, any> } | null,
  initialParams: Record<string, any> = {}
): Record<string, any> {
  const resolved: Record<string, any> = { ...initialParams };
  if (!doc?.parameters) return resolved;

  for (const [key, param] of Object.entries(doc.parameters)) {
    if (resolved[key] === undefined) {
      const val = param.value !== undefined ? param.value : param.default;
      resolved[key] = val;

      if (param.options) {
        const selectedOpt = param.options.find((opt: any) => opt.value === val);
        if (selectedOpt && selectedOpt.variables) {
          for (const [vKey, vVal] of Object.entries(selectedOpt.variables)) {
            resolved[`${key}.${vKey}`] = vVal;
          }
        }
      }
    }
  }

  return resolved;
}

export function resolveConstructParameters(
  constructDoc: ConstructDocument,
  overrides?: Record<string, any>,
  globalParams: Record<string, any> = {}
): Record<string, any> {
  const resolvedParams = resolveDocumentParameters(constructDoc, globalParams);

  if (overrides) {
    for (const [key, val] of Object.entries(overrides)) {
      const paramDef = constructDoc.parameters?.[key];
      const resolvedVal =
        paramDef?.type === 'string'
          ? evaluateStringTemplate(val, globalParams)
          : evaluateExpression(val as any, globalParams);
      resolvedParams[key] = resolvedVal;
      if (paramDef?.options) {
        const selectedOpt = paramDef.options.find((opt: any) => opt.value === resolvedVal);
        if (selectedOpt && selectedOpt.variables) {
          for (const [vKey, vVal] of Object.entries(selectedOpt.variables)) {
            resolvedParams[`${key}.${vKey}`] = vVal;
          }
        }
      }
    }
  }

  return resolvedParams;
}

export function resolveConstructGeometry(
  shape: GeometryPrimitive,
  constructDoc: ConstructDocument,
  globalParams: Record<string, any> = {}
): GeometryPrimitive[] {
  const s: any = shape;
  const resolvedParams = resolveConstructParameters(constructDoc, s.parameterOverrides, globalParams);

  const refX = Number(evaluateExpression(s.x || 0, globalParams));
  const refY = Number(evaluateExpression(s.y || 0, globalParams));
  const refRot = Number(evaluateExpression(s.rotation || 0, globalParams));
  const refVisible = isShapeVisible(s, globalParams);

  const results: GeometryPrimitive[] = [];
  let childAutoIndex = 0;

  for (const child of constructDoc.geometry) {
    const { shapes: expandedChildren } = expandPrimitive(child, resolvedParams, {
      depth: 0,
      budget: { remaining: MAX_ARRAY_ITEMS },
      warnings: [],
      rootComponentId: s.componentId,
      parentVisible: refVisible,
    });

    for (const leaf of expandedChildren) {
      const rotated = refRot !== 0 ? rotatePrimitiveAround(leaf, 0, 0, refRot, true) : leaf;
      const transformed =
        refX !== 0 || refY !== 0 ? translatePrimitive(rotated, refX, refY) : JSON.parse(JSON.stringify(rotated));

      if (leaf.componentId) {
        transformed.componentId = `${s.componentId || 'construct'}_${leaf.componentId}`;
      } else {
        transformed.componentId = `${s.componentId || 'construct'}_${childAutoIndex++}`;
      }

      results.push(transformed);
    }
  }

  return results;
}

/**
 * @deprecated Use `resolveConstructGeometry` instead.
 */
export const explodeConstruct = resolveConstructGeometry;

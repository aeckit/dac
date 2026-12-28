import { evaluateExpression } from './expressions';

/**
 * Evaluates a geometry primitive's `visible` property (boolean, number, or expression string)
 * against the resolved parameter scope. Defaults to `true` when omitted or empty.
 */
export function isShapeVisible(
  shape: Record<string, any> | undefined | null,
  params: Record<string, any> = {}
): boolean {
  if (!shape || shape.visible === undefined || shape.visible === null || shape.visible === '') {
    return true;
  }

  const evaluated =
    typeof shape.visible === 'boolean'
      ? shape.visible
      : evaluateExpression(shape.visible as any, params);

  if (evaluated === false || evaluated === 0) return false;
  if (typeof evaluated === 'string') {
    const normalized = evaluated.trim().toLowerCase();
    if (normalized === 'false' || normalized === '0') return false;
  }

  return true;
}

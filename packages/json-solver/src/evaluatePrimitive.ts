import type { GeometryPrimitive, SolvedPrimitive } from './types';
import { evaluateExpression, evaluateStringTemplate } from './expressions';
import { isShapeVisible } from './visibility';

/**
 * Evaluates a single leaf GeometryPrimitive with expressions resolved down to concrete values.
 * Text/string-bearing fields use `evaluateStringTemplate` so leading zeros and hyphens are preserved.
 */
export function evaluatePrimitive(
  shape: GeometryPrimitive,
  params: Record<string, any>
): SolvedPrimitive {
  const s: any = shape;
  const result: any = {
    ...s,
    type: s.type,
    componentId: s.componentId,
  };

  if (s.visible !== undefined) {
    result.visible = isShapeVisible(s, params);
  }

  // String-template fields (preserve leading zeros, hyphens, CSS strings)
  if (s.color !== undefined) result.color = evaluateStringTemplate(s.color, params);
  if (s.fill !== undefined) result.fill = evaluateStringTemplate(s.fill, params);
  if (s.strokeDasharray !== undefined) result.strokeDasharray = evaluateStringTemplate(s.strokeDasharray, params);
  if (s.hatch !== undefined) result.hatch = evaluateStringTemplate(s.hatch, params);
  if (s.href !== undefined) result.href = evaluateStringTemplate(s.href, params);
  if (s.fontFamily !== undefined) result.fontFamily = evaluateStringTemplate(s.fontFamily, params);

  if (s.text !== undefined) result.text = evaluateStringTemplate(s.text, params);
  if (s.textOverride !== undefined) result.textOverride = evaluateStringTemplate(s.textOverride, params);
  if (s.prefix !== undefined) result.prefix = evaluateStringTemplate(s.prefix, params);
  if (s.suffix !== undefined) result.suffix = evaluateStringTemplate(s.suffix, params);
  if (s.secondaryText !== undefined) result.secondaryText = evaluateStringTemplate(s.secondaryText, params);

  // Normalize 'auto' keywords so downstream renderers can apply environment defaults
  if (result.color === 'auto') result.color = '';
  if (result.fill === 'auto') result.fill = '';

  // Numeric & expression fields
  if (s.strokeWidth !== undefined) result.strokeWidth = evaluateExpression(s.strokeWidth, params);
  if (s.hatchScale !== undefined) {
    result.hatchScale = s.hatchScale === '' ? undefined : evaluateExpression(s.hatchScale, params);
  }
  if (s.x !== undefined) result.x = evaluateExpression(s.x, params);
  if (s.y !== undefined) result.y = evaluateExpression(s.y, params);
  if (Array.isArray(s.points)) {
    result.points = s.points.map((pt: any) => [
      evaluateExpression(pt[0], params),
      evaluateExpression(pt[1], params),
    ]);
  }
  if (s.closed !== undefined) {
    result.closed = typeof s.closed === 'boolean' ? s.closed : evaluateExpression(s.closed, params);
  }
  if (s.cornerRadius !== undefined) result.cornerRadius = evaluateExpression(s.cornerRadius, params);
  if (s.x1 !== undefined) result.x1 = evaluateExpression(s.x1, params);
  if (s.y1 !== undefined) result.y1 = evaluateExpression(s.y1, params);
  if (s.x2 !== undefined) result.x2 = evaluateExpression(s.x2, params);
  if (s.y2 !== undefined) result.y2 = evaluateExpression(s.y2, params);
  if (s.cx !== undefined) result.cx = evaluateExpression(s.cx, params);
  if (s.cy !== undefined) result.cy = evaluateExpression(s.cy, params);
  if (s.r !== undefined) result.r = evaluateExpression(s.r, params);
  if (s.startAngle !== undefined) result.startAngle = evaluateExpression(s.startAngle, params);
  if (s.endAngle !== undefined) result.endAngle = evaluateExpression(s.endAngle, params);
  if (s.sweepDirection !== undefined) result.sweepDirection = evaluateStringTemplate(s.sweepDirection, params);
  if (s.width !== undefined) result.width = evaluateExpression(s.width, params);
  if (s.height !== undefined) result.height = evaluateExpression(s.height, params);
  if (s.dx !== undefined) result.dx = evaluateExpression(s.dx, params);
  if (s.dy !== undefined) result.dy = evaluateExpression(s.dy, params);
  if (s.shoulderLength !== undefined) result.shoulderLength = evaluateExpression(s.shoulderLength, params);
  if (s.textPosition !== undefined) result.textPosition = evaluateExpression(s.textPosition, params);
  if (s.format !== undefined) result.format = evaluateStringTemplate(s.format, params);
  if (s.fontSize !== undefined) result.fontSize = evaluateExpression(s.fontSize, params);
  if (s.fontWeight !== undefined) result.fontWeight = evaluateExpression(s.fontWeight, params);
  if (s.letterSpacing !== undefined) result.letterSpacing = evaluateExpression(s.letterSpacing, params);
  if (s.textAnchor !== undefined) result.textAnchor = evaluateStringTemplate(s.textAnchor, params);
  if (s.dominantBaseline !== undefined) result.dominantBaseline = evaluateStringTemplate(s.dominantBaseline, params);
  if (s.centerAngle !== undefined) result.centerAngle = evaluateExpression(s.centerAngle, params);
  if (s.spanAngle !== undefined) result.spanAngle = evaluateExpression(s.spanAngle, params);
  if (s.direction !== undefined) result.direction = evaluateStringTemplate(s.direction, params);
  if (s.textLength !== undefined) result.textLength = evaluateExpression(s.textLength, params);
  if (s.rotation !== undefined) result.rotation = evaluateExpression(s.rotation, params);
  if (s.offset !== undefined) result.offset = evaluateExpression(s.offset, params);
  if (s.cropX !== undefined) result.cropX = evaluateExpression(s.cropX, params);
  if (s.cropY !== undefined) result.cropY = evaluateExpression(s.cropY, params);
  if (s.imgWidth !== undefined) result.imgWidth = evaluateExpression(s.imgWidth, params);
  if (s.imgHeight !== undefined) result.imgHeight = evaluateExpression(s.imgHeight, params);

  if (s.type === 'CAD::Annotation::ArcText' || s.type === 'ArcText') {
    if (result.cx === undefined) result.cx = 0;
    if (result.cy === undefined) result.cy = 0;
    if (result.centerAngle === undefined) result.centerAngle = 90;
    if (result.spanAngle === undefined) result.spanAngle = 180;
    if (result.direction === undefined) result.direction = 'cw';
    if (result.dominantBaseline === undefined) result.dominantBaseline = 'central';
  }

  return result as SolvedPrimitive;
}

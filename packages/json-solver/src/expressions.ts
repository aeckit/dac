export const STRING_TEMPLATE_FIELDS = new Set([
  'text',
  'textOverride',
  'prefix',
  'suffix',
  'secondaryText',
  'fontFamily',
  'color',
  'fill',
  'strokeDasharray',
  'hatch',
  'href',
]);

/**
 * Interpolates `{parameters.<key>}` and `{index}` tokens while preserving
 * string literals verbatim (never coercing leading zeros or evaluating hyphens as math).
 */
export function evaluateStringTemplate(expr: unknown, params: Record<string, any>): string {
  if (expr === undefined || expr === null) return '';
  if (typeof expr !== 'string') return String(expr);
  if (expr === '') return '';

  let parsed = expr;
  if (params.index !== undefined && parsed.includes('{index}')) {
    parsed = parsed.split('{index}').join(String(params.index));
  }
  if (parsed.includes('{parameters.')) {
    for (const [key, val] of Object.entries(params)) {
      parsed = parsed.split(`{parameters.${key}}`).join(String(val ?? ''));
    }
  }
  return parsed;
}

export function evaluateExpression(expr: any, params: Record<string, any>): any {
  if (typeof expr !== 'string') return expr;
  if (expr.trim() === '') return expr;

  const hasParamToken = expr.includes('{parameters.');
  const hasIndexToken = params.index !== undefined && expr.includes('{index}');

  if (!hasParamToken && !hasIndexToken) {
    const num = Number(expr);
    return isNaN(num) ? expr : num;
  }

  let parsed = expr;
  if (hasIndexToken) {
    parsed = parsed.split('{index}').join(String(params.index));
  }
  if (hasParamToken) {
    for (const [key, val] of Object.entries(params)) {
      parsed = parsed.split(`{parameters.${key}}`).join(String(val));
    }
  }

  parsed = parsed.replace(/px/g, '');

  try {
    return new Function(`return (${parsed})`)();
  } catch (err) {
    return parsed;
  }
}

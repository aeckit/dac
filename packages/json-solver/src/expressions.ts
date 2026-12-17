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

const EXPRESSION_TOKEN_REGEX = /\{(?:parameters|grids)\.[^}]+\}|\{index\}/;

/**
 * Returns true if the given value is a string containing any DaC expression token
 * (`{parameters.<key>}`, `{grids.<label>}`, or `{index}`).
 */
export function hasExpressionToken(expr: unknown): expr is string {
  return typeof expr === 'string' && EXPRESSION_TOKEN_REGEX.test(expr);
}

function replaceGridTokens(
  input: string,
  params: Record<string, any>,
  fallbackEmpty: boolean
): string {
  if (!input.includes('{grids.')) return input;
  let parsed = input;

  const gridsObj = params.grids;
  if (gridsObj && typeof gridsObj === 'object') {
    for (const [label, val] of Object.entries(gridsObj)) {
      parsed = parsed.split(`{grids.${label}}`).join(String(fallbackEmpty ? (val ?? '') : val));
    }
  }

  for (const [key, val] of Object.entries(params)) {
    if (key.startsWith('grids.')) {
      const label = key.slice('grids.'.length);
      parsed = parsed.split(`{grids.${label}}`).join(String(fallbackEmpty ? (val ?? '') : val));
    }
  }

  return parsed;
}

/**
 * Interpolates `{parameters.<key>}`, `{grids.<label>}`, and `{index}` tokens while preserving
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
      if (key === 'grids') continue;
      parsed = parsed.split(`{parameters.${key}}`).join(String(val ?? ''));
    }
  }
  parsed = replaceGridTokens(parsed, params, true);
  return parsed;
}

export function evaluateExpression(expr: any, params: Record<string, any>): any {
  if (typeof expr !== 'string') return expr;
  if (expr.trim() === '') return expr;

  const hasParamToken = expr.includes('{parameters.');
  const hasGridToken = expr.includes('{grids.');
  const hasIndexToken = params.index !== undefined && expr.includes('{index}');

  if (!hasParamToken && !hasGridToken && !hasIndexToken) {
    const num = Number(expr);
    return isNaN(num) ? expr : num;
  }

  let parsed = expr;
  if (hasIndexToken) {
    parsed = parsed.split('{index}').join(String(params.index));
  }
  if (hasParamToken) {
    for (const [key, val] of Object.entries(params)) {
      if (key === 'grids') continue;
      parsed = parsed.split(`{parameters.${key}}`).join(String(val));
    }
  }
  if (hasGridToken) {
    parsed = replaceGridTokens(parsed, params, false);
  }

  parsed = parsed.replace(/px/g, '');

  try {
    return new Function(`return (${parsed})`)();
  } catch (err) {
    return parsed;
  }
}

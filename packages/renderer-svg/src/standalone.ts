import type { CadTheme } from './theme';

const THEME_VAR_MAP: Record<string, keyof CadTheme> = {
  '--cad-bg': 'background',
  '--cad-grid': 'grid',
  '--cad-stroke': 'defaultStroke',
  '--cad-hatch': 'hatch',
  '--cad-dim-line': 'dimensionLine',
  '--cad-text': 'text',
  '--cad-dim-text': 'dimensionText',
  '--cad-origin-x': 'originX',
  '--cad-origin-y': 'originY',
  '--cad-image-bg': 'imageFallbackBg',
  '--cad-image-border': 'imageFallbackBorder',
  '--cad-image-text': 'imageFallbackText',
  '--cad-sel-stroke': 'selectionStroke',
  '--cad-sel-hover': 'selectionHover',
  '--cad-hidden-stroke': 'hiddenStroke',
};

/**
 * Replaces CSS custom properties `var(--cad-*)` (with optional fallbacks) and
 * marker `currentColor` references with concrete theme colors so standalone
 * SVG rasterizers (such as resvg) render identically to browsers.
 */
export function inlineSvgThemeVariables(svg: string, theme: CadTheme): string {
  let result = svg.replace(
    /var\(\s*(--cad-[a-z-]+)\s*(?:,\s*([^)]+))?\)/g,
    (match, varName: string, fallback?: string) => {
      const key = THEME_VAR_MAP[varName];
      if (key) {
        const value = theme[key];
        if (value !== undefined) return value;
        if (key === 'hiddenStroke') return '#a78bfa';
      }
      if (fallback !== undefined) return fallback.trim();
      return match;
    }
  );

  // Standalone SVG rasterizers often resolve `currentColor` inside <marker> to black
  // instead of the referencing element's color. Substitute the theme's dimensionLine color.
  result = result
    .replace(/(<path[^>]*class="dimension-arrow"[^>]*fill=")currentColor(")/g, `$1${theme.dimensionLine}$2`)
    .replace(/(\.dimension-arrow\s*\{\s*fill:\s*)currentColor(\s*;?\s*\})/g, `$1${theme.dimensionLine}$2`);

  return result;
}

export interface ParsedViewBox {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

/**
 * Parses the numeric viewBox attribute from an SVG root tag.
 */
export function parseSvgViewBox(svg: string): ParsedViewBox | null {
  const match = svg.match(/<svg\b[^>]*\bviewBox="([^"]+)"/i);
  if (!match) return null;

  const parts = match[1].trim().split(/[\s,]+/).map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
    return null;
  }

  const [minX, minY, width, height] = parts;
  if (width <= 0 || height <= 0) return null;
  return { minX, minY, width, height };
}

export interface StandaloneSvgOptions {
  /** Target output width in pixels. Height is derived from viewBox aspect ratio. */
  width?: number;
}

export interface StandaloneSvgResult {
  svg: string;
  width: number;
  height: number;
}

/**
 * Prepares a DaC SVG string for standalone image export / rasterization:
 * - Resolves CSS theme variables (`var(--cad-*)`) to concrete colors
 * - Sets explicit pixel `width` and `height` matching the `viewBox` aspect ratio
 */
export function prepareStandaloneSvg(
  svg: string,
  theme: CadTheme,
  options: StandaloneSvgOptions = {}
): StandaloneSvgResult {
  const targetWidth = Math.max(1, Math.round(options.width ?? 1600));
  const vb = parseSvgViewBox(svg);
  const aspectRatio = vb ? vb.height / vb.width : 0.75;
  const targetHeight = Math.max(1, Math.round(targetWidth * aspectRatio));

  let output = inlineSvgThemeVariables(svg, theme);

  output = output.replace(/<svg\b([^>]*)>/i, (_full, rawAttrs: string) => {
    let attrs = rawAttrs
      .replace(/\s+width="[^"]*"/gi, '')
      .replace(/\s+height="[^"]*"/gi, '');
    return `<svg${attrs} width="${targetWidth}" height="${targetHeight}">`;
  });

  return {
    svg: output,
    width: targetWidth,
    height: targetHeight,
  };
}

import type { DetailDocument, PlanDocument, ConstructDocument } from '@aeckit/dac-json-solver';
import { solveDocumentGeometry, resolveScaleMultiplier } from '@aeckit/dac-json-solver';
import { computeBoundingBox } from './bounds';
import { renderSolvedGroups } from './renderer';
import { getDefs } from './defs';
import { collectHatchVariants } from './hatches';
import { getStyles } from './styles';
import { CadTheme, BlueprintTheme, PaperTheme } from './theme';

export type CadThemeInput = 'light' | 'dark' | CadTheme;

export function resolveCadTheme(theme?: CadThemeInput): CadTheme {
  if (!theme || theme === 'light') return PaperTheme;
  if (theme === 'dark') return BlueprintTheme;
  return theme;
}

export interface ThumbnailOptions {
  theme?: CadThemeInput;
  paddingRatio?: number;
  constructResolver?: (id: string) => ConstructDocument | undefined;
}

/**
 * Generates an auto-fitted standalone SVG string thumbnail for any DaC Detail or Construct document.
 */
export function renderThumbnailSvg(
  doc: DetailDocument | PlanDocument | ConstructDocument,
  options: ThumbnailOptions = {}
): string {
  const { theme, paddingRatio = 0.15, constructResolver } = options;

  if (!doc || !Array.isArray(doc.geometry)) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"></svg>`;
  }

  const scale = 'scale' in doc && typeof doc.scale === 'string' ? resolveScaleMultiplier(doc.scale) : 1;

  // Solve geometry with Cartesian Y=0 at origin
  const groups = solveDocumentGeometry(doc as any, scale, {}, 0, constructResolver);
  const geometries = renderSolvedGroups(groups, scale, 0, false, false);
  const extraHatches = collectHatchVariants(groups, scale);
  const bounds = computeBoundingBox(groups, { includeHidden: false });

  const padding = Math.max(bounds.width, bounds.height) * paddingRatio + 1;
  const vbX = bounds.minX - padding;
  const vbY = -(bounds.maxY + padding);
  const vbW = bounds.width + padding * 2;
  const vbH = bounds.height + padding * 2;
  const resolvedTheme = resolveCadTheme(theme);

  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" class="w-full h-full pointer-events-none select-none">
  ${getDefs(scale, extraHatches)}
  ${geometries}
  ${getStyles(resolvedTheme)}
</svg>
  `.trim();
}

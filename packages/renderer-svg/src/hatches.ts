import type { SolvedGroup } from '@aeckit/dac-json-solver';

export const ARCHITECTURAL_HATCH_PATTERNS: Record<string, string> = {
  WallCut: 'hatch-wall-cut',
  Concrete: 'hatch-concrete',
  Masonry: 'hatch-masonry',
  BattInsulation: 'hatch-batt-insulation',
  Earth: 'hatch-earth',
  Gravel: 'hatch-gravel',
};

/**
 * Normalizes a per-shape `hatchScale` multiplier to a safe positive number.
 * Undefined, empty, non-finite, or non-positive values default to `1`.
 */
export function normalizeHatchScale(raw?: number | string): number {
  if (raw === undefined || raw === null || raw === '') return 1;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 1;
  const rounded = Math.round(parsed * 10000) / 10000;
  return rounded > 0 ? rounded : 1;
}

/**
 * Formats a normalized hatch scale into an SVG-ID-safe token (e.g. 0.5 -> "0_5", 2 -> "2").
 */
export function formatHatchScaleToken(hatchScale: number): string {
  return String(hatchScale).replace(/\./g, '_');
}

/**
 * Resolves a hatch keyword + optional `hatchScale` + optional scope suffix
 * to its SVG `<pattern>` id, or null if unsupported/non-pattern.
 */
export function resolveHatchPatternId(
  hatch?: string,
  hatchScale?: number | string,
  scope?: string
): string | null {
  if (!hatch) return null;
  const baseId = ARCHITECTURAL_HATCH_PATTERNS[hatch];
  if (!baseId) return null;

  const normalizedScale = normalizeHatchScale(hatchScale);
  const scaleSuffix = Math.abs(normalizedScale - 1) < 1e-6 ? '' : `-s${formatHatchScaleToken(normalizedScale)}`;
  const scopeSuffix = scope ? `-${scope}` : '';
  return `${baseId}${scaleSuffix}${scopeSuffix}`;
}

export interface FillAndHatchResult {
  baseFill: string;
  hatchPatternId: string | null;
}

/**
 * Resolves fill and optional SVG pattern hatch overlay for closed shapes.
 * Open shapes never receive hatch patterns.
 */
export function resolveClosedFillAndHatch(
  fill: string | undefined,
  hatch: string | undefined,
  isClosed: boolean,
  hatchScale?: number | string,
  scope?: string
): FillAndHatchResult {
  const baseFill = fill && fill !== 'transparent' ? fill : 'none';
  if (!isClosed) {
    return { baseFill, hatchPatternId: null };
  }
  const hatchPatternId = resolveHatchPatternId(hatch, hatchScale, scope);
  return { baseFill, hatchPatternId };
}

export interface HatchPatternVariant {
  id: string;
  hatch: string;
  drawingScale: number;
  hatchScale: number;
}

export interface CollectHatchVariantsOptions {
  /** Optional scope suffix (e.g. viewport ID) for isolated pattern IDs on sheets. */
  scope?: string;
  /** When true, also include default hatchScale=1 variants (needed for scaled viewports). */
  includeDefaultScale?: boolean;
}

function isHatchableClosedShape(shape: { type?: string; closed?: boolean }): boolean {
  if (shape.type === 'CAD::Shape::Rectangle' || shape.type === 'Rectangle') return true;
  if (shape.type === 'CAD::Shape::Polyline' || shape.type === 'Polyline') return Boolean(shape.closed);
  return false;
}

/**
 * Collects unique custom-scaled (or scoped) hatch pattern variants referenced by solved geometry groups.
 */
export function collectHatchVariants(
  groups: SolvedGroup[],
  drawingScale: number,
  options: CollectHatchVariantsOptions = {}
): HatchPatternVariant[] {
  const { scope, includeDefaultScale = false } = options;
  const variants = new Map<string, HatchPatternVariant>();

  for (const group of groups) {
    for (const shape of group.shapes) {
      if (!isHatchableClosedShape(shape) || !shape.hatch) continue;
      if (!ARCHITECTURAL_HATCH_PATTERNS[shape.hatch]) continue;

      const normalizedScale = normalizeHatchScale(shape.hatchScale);
      const isDefaultScale = Math.abs(normalizedScale - 1) < 1e-6;
      if (isDefaultScale && !scope && !includeDefaultScale) continue;

      const id = resolveHatchPatternId(shape.hatch, normalizedScale, scope);
      if (!id || variants.has(id)) continue;

      variants.set(id, {
        id,
        hatch: shape.hatch,
        drawingScale,
        hatchScale: normalizedScale,
      });
    }
  }

  return Array.from(variants.values());
}

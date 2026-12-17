export const ARCHITECTURAL_HATCH_PATTERNS: Record<string, string> = {
  WallCut: 'hatch-wall-cut',
  Concrete: 'hatch-concrete',
  Masonry: 'hatch-masonry',
  BattInsulation: 'hatch-batt-insulation',
};

/**
 * Resolves a hatch keyword to its SVG `<pattern>` id, or null if unsupported/non-pattern.
 */
export function resolveHatchPatternId(hatch?: string): string | null {
  if (!hatch) return null;
  return ARCHITECTURAL_HATCH_PATTERNS[hatch] ?? null;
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
  isClosed: boolean
): FillAndHatchResult {
  const baseFill = fill && fill !== 'transparent' ? fill : 'none';
  if (!isClosed) {
    return { baseFill, hatchPatternId: null };
  }
  const hatchPatternId = resolveHatchPatternId(hatch);
  return { baseFill, hatchPatternId };
}

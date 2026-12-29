import { ARCHITECTURAL_HATCH_PATTERNS, normalizeHatchScale, resolveHatchPatternId } from './hatches';
import { renderGravelPatternDef } from './gravelPattern';

/**
 * Generates an SVG `<pattern>` definition for a single architectural hatch
 * at the given drawing scale and per-shape `hatchScale` multiplier.
 *
 * Stroke thickness stays paper-normalized (hairline ~0.35pt) while pattern geometry
 * scales proportionally with `hatchScale` (2 = 2x wider spacing, 0.5 = 2x denser).
 */
export function renderHatchPatternDef(
  hatch: string,
  drawingScale: number,
  hatchScale: number | string = 1,
  idOverride?: string
): string | null {
  const safeScale = drawingScale > 0 ? drawingScale : 1;
  const safeHatchScale = normalizeHatchScale(hatchScale);
  const id = idOverride ?? resolveHatchPatternId(hatch, safeHatchScale);
  if (!id) return null;

  const hatchStroke = (0.35 / 72) / safeScale;

  switch (hatch) {
    case 'WallCut': {
      const cutStep = (0.125 * safeHatchScale) / safeScale;
      return `<pattern id="${id}" width="${cutStep}" height="${cutStep}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="${cutStep}" class="cad-hatch" stroke-width="${hatchStroke}" />
      </pattern>`;
    }
    case 'Concrete': {
      const concreteStep = (0.3 * safeHatchScale) / safeScale;
      return `<pattern id="${id}" width="${concreteStep}" height="${concreteStep}" patternUnits="userSpaceOnUse">
        <polygon points="${concreteStep * 0.2},${concreteStep * 0.25} ${concreteStep * 0.35},${concreteStep * 0.15} ${concreteStep * 0.3},${concreteStep * 0.35}" fill="none" class="cad-hatch" stroke-width="${hatchStroke}" />
        <circle cx="${concreteStep * 0.75}" cy="${concreteStep * 0.3}" r="${hatchStroke}" fill="var(--cad-hatch)" stroke="none" />
        <circle cx="${concreteStep * 0.55}" cy="${concreteStep * 0.78}" r="${hatchStroke}" fill="var(--cad-hatch)" stroke="none" />
        <polygon points="${concreteStep * 0.7},${concreteStep * 0.75} ${concreteStep * 0.85},${concreteStep * 0.65} ${concreteStep * 0.82},${concreteStep * 0.85}" fill="none" class="cad-hatch" stroke-width="${hatchStroke}" />
      </pattern>`;
    }
    case 'Masonry': {
      const masonryW = (0.25 * safeHatchScale) / safeScale;
      const masonryH = (0.125 * safeHatchScale) / safeScale;
      return `<pattern id="${id}" width="${masonryW}" height="${masonryH * 2}" patternUnits="userSpaceOnUse">
        <line x1="0" y1="0" x2="${masonryW}" y2="0" class="cad-hatch" stroke-width="${hatchStroke}" />
        <line x1="0" y1="${masonryH}" x2="${masonryW}" y2="${masonryH}" class="cad-hatch" stroke-width="${hatchStroke}" />
        <line x1="0" y1="0" x2="0" y2="${masonryH}" class="cad-hatch" stroke-width="${hatchStroke}" />
        <line x1="${masonryW * 0.5}" y1="${masonryH}" x2="${masonryW * 0.5}" y2="${masonryH * 2}" class="cad-hatch" stroke-width="${hatchStroke}" />
      </pattern>`;
    }
    case 'BattInsulation': {
      const battW = (0.2 * safeHatchScale) / safeScale;
      const battH = (0.25 * safeHatchScale) / safeScale;
      return `<pattern id="${id}" width="${battW}" height="${battH}" patternUnits="userSpaceOnUse">
        <path d="M 0 ${battH * 0.25} Q ${battW * 0.5} 0 ${battW} ${battH * 0.25} Q ${battW * 0.5} ${battH * 0.5} 0 ${battH * 0.75} Q ${battW * 0.5} ${battH} ${battW} ${battH * 0.75}" fill="none" class="cad-hatch" stroke-width="${hatchStroke}" />
      </pattern>`;
    }
    case 'Earth': {
      const s = (0.6 * safeHatchScale) / safeScale;
      const half = s * 0.5;
      const d = [
        // Top-left cluster (3 horizontal lines spanning full quadrant, 1/6s pitch)
        `M 0 ${s * (1 / 12)} H ${half}`,
        `M 0 ${s * (3 / 12)} H ${half}`,
        `M 0 ${s * (5 / 12)} H ${half}`,
        // Top-right cluster (3 vertical lines spanning full quadrant)
        `M ${s * (7 / 12)} 0 V ${half}`,
        `M ${s * (9 / 12)} 0 V ${half}`,
        `M ${s * (11 / 12)} 0 V ${half}`,
        // Bottom-left cluster (3 vertical lines spanning full quadrant)
        `M ${s * (1 / 12)} ${half} V ${s}`,
        `M ${s * (3 / 12)} ${half} V ${s}`,
        `M ${s * (5 / 12)} ${half} V ${s}`,
        // Bottom-right cluster (3 horizontal lines spanning full quadrant)
        `M ${half} ${s * (7 / 12)} H ${s}`,
        `M ${half} ${s * (9 / 12)} H ${s}`,
        `M ${half} ${s * (11 / 12)} H ${s}`,
      ].join(' ');
      return `<pattern id="${id}" width="${s}" height="${s}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <path d="${d}" fill="none" class="cad-hatch" stroke-width="${hatchStroke}" />
      </pattern>`;
    }
    case 'Gravel': {
      const s = (1.6 * safeHatchScale) / safeScale;
      return renderGravelPatternDef(id, s, hatchStroke);
    }
    default:
      return null;
  }
}

/**
 * Renders the default (hatchScale = 1) `<pattern>` definitions for all built-in architectural hatches.
 */
export function renderAllBaseHatchPatterns(drawingScale: number): string {
  return Object.keys(ARCHITECTURAL_HATCH_PATTERNS)
    .map((hatch) => renderHatchPatternDef(hatch, drawingScale, 1))
    .filter((markup): markup is string => Boolean(markup))
    .join('\n      ');
}

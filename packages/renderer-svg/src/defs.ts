import { ARCHITECTURAL_HATCH_PATTERNS, type HatchPatternVariant } from './hatches';
import { renderAllBaseHatchPatterns, renderHatchPatternDef } from './hatchPatterns';

export function getDefs(scale = 1, extraPatterns: HatchPatternVariant[] = []): string {
  const safeScale = scale > 0 ? scale : 1;
  const basePatternIds = new Set(Object.values(ARCHITECTURAL_HATCH_PATTERNS));
  const seenIds = new Set<string>(basePatternIds);

  const extraPatternMarkup = extraPatterns
    .filter((variant) => {
      if (!variant.id || seenIds.has(variant.id)) return false;
      seenIds.add(variant.id);
      return true;
    })
    .map((variant) =>
      renderHatchPatternDef(variant.hatch, variant.drawingScale, variant.hatchScale, variant.id)
    )
    .filter((markup): markup is string => Boolean(markup))
    .join('\n      ');

  return `
    <defs>
      <marker id="arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 2 L 10 5 L 0 8 z" class="dimension-arrow" fill="currentColor" />
      </marker>
      <marker id="origin-arrow-x" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
        <path d="M 0 2 L 10 5 L 0 8 z" fill="var(--cad-origin-x)" />
      </marker>
      <marker id="origin-arrow-y" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
        <path d="M 0 2 L 10 5 L 0 8 z" fill="var(--cad-origin-y)" />
      </marker>
      <filter id="hover-text-bg" x="-2%" y="-5%" width="104%" height="110%">
        <feFlood flood-color="rgba(148, 163, 184, 0.2)" result="bg" />
        <feMerge>
          <feMergeNode in="bg" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      ${renderAllBaseHatchPatterns(safeScale)}${extraPatternMarkup ? `\n      ${extraPatternMarkup}` : ''}
    </defs>
  `;
}

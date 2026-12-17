export function getDefs(scale = 1): string {
  const safeScale = scale > 0 ? scale : 1;
  // Paper-normalized hatch spacing (~0.125" on paper)
  const cutStep = 0.125 / safeScale;
  const hatchStroke = (0.75 / 72) / safeScale;
  const masonryW = 0.25 / safeScale;
  const masonryH = 0.125 / safeScale;
  const concreteStep = 0.3 / safeScale;
  const battW = 0.2 / safeScale;
  const battH = 0.25 / safeScale;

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
      <pattern id="hatch-wall-cut" width="${cutStep}" height="${cutStep}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="${cutStep}" class="cad-hatch" stroke-width="${hatchStroke}" />
      </pattern>
      <pattern id="hatch-concrete" width="${concreteStep}" height="${concreteStep}" patternUnits="userSpaceOnUse">
        <polygon points="${concreteStep * 0.2},${concreteStep * 0.25} ${concreteStep * 0.35},${concreteStep * 0.15} ${concreteStep * 0.3},${concreteStep * 0.35}" fill="none" class="cad-hatch" stroke-width="${hatchStroke}" />
        <circle cx="${concreteStep * 0.75}" cy="${concreteStep * 0.3}" r="${hatchStroke}" class="cad-hatch" fill="var(--cad-hatch)" />
        <circle cx="${concreteStep * 0.55}" cy="${concreteStep * 0.78}" r="${hatchStroke}" class="cad-hatch" fill="var(--cad-hatch)" />
        <polygon points="${concreteStep * 0.7},${concreteStep * 0.75} ${concreteStep * 0.85},${concreteStep * 0.65} ${concreteStep * 0.82},${concreteStep * 0.85}" fill="none" class="cad-hatch" stroke-width="${hatchStroke}" />
      </pattern>
      <pattern id="hatch-masonry" width="${masonryW}" height="${masonryH * 2}" patternUnits="userSpaceOnUse">
        <line x1="0" y1="0" x2="${masonryW}" y2="0" class="cad-hatch" stroke-width="${hatchStroke}" />
        <line x1="0" y1="${masonryH}" x2="${masonryW}" y2="${masonryH}" class="cad-hatch" stroke-width="${hatchStroke}" />
        <line x1="0" y1="0" x2="0" y2="${masonryH}" class="cad-hatch" stroke-width="${hatchStroke}" />
        <line x1="${masonryW * 0.5}" y1="${masonryH}" x2="${masonryW * 0.5}" y2="${masonryH * 2}" class="cad-hatch" stroke-width="${hatchStroke}" />
      </pattern>
      <pattern id="hatch-batt-insulation" width="${battW}" height="${battH}" patternUnits="userSpaceOnUse">
        <path d="M 0 ${battH * 0.25} Q ${battW * 0.5} 0 ${battW} ${battH * 0.25} Q ${battW * 0.5} ${battH * 0.5} 0 ${battH * 0.75} Q ${battW * 0.5} ${battH} ${battW} ${battH * 0.75}" fill="none" class="cad-hatch" stroke-width="${hatchStroke}" />
      </pattern>
    </defs>
  `;
}

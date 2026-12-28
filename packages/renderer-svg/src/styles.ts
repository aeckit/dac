import { CadTheme, BlueprintTheme } from './theme';

export function getStyles(theme: CadTheme = BlueprintTheme): string {
  return `
    <style>
      :root, svg {
        --cad-bg: ${theme.background};
        --cad-grid: ${theme.grid};
        --cad-stroke: ${theme.defaultStroke};
        --cad-hatch: ${theme.hatch};
        --cad-dim-line: ${theme.dimensionLine};
        --cad-text: ${theme.text};
        --cad-dim-text: ${theme.dimensionText};
        --cad-origin-x: ${theme.originX};
        --cad-origin-y: ${theme.originY};
        --cad-image-bg: ${theme.imageFallbackBg};
        --cad-image-border: ${theme.imageFallbackBorder};
        --cad-image-text: ${theme.imageFallbackText};
        --cad-sel-stroke: ${theme.selectionStroke};
        --cad-sel-hover: ${theme.selectionHover};
        --cad-hidden-stroke: ${theme.hiddenStroke ?? '#a78bfa'};
      }
      
      .blueprint-bg { fill: var(--cad-bg); }
      .grid-line { stroke: var(--cad-grid); stroke-width: 0.01; }
      .cad-outline { stroke: var(--cad-stroke); stroke-width: 0.025; stroke-linecap: round; stroke-linejoin: round; fill: none; }
      .cad-hatch { stroke: var(--cad-hatch); }
      .dimension-line { stroke: var(--cad-dim-line); stroke-dasharray: 0.04,0.04; }
      .dimension-main-line { stroke: var(--cad-dim-line); color: var(--cad-dim-line); }
      .dimension-arrow { fill: currentColor; }
      .leader-line { stroke: var(--cad-dim-line); color: var(--cad-dim-line); stroke-dasharray: none; fill: none; }
      .cad-text { fill: var(--cad-text); font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-weight: bold; }
      .dim-text { fill: var(--cad-dim-text); font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-weight: bold; text-anchor: middle; }
      .dim-secondary-text { opacity: 0.85; }
      .pointer-cursor { cursor: pointer; }
      
      .interactive-component text {
        pointer-events: bounding-box;
        cursor: pointer;
      }

      .cad-hidden-geometry rect:not(.cad-hit-area):not([stroke="none"]),
      .cad-hidden-geometry circle:not(.cad-hit-area):not([stroke="none"]),
      .cad-hidden-geometry line:not(.cad-hit-area):not([stroke="none"]),
      .cad-hidden-geometry polyline:not(.cad-hit-area):not([stroke="none"]),
      .cad-hidden-geometry polygon:not(.cad-hit-area):not([stroke="none"]),
      .cad-hidden-geometry path:not(.cad-hit-area):not([stroke="none"]) {
        stroke: var(--cad-hidden-stroke) !important;
        color: var(--cad-hidden-stroke) !important;
        stroke-dasharray: var(--cad-hidden-dash, 0.1 0.06) !important;
        fill-opacity: 0.25;
      }
      .cad-hidden-geometry rect[stroke="none"],
      .cad-hidden-geometry polygon[stroke="none"],
      .cad-hidden-geometry path[stroke="none"] {
        opacity: 0.35;
      }
      .cad-hidden-geometry text {
        fill: var(--cad-hidden-stroke) !important;
      }
      .cad-hidden-geometry image {
        opacity: 0.35;
      }

      @media print {
        .cad-hidden-geometry {
          display: none !important;
        }
      }

      .selected-highlight rect:not(.cad-hit-area):not([stroke="none"]),
      .selected-highlight circle:not(.cad-hit-area):not([stroke="none"]),
      .selected-highlight line:not(.cad-hit-area):not([stroke="none"]),
      .selected-highlight polyline:not(.cad-hit-area):not([stroke="none"]),
      .selected-highlight polygon:not(.cad-hit-area):not([stroke="none"]),
      .selected-highlight path:not(.cad-hit-area):not([stroke="none"]) {
        stroke: var(--cad-sel-stroke) !important;
        color: var(--cad-sel-stroke) !important;
        transition: stroke 0.2s ease;
      }
      .selected-highlight text {
        fill: var(--cad-sel-stroke) !important;
        transition: fill 0.2s ease;
      }
      .interactive-component:hover rect:not(.cad-hit-area):not([stroke="none"]),
      .interactive-component:hover circle:not(.cad-hit-area):not([stroke="none"]),
      .interactive-component:hover line:not(.cad-hit-area):not([stroke="none"]),
      .interactive-component:hover polyline:not(.cad-hit-area):not([stroke="none"]),
      .interactive-component:hover polygon:not(.cad-hit-area):not([stroke="none"]),
      .interactive-component:hover path:not(.cad-hit-area):not([stroke="none"]) {
        stroke: var(--cad-sel-hover) !important;
        color: var(--cad-sel-hover) !important;
        transition: stroke 0.15s ease;
      }
      
      .interactive-component:hover text {
        fill: var(--cad-sel-hover) !important;
        filter: url(#hover-text-bg);
        transition: fill 0.15s ease;
      }
    </style>
  `;
}

---
"@aeckit/dac-renderer-svg": minor
"@aeckit/dac-solid": patch
---

Add unified `renderDocument` entry point, auto-fit/grid/origin `CanvasRenderOptions`, and standalone SVG export helpers (`prepareStandaloneSvg`, `inlineSvgThemeVariables`, `parseSvgViewBox`, `resolveThemeInput`) in `@aeckit/dac-renderer-svg`, and refactor `DacCanvas` in `@aeckit/dac-solid` to delegate document rendering to `renderDocument`.

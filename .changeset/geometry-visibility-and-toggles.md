---
"@aeckit/dac-schema": minor
"@aeckit/dac-json-solver": minor
"@aeckit/dac-renderer-svg": minor
"@aeckit/dac-solid": minor
---

Standardize geometry `visible` support across schema, solver, SVG renderer, and SolidJS inspector:

- Tighten `BaseShapeSchema.visible` to `BoolOrExprSchema` (boolean, expression string, or number).
- Centralize visibility evaluation via `isShapeVisible` and preserve solved geometry for `visible: false` across standard shapes, `ConstructReference`, arrays, and `CAD::Plan` grids/walls/doors so hidden geometry behaves like visible geometry (including `{grids.<label>}` references and interactivity) while tagging groups and shapes with `visible: false`.
- Render `visible: false` geometries in interactive SVG views as light purple (`#a78bfa` in `PaperTheme`, `#c4b5fd` in `BlueprintTheme`) with scale-normalized dashed lines, and hide them via `@media print` and non-interactive/print/thumbnail renders (`showHidden: false` / `isInteractive: false`).
- Render `visible` and all boolean properties/parameters as accessible toggle switches (`ToggleSwitch`) in `DacInspector`, `PropertyField`, `DocumentField`, and `ParametersInspector`, and collapse the Geometries list by default with a `Geometries (N)` count header and subtle `hidden` badge on hidden items.

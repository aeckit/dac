# @aeckit/dac-solid

## 1.5.0

### Minor Changes

- 0c300aa: Add `Earth` and `Gravel` (crushed gravel) architectural hatch patterns and per-shape `hatchScale` support across schema, solver, SVG renderer, builder types, and Solid inspector. Updates default hatch rendering to monochrome hairline lineweight (`0.35pt`, matching theme stroke color), fixes `Concrete` sand dot stroke rendering, and fixes sheet viewport hatch pattern scaling.

### Patch Changes

- Updated dependencies [0c300aa]
  - @aeckit/dac-schema@0.9.0
  - @aeckit/dac-json-solver@0.8.0
  - @aeckit/dac-renderer-svg@0.9.0
  - @aeckit/dac-json-builder@0.6.0

## 1.4.0

### Minor Changes

- c9cb0f1: Add browser SVG, PNG, and JPEG export utilities (`exportDocumentToBlob`, `rasterizeSvgToBlob`, `downloadDocument`, `triggerBlobDownload`) and expose `exportImage` and `downloadExport` from `useDac()`. Exports default to clean, auto-fitted output without grid, origin axes, or hidden geometry.

### Patch Changes

- Updated dependencies [33b0044]
  - @aeckit/dac-renderer-svg@0.8.1

## 1.3.0

### Minor Changes

- 6b631e6: Standardize geometry `visible` support across schema, solver, SVG renderer, and SolidJS inspector:

  - Tighten `BaseShapeSchema.visible` to `BoolOrExprSchema` (boolean, expression string, or number).
  - Centralize visibility evaluation via `isShapeVisible` and preserve solved geometry for `visible: false` across standard shapes, `ConstructReference`, arrays, and `CAD::Plan` grids/walls/doors so hidden geometry behaves like visible geometry (including `{grids.<label>}` references and interactivity) while tagging groups and shapes with `visible: false`.
  - Render `visible: false` geometries in interactive SVG views as light purple (`#a78bfa` in `PaperTheme`, `#c4b5fd` in `BlueprintTheme`) with scale-normalized dashed lines, and hide them via `@media print` and non-interactive/print/thumbnail renders (`showHidden: false` / `isInteractive: false`).
  - Render `visible` and all boolean properties/parameters as accessible toggle switches (`ToggleSwitch`) in `DacInspector`, `PropertyField`, `DocumentField`, and `ParametersInspector`, and collapse the Geometries list by default with a `Geometries (N)` count header and subtle `hidden` badge on hidden items.

### Patch Changes

- Updated dependencies [6b631e6]
  - @aeckit/dac-schema@0.8.0
  - @aeckit/dac-json-solver@0.7.0
  - @aeckit/dac-renderer-svg@0.8.0
  - @aeckit/dac-json-builder@0.5.1

## 1.2.1

### Patch Changes

- 81e18f0: Add unified `renderDocument` entry point, auto-fit/grid/origin `CanvasRenderOptions`, and standalone SVG export helpers (`prepareStandaloneSvg`, `inlineSvgThemeVariables`, `parseSvgViewBox`, `resolveThemeInput`) in `@aeckit/dac-renderer-svg`, and refactor `DacCanvas` in `@aeckit/dac-solid` to delegate document rendering to `renderDocument`.
- Updated dependencies [81e18f0]
  - @aeckit/dac-renderer-svg@0.7.0

## 1.2.0

### Minor Changes

- cd80c0d: Add first-class `CAD::Shape::Arc` primitive and hosted architectural doors (`CAD::Plan::Door`) with reusable `doorTypes`, wall opening splitting across multi-layer joined walls, custom `constructId` door hosting, scale-aware door tags, `JsonBuilder` door operations, and interactive `DoorGrips` with snapping and swing/hinge flip controls.

### Patch Changes

- Updated dependencies [cd80c0d]
  - @aeckit/dac-schema@0.7.0
  - @aeckit/dac-json-solver@0.6.0
  - @aeckit/dac-json-builder@0.5.0
  - @aeckit/dac-renderer-svg@0.6.0

## 1.1.0

### Minor Changes

- 417d67b: Add support for architectural plan views (`CAD::Plan`), structural grids (`CAD::Plan::Grid`), and parametric walls (`CAD::Plan::Wall`) with configurable exterior-face grid justification, composite `wallTypes`, document-level L/T wall joins, architectural hatch patterns, scale-aware SVG rendering, and interactive `WallGrips` with grid/corner snapping.

### Patch Changes

- Updated dependencies [417d67b]
  - @aeckit/dac-schema@0.6.0
  - @aeckit/dac-json-solver@0.5.0
  - @aeckit/dac-json-builder@0.4.0
  - @aeckit/dac-renderer-svg@0.5.0

## 1.0.1

### Patch Changes

- 2e07a43: Add `CAD::Shape::Polygon`, `CAD::Array::Linear`, `CAD::Array::Polar`, and `CAD::Annotation::ArcText` primitives, extended `CAD::Annotation::Text` typography properties, string-safe template interpolation (`evaluateStringTemplate`), SVG drawer fixes (`strokeWidth: 0`, circle `strokeDasharray`, XML escaping), and live keystroke `onInput` updates in `ParametersInspector`.
- Updated dependencies [2e07a43]
  - @aeckit/dac-schema@0.5.0
  - @aeckit/dac-json-solver@0.4.0
  - @aeckit/dac-renderer-svg@0.4.0
  - @aeckit/dac-json-builder@0.3.1

## 1.0.0

### Major Changes

- 26c052e: Hard cutover to Solid 2.0:
  - Upgraded peerDependencies to `solid-js` ^2.0.0.
  - Migrated JSX runtime and imports to `@solidjs/web`.
  - Updated reactive primitives and context usage to Solid 2 standards (`createTrackedEffect`, `onSettled`, direct `<DacContext value={...}>` provider).
  - Replaced `lucide-solid` dependency with self-contained, lightweight Solid 2 SVG icons.
  - Updated build pipeline to use `@solidjs/compiler` for native DOM transform.

## 0.6.0

### Minor Changes

- 2fccf92: Add context-aware Notes & metadata summary section to `DacInspector` (document and selected-element views) and order `Geometries` last in the document inspector view.

## 0.5.0

### Minor Changes

- 6e49f8e: Add `showHandles` and `showBounds` props to `SelectionGizmo`, and `showGizmoHandles`, `showGizmoBounds`, and `showGizmo` props to `DacCanvas` so read-only viewers can hide interactive geometry grabbers while keeping element selection enabled.

### Patch Changes

- d8e4b01: Support parametric expressions on `ConstructReference` coordinates, disable invalid 8-way resize handles on `ConstructReference`, guard against zero-drag and NaN mutations, and add a dedicated `length` grabber handle for constructs defining a numeric `length` parameter.
- Updated dependencies [d8e4b01]
  - @aeckit/dac-schema@0.4.1
  - @aeckit/dac-json-solver@0.3.1

## 0.4.0

### Minor Changes

- d95f159: Add sequential geometry playback engine and collapsible `DacPlaybackControls` for `CAD::Detail` documents.

## 0.3.0

### Minor Changes

- 527e8bd: Add parametric `cornerRadius` (fillet) support for `Polyline` primitives across schema, json-solver, renderer-svg, json-builder, and dac-solid inspector, and remove legacy concrete hatch pattern in favor of clean material fills.

### Patch Changes

- Updated dependencies [527e8bd]
  - @aeckit/dac-schema@0.4.0
  - @aeckit/dac-json-solver@0.3.0
  - @aeckit/dac-renderer-svg@0.3.0
  - @aeckit/dac-json-builder@0.3.0

## 0.2.0

### Minor Changes

- 029deb7: Implement support for `Polyline` 2D geometry primitive across `@aeckit` monorepo packages:
  - `@aeckit/dac-schema`: Add `PolylineSchema` and `PolylinePrimitive` supporting open/closed polylines, numeric and expression-based coordinates, and standard shape styling properties.
  - `@aeckit/dac-json-solver`: Add `SolvedPolyline` and update `GeometryPrimitive` / `SolvedPrimitive` unions; support expression evaluation for `points` and coordinate translation/rotation in construct resolution.
  - `@aeckit/dac-renderer-svg`: Add `drawPolyline` drawer rendering `<polyline>` or `<polygon>` (for closed polylines) with interactive hit area and rotation support; update `computeBoundingBox` to calculate bounds across polyline points.
  - `@aeckit/dac-json-builder`: Add `addPolyline` helper method in `ShapeOperations` and `JsonBuilder` with `PolylineOptions`.
  - `@aeckit/dac-solid`: Add Polyline tool to `DacToolbar`, support `Polyline` in `useDac` `addShape`, add interactive vertex and midpoint grabbers (`PolylineGrips`) to `SelectionGizmo`, and provide structured coordinate table editing with vertex addition and removal in `PointsField` / `DacInspector`.
  - `@aeckit/solid-playground`: Add `polyline-demo.json` showcase demo detail with parametric open and closed polylines.
- f991f0e: Add showGizmoActions prop to DacCanvas and SelectionGizmo, fix DacProvider reactivity on document mutations, and support mutating CAD::Construct documents in getTargetDocument.
- aa4cc9c: Add DocumentMetadataSchema to dac-schema, computeBoundingBox and renderThumbnailSvg to renderer-svg, and autoFit prop to DacCanvas in dac-solid.

### Patch Changes

- Updated dependencies [029deb7]
- Updated dependencies [f991f0e]
- Updated dependencies [aa4cc9c]
  - @aeckit/dac-schema@0.3.0
  - @aeckit/dac-json-solver@0.2.0
  - @aeckit/dac-renderer-svg@0.2.0
  - @aeckit/dac-json-builder@0.2.0

## 0.1.1

### Patch Changes

- 68fc62b: Initial automated release and verification of npm trusted publishing.
- Updated dependencies [68fc62b]
  - @aeckit/dac-json-solver@0.1.1
  - @aeckit/dac-renderer-svg@0.1.1
  - @aeckit/dac-json-builder@0.1.1

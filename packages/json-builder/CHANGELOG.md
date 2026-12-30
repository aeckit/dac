# @aeckit/dac-json-builder

## 0.6.0

### Minor Changes

- 0c300aa: Add `Earth` and `Gravel` (crushed gravel) architectural hatch patterns and per-shape `hatchScale` support across schema, solver, SVG renderer, builder types, and Solid inspector. Updates default hatch rendering to monochrome hairline lineweight (`0.35pt`, matching theme stroke color), fixes `Concrete` sand dot stroke rendering, and fixes sheet viewport hatch pattern scaling.

### Patch Changes

- Updated dependencies [0c300aa]
  - @aeckit/dac-schema@0.9.0

## 0.5.1

### Patch Changes

- Updated dependencies [6b631e6]
  - @aeckit/dac-schema@0.8.0

## 0.5.0

### Minor Changes

- cd80c0d: Add first-class `CAD::Shape::Arc` primitive and hosted architectural doors (`CAD::Plan::Door`) with reusable `doorTypes`, wall opening splitting across multi-layer joined walls, custom `constructId` door hosting, scale-aware door tags, `JsonBuilder` door operations, and interactive `DoorGrips` with snapping and swing/hinge flip controls.

### Patch Changes

- Updated dependencies [cd80c0d]
  - @aeckit/dac-schema@0.7.0

## 0.4.0

### Minor Changes

- 417d67b: Add support for architectural plan views (`CAD::Plan`), structural grids (`CAD::Plan::Grid`), and parametric walls (`CAD::Plan::Wall`) with configurable exterior-face grid justification, composite `wallTypes`, document-level L/T wall joins, architectural hatch patterns, scale-aware SVG rendering, and interactive `WallGrips` with grid/corner snapping.

### Patch Changes

- Updated dependencies [417d67b]
  - @aeckit/dac-schema@0.6.0

## 0.3.1

### Patch Changes

- Updated dependencies [2e07a43]
  - @aeckit/dac-schema@0.5.0

## 0.3.0

### Minor Changes

- 527e8bd: Add parametric `cornerRadius` (fillet) support for `Polyline` primitives across schema, json-solver, renderer-svg, json-builder, and dac-solid inspector, and remove legacy concrete hatch pattern in favor of clean material fills.

### Patch Changes

- Updated dependencies [527e8bd]
  - @aeckit/dac-schema@0.4.0

## 0.2.0

### Minor Changes

- 029deb7: Implement support for `Polyline` 2D geometry primitive across `@aeckit` monorepo packages:
  - `@aeckit/dac-schema`: Add `PolylineSchema` and `PolylinePrimitive` supporting open/closed polylines, numeric and expression-based coordinates, and standard shape styling properties.
  - `@aeckit/dac-json-solver`: Add `SolvedPolyline` and update `GeometryPrimitive` / `SolvedPrimitive` unions; support expression evaluation for `points` and coordinate translation/rotation in construct resolution.
  - `@aeckit/dac-renderer-svg`: Add `drawPolyline` drawer rendering `<polyline>` or `<polygon>` (for closed polylines) with interactive hit area and rotation support; update `computeBoundingBox` to calculate bounds across polyline points.
  - `@aeckit/dac-json-builder`: Add `addPolyline` helper method in `ShapeOperations` and `JsonBuilder` with `PolylineOptions`.
  - `@aeckit/dac-solid`: Add Polyline tool to `DacToolbar`, support `Polyline` in `useDac` `addShape`, add interactive vertex and midpoint grabbers (`PolylineGrips`) to `SelectionGizmo`, and provide structured coordinate table editing with vertex addition and removal in `PointsField` / `DacInspector`.
  - `@aeckit/solid-playground`: Add `polyline-demo.json` showcase demo detail with parametric open and closed polylines.

### Patch Changes

- f991f0e: Add showGizmoActions prop to DacCanvas and SelectionGizmo, fix DacProvider reactivity on document mutations, and support mutating CAD::Construct documents in getTargetDocument.
- Updated dependencies [029deb7]
- Updated dependencies [aa4cc9c]
  - @aeckit/dac-schema@0.3.0

## 0.1.1

### Patch Changes

- 68fc62b: Initial automated release and verification of npm trusted publishing.

const BOX_RESIZE_TYPES = new Set([
  'Rectangle',
  'CAD::Shape::Rectangle',
  'Image',
  'CAD::Shape::Image',
  'CAD::Annotation::Image',
  'CAD::Viewport',
]);

const RADIUS_RESIZE_TYPES = new Set([
  'Circle',
  'CAD::Shape::Circle',
]);

const CENTER_COORD_TYPES = new Set([
  'Circle',
  'CAD::Shape::Circle',
  'Polygon',
  'CAD::Shape::Polygon',
  'ArcText',
  'CAD::Annotation::ArcText',
  'Polar',
  'PolarArray',
  'CAD::Array::Polar',
]);

const LINEAR_ARRAY_TYPES = new Set([
  'Linear',
  'LinearArray',
  'CAD::Array::Linear',
]);

/**
 * Only shapes that genuinely have `width`/`height` or Circle `r` should expose the 8-way resize handles.
 */
export function supportsEightWayResize(type?: string | null): boolean {
  if (!type) return false;
  return BOX_RESIZE_TYPES.has(type) || RADIUS_RESIZE_TYPES.has(type);
}

/**
 * Shapes whose position is defined by `(cx, cy)` rather than `(x, y)`.
 */
export function usesCenterCoordinates(type?: string | null): boolean {
  if (!type) return false;
  return CENTER_COORD_TYPES.has(type);
}

/**
 * Shapes without a top-level `(x, y)` or `(cx, cy)` origin (e.g. `LinearArray`).
 */
export function isLinearArrayGizmoType(type?: string | null): boolean {
  if (!type) return false;
  return LINEAR_ARRAY_TYPES.has(type);
}

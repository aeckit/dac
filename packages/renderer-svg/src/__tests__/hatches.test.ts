import { describe, it, expect } from 'vitest';
import { drawPolyline, drawRectangle, getDefs, getStyles, resolveHitAreaStrokeWidth } from '../index';

describe('architectural hatches & plan-scale rendering', () => {
  it('defines WallCut, Concrete, Masonry, and BattInsulation patterns in getDefs', () => {
    const defs = getDefs(1 / 48);
    expect(defs).toContain('id="hatch-wall-cut"');
    expect(defs).toContain('id="hatch-concrete"');
    expect(defs).toContain('id="hatch-masonry"');
    expect(defs).toContain('id="hatch-batt-insulation"');
  });

  it('applies WallCut hatch pattern to closed polylines with or without base fill', () => {
    const hatchOnly = drawPolyline(
      {
        type: 'CAD::Shape::Polyline',
        points: [[0, 0], [10, 0], [10, 5.5], [0, 5.5]],
        closed: true,
        hatch: 'WallCut',
      },
      1 / 48,
      18
    );
    expect(hatchOnly).toContain('fill="url(#hatch-wall-cut)"');

    const fillAndHatch = drawPolyline(
      {
        type: 'CAD::Shape::Polyline',
        points: [[0, 0], [10, 0], [10, 5.5], [0, 5.5]],
        closed: true,
        fill: 'rgba(148, 163, 184, 0.2)',
        hatch: 'WallCut',
      },
      1 / 48,
      18
    );
    expect(fillAndHatch).toContain('fill="rgba(148, 163, 184, 0.2)"');
    expect(fillAndHatch).toContain('fill="url(#hatch-wall-cut)"');
  });

  it('applies architectural pattern hatches to rectangles while keeping TimberCross intact', () => {
    const concreteRect = drawRectangle(
      { type: 'CAD::Shape::Rectangle', x: 0, y: 0, width: 12, height: 12, hatch: 'Concrete' },
      1,
      18
    );
    expect(concreteRect).toContain('fill="url(#hatch-concrete)"');

    const timberRect = drawRectangle(
      { type: 'CAD::Shape::Rectangle', x: 0, y: 0, width: 5.5, height: 1.5, hatch: 'TimberCross' },
      1,
      18
    );
    expect(timberRect).toContain('class="cad-hatch"');
  });

  it('scales hit-area stroke width for plan scales while preserving 0.5 at 1:1', () => {
    expect(resolveHitAreaStrokeWidth(1)).toBe(0.5);
    expect(resolveHitAreaStrokeWidth(1 / 48)).toBeCloseTo(9.6);
    expect(resolveHitAreaStrokeWidth(1 / 96)).toBeCloseTo(19.2);
  });

  it('includes polygon and polyline in selection and hover CSS without overriding stroke-width', () => {
    const styles = getStyles();
    expect(styles).toContain('.selected-highlight polyline:not(.cad-hit-area):not([stroke="none"])');
    expect(styles).toContain('.selected-highlight polygon:not(.cad-hit-area):not([stroke="none"])');
    expect(styles).toContain('.interactive-component:hover polyline:not(.cad-hit-area):not([stroke="none"])');
    expect(styles).toContain('.interactive-component:hover polygon:not(.cad-hit-area):not([stroke="none"])');
    expect(styles).not.toContain('vector-effect: non-scaling-stroke');
  });
});

import { describe, it, expect } from 'vitest';
import type { DetailDocument, PlanDocument, SheetConfiguration } from '@aeckit/dac-schema';
import {
  drawPolyline,
  drawRectangle,
  getDefs,
  getStyles,
  normalizeHatchScale,
  PaperTheme,
  BlueprintTheme,
  renderDetail,
  renderPlan,
  renderSheet,
  renderThumbnailSvg,
  resolveHatchPatternId,
  resolveHitAreaStrokeWidth,
} from '../index';

describe('architectural hatches & plan-scale rendering', () => {
  it('defines WallCut, Concrete, Masonry, BattInsulation, Earth, and Gravel patterns in getDefs', () => {
    const defs = getDefs(1 / 48);
    expect(defs).toContain('id="hatch-wall-cut"');
    expect(defs).toContain('id="hatch-concrete"');
    expect(defs).toContain('id="hatch-masonry"');
    expect(defs).toContain('id="hatch-batt-insulation"');
    expect(defs).toContain('id="hatch-earth"');
    expect(defs).toContain('id="hatch-gravel"');
    // Concrete sand dots must not inherit a default 1-unit stroke
    expect(defs).toMatch(/<circle[^>]*fill="var\(--cad-hatch\)"[^>]*stroke="none"/);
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

  it('normalizes hatchScale and formats scoped/scaled pattern IDs safely', () => {
    expect(normalizeHatchScale(undefined)).toBe(1);
    expect(normalizeHatchScale('')).toBe(1);
    expect(normalizeHatchScale(0)).toBe(1);
    expect(normalizeHatchScale(-2)).toBe(1);
    expect(normalizeHatchScale('invalid')).toBe(1);
    expect(normalizeHatchScale(2)).toBe(2);
    expect(normalizeHatchScale('0.5')).toBe(0.5);

    expect(resolveHatchPatternId('Earth')).toBe('hatch-earth');
    expect(resolveHatchPatternId('Earth', 1)).toBe('hatch-earth');
    expect(resolveHatchPatternId('Earth', 2)).toBe('hatch-earth-s2');
    expect(resolveHatchPatternId('Earth', 0.5)).toBe('hatch-earth-s0_5');
    expect(resolveHatchPatternId('Earth', 1.5, 'vp0')).toBe('hatch-earth-s1_5-vp0');
    expect(resolveHatchPatternId('Earth', 1, 'vp0')).toBe('hatch-earth-vp0');
    expect(resolveHatchPatternId('Gravel')).toBe('hatch-gravel');
    expect(resolveHatchPatternId('Gravel', 2)).toBe('hatch-gravel-s2');
    expect(resolveHatchPatternId('UnknownHatch', 2)).toBeNull();
  });

  it('renders Earth hatch and custom hatchScale on rectangles and closed polylines', () => {
    const earthRect = drawRectangle(
      { type: 'CAD::Shape::Rectangle', x: 0, y: 0, width: 12, height: 6, hatch: 'Earth' },
      1,
      18
    );
    expect(earthRect).toContain('fill="url(#hatch-earth)"');

    const scaledRect = drawRectangle(
      {
        type: 'CAD::Shape::Rectangle',
        x: 0,
        y: 0,
        width: 12,
        height: 6,
        fill: 'rgba(120, 90, 60, 0.15)',
        hatch: 'Earth',
        hatchScale: 2,
      },
      1,
      18
    );
    expect(scaledRect).toContain('fill="rgba(120, 90, 60, 0.15)"');
    expect(scaledRect).toContain('fill="url(#hatch-earth-s2)"');

    const scaledPoly = drawPolyline(
      {
        type: 'CAD::Shape::Polyline',
        points: [[0, 0], [10, 0], [10, 8], [0, 8]],
        closed: true,
        hatch: 'Earth',
        hatchScale: 0.5,
      },
      1,
      18
    );
    expect(scaledPoly).toContain('fill="url(#hatch-earth-s0_5)"');

    const gravelPoly = drawPolyline(
      {
        type: 'CAD::Shape::Polyline',
        points: [[12, 0], [24, 0], [24, -4], [18, -4], [12, -12]],
        closed: true,
        hatch: 'Gravel',
        hatchScale: 2,
      },
      1,
      18
    );
    expect(gravelPoly).toContain('fill="url(#hatch-gravel-s2)"');

    // Verify Earth lines span full half-tile quadrants and Gravel wraps across tile seams
    const defsAt1 = getDefs(1);
    const earthDef = defsAt1.match(/<pattern id="hatch-earth"[\s\S]*?<\/pattern>/)?.[0] || '';
    expect(earthDef).toContain('M 0 ');
    expect(earthDef).toContain('H 0.3');

    const gravelDef = defsAt1.match(/<pattern id="hatch-gravel"[\s\S]*?<\/pattern>/)?.[0] || '';
    expect(gravelDef).toContain('width="1.6" height="1.6"');
    // Toroidally wrapped stones emit coordinates slightly outside [0, tileSize] so no grid alley appears
    expect(gravelDef).toMatch(/-[0-9]+\.[0-9]+/);
  });

  it('emits scaled <pattern> definitions in renderDetail, renderPlan, and renderThumbnailSvg with constant paper stroke', () => {
    const detailDoc: DetailDocument = {
      type: 'CAD::Detail',
      version: '1.0',
      scale: '1:1',
      geometry: [
        {
          type: 'CAD::Shape::Rectangle',
          componentId: 'soil_base',
          x: 0,
          y: 0,
          width: 12,
          height: 6,
          hatch: 'Earth',
          hatchScale: 2,
        },
        {
          type: 'CAD::Shape::Rectangle',
          componentId: 'soil_dense',
          x: 14,
          y: 0,
          width: 12,
          height: 6,
          hatch: 'Earth',
          hatchScale: 0.5,
        },
      ],
    };

    const { svg } = renderDetail(detailDoc);
    expect(svg).toContain('id="hatch-earth" width="0.6" height="0.6"');
    expect(svg).toContain('id="hatch-earth-s2" width="1.2" height="1.2"');
    expect(svg).toContain('id="hatch-earth-s0_5" width="0.3" height="0.3"');
    expect(svg).toContain('fill="url(#hatch-earth-s2)"');
    expect(svg).toContain('fill="url(#hatch-earth-s0_5)"');

    // Verify stroke width remains paper-normalized hairline (0.35/72) across scales
    const strokeMatch = svg.match(/id="hatch-earth-s2"[\s\S]*?stroke-width="([^"]+)"/);
    expect(strokeMatch).not.toBeNull();
    expect(Number(strokeMatch![1])).toBeCloseTo(0.35 / 72, 6);
    expect(PaperTheme.hatch).toBe('#000000');
    expect(BlueprintTheme.hatch).toBe('#f8fafc');

    // Thumbnail render also emits scaled pattern defs
    const thumbSvg = renderThumbnailSvg(detailDoc);
    expect(thumbSvg).toContain('id="hatch-earth-s2"');
    expect(thumbSvg).toContain('fill="url(#hatch-earth-s2)"');

    // Plan render emits scaled pattern defs for walls
    const planDoc: PlanDocument = {
      type: 'CAD::Plan',
      version: '1.0',
      scale: '1/4"=1\'-0"',
      geometry: [
        {
          type: 'CAD::Plan::Wall',
          componentId: 'w_earth',
          thickness: 12,
          x1: 0,
          y1: 0,
          x2: 120,
          y2: 0,
          hatch: 'Earth',
          hatchScale: 1.5,
        },
      ],
    };
    const { svg: planSvg } = renderPlan(planDoc);
    expect(planSvg).toContain('id="hatch-earth-s1_5"');
    expect(planSvg).toContain('fill="url(#hatch-earth-s1_5)"');
  });

  it('emits viewport-scoped hatch definitions at viewport scale in renderSheet', () => {
    const planDoc: PlanDocument = {
      type: 'CAD::Plan',
      version: '1.0',
      scale: '1/4"=1\'-0"',
      geometry: [
        {
          type: 'CAD::Plan::Wall',
          componentId: 'w_plan',
          thickness: 8,
          x1: 0,
          y1: 0,
          x2: 120,
          y2: 0,
          hatch: 'Earth',
          hatchScale: 2,
        },
      ],
    };

    const sheet: SheetConfiguration = {
      type: 'CAD::SheetConfiguration',
      sheetNumber: 'A101',
      sheetName: 'Site Plan',
      viewports: [
        {
          detail: 'plan.json',
          x: 2,
          y: 2,
          width: 12,
          height: 8,
          scale: '1/4"=1\'-0"',
          componentId: 'vp_site',
        },
      ],
    };

    const { svg } = renderSheet(sheet, {}, new Map([['plan.json', planDoc]]));
    expect(svg).toContain('id="hatch-earth-s2-vp0"');
    expect(svg).toContain('fill="url(#hatch-earth-s2-vp0)"');
    // At 1/4"=1'-0" (scale = 1/48) and hatchScale = 2, Earth tile width = 0.6 * 2 / (1/48) = 57.6
    const vpPattern = svg.match(/id="hatch-earth-s2-vp0" width="([^"]+)"/);
    expect(vpPattern).not.toBeNull();
    expect(Number(vpPattern![1])).toBeCloseTo(57.6, 4);
  });
});

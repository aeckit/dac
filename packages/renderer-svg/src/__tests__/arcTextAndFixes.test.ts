import { describe, it, expect } from 'vitest';
import {
  drawCircle,
  drawPolyline,
  drawText,
  drawArcText,
  buildArcTextPathData,
  computeBoundingBox,
  renderThumbnailSvg,
} from '../index';

describe('@aeckit/dac-renderer-svg drawer fixes and ArcText', () => {
  it('respects strokeWidth: 0 on circles and polylines and emits stroke-dasharray on circles', () => {
    const circleSvg = drawCircle(
      {
        type: 'CAD::Shape::Circle',
        cx: 0,
        cy: 0,
        r: 1,
        strokeWidth: 0,
        strokeDasharray: '0.05, 0.05',
        fill: 'var(--cad-stroke)',
      } as any,
      1
    );
    expect(circleSvg).toContain('stroke-width="0"');
    expect(circleSvg).toContain('stroke-dasharray="0.05, 0.05"');

    const polySvg = drawPolyline(
      {
        type: 'CAD::Shape::Polyline',
        points: [
          [0, 1],
          [1, 0],
          [-1, 0],
        ],
        closed: true,
        fill: 'var(--cad-stroke)',
        strokeWidth: 0,
      } as any,
      1
    );
    expect(polySvg).toContain('<polygon');
    expect(polySvg).toContain('stroke-width="0"');
  });

  it('escapes XML entities and applies extended typography attributes in drawText', () => {
    const svg = drawText(
      {
        type: 'CAD::Annotation::Text',
        x: 0,
        y: 0,
        text: 'P.E. & S.E. <DC>',
        fontSize: 12,
        textAnchor: 'middle',
        dominantBaseline: 'central',
        fontFamily: 'Arial Narrow, sans-serif',
        fontWeight: 700,
        letterSpacing: '0.05em',
      } as any,
      1
    );

    expect(svg).toContain('P.E. &amp; S.E. &lt;DC&gt;');
    expect(svg).toContain('text-anchor="middle"');
    expect(svg).toContain('dominant-baseline="central"');
    expect(svg).toContain('font-family: Arial Narrow, sans-serif');
    expect(svg).toContain('font-weight: 700');
    expect(svg).toContain('letter-spacing: 0.05em');
  });

  it('builds cw (top) and ccw (bottom) arc paths with correct SVG sweep flags', () => {
    const topD = buildArcTextPathData(0, 0, 1, 90, 160, 'cw', 18);
    expect(topD).toMatch(/^M .+ A 1 1 0 0 1 /);

    const bottomD = buildArcTextPathData(0, 0, 1, 270, 160, 'ccw', 18);
    expect(bottomD).toMatch(/^M .+ A 1 1 0 0 0 /);

    const largeD = buildArcTextPathData(0, 0, 1, 90, 220, 'cw', 18);
    expect(largeD).toMatch(/^M .+ A 1 1 0 1 1 /);
  });

  it('renders deterministic ArcText with <defs><path> and <textPath> and computes bounds', () => {
    const shape = {
      type: 'CAD::Annotation::ArcText',
      componentId: 'outer_top',
      cx: 0,
      cy: 0,
      r: 0.75,
      text: 'DISTRICT OF COLUMBIA',
      centerAngle: 90,
      spanAngle: 160,
      direction: 'cw',
      fontSize: 11,
      letterSpacing: '0.06em',
    } as any;

    const svg1 = drawArcText(shape, 1, 18);
    const svg2 = drawArcText(shape, 1, 18);
    expect(svg1).toBe(svg2);

    // Distinct canvasHeight (e.g. thumbnail=0 vs detail canvas=18) must produce distinct path IDs
    // so multiple SVGs mounted in the same DOM document never collide on <textPath href="#...">
    const thumbSvg = drawArcText(shape, 1, 0);
    const detailId = svg1.match(/id="([^"]+)"/)?.[1];
    const thumbId = thumbSvg.match(/id="([^"]+)"/)?.[1];
    expect(detailId).toBeDefined();
    expect(thumbId).toBeDefined();
    expect(detailId).not.toBe(thumbId);
    expect(svg1).toContain('<defs><path id="arc-text-outer_top-');
    expect(svg1).toContain('<textPath href="#arc-text-outer_top-');
    expect(svg1).toContain('startOffset="50%"');
    expect(svg1).toContain('DISTRICT OF COLUMBIA');
    expect(svg1).toContain('letter-spacing: 0.06em');
    // Geometric baseline centering: cw shifts pathR inward (< 0.75), ccw shifts outward (> 0.75)
    const cwMatch = svg1.match(/A ([0-9.]+) /);
    expect(Number(cwMatch?.[1])).toBeLessThan(0.75);

    const bottomSvg = drawArcText({ ...shape, componentId: 'outer_bottom', centerAngle: 270, direction: 'ccw' }, 1, 18);
    const ccwMatch = bottomSvg.match(/A ([0-9.]+) /);
    expect(Number(ccwMatch?.[1])).toBeGreaterThan(0.75);

    const bbox = computeBoundingBox([
      { componentId: 'outer_top', componentType: 'ArcText', shapes: [shape], warnings: [] },
    ]);
    expect(bbox.hasGeometry).toBe(true);
    expect(bbox.minX).toBeLessThan(-0.75);
    expect(bbox.maxX).toBeGreaterThan(0.75);
    expect(bbox.minY).toBeLessThan(-0.75);
    expect(bbox.maxY).toBeGreaterThan(0.75);
  });

  it('renders a full Washington D.C. style stamp construct via renderThumbnailSvg', () => {
    const dcStamp = {
      type: 'CAD::Construct',
      version: '1.0',
      scale: '1:1',
      parameters: {
        diameter: { type: 'number', default: 1.75 },
        name: { type: 'string', default: 'JOHN M. DOE' },
        licenseNumber: { type: 'string', default: 'PE000000' },
      },
      geometry: [
        { type: 'CAD::Shape::Circle', componentId: 'outer', cx: 0, cy: 0, r: '{parameters.diameter} / 2', strokeWidth: 2.5 },
        { type: 'CAD::Shape::Circle', componentId: 'inner', cx: 0, cy: 0, r: '{parameters.diameter} * 0.355', strokeWidth: 1.75 },
        {
          type: 'CAD::Annotation::ArcText',
          componentId: 'outer_top',
          cx: 0,
          cy: 0,
          r: '{parameters.diameter} * 0.425',
          text: 'DISTRICT OF COLUMBIA',
          centerAngle: 90,
          spanAngle: 160,
          direction: 'cw',
        },
        {
          type: 'CAD::Array::Polar',
          componentId: 'stars',
          cx: 0,
          cy: 0,
          count: 2,
          rotateItems: false,
          items: [
            {
              type: 'CAD::Shape::Polygon',
              cx: '{parameters.diameter} * 0.425',
              cy: 0,
              r: '{parameters.diameter} * 0.04',
              innerRadius: '{parameters.diameter} * 0.0153',
              sides: 5,
              rotation: 90,
              fill: 'var(--cad-stroke)',
              strokeWidth: 0,
            },
          ],
        },
        {
          type: 'CAD::Annotation::Text',
          componentId: 'license',
          x: 0,
          y: 0,
          text: 'No. {parameters.licenseNumber}',
          textAnchor: 'middle',
          dominantBaseline: 'central',
        },
      ],
    };

    const svg = renderThumbnailSvg(dcStamp as any);
    expect(svg).toContain('DISTRICT OF COLUMBIA');
    expect(svg).toContain('No. PE000000');
    expect(svg).toContain('<polygon');
    expect(svg).toContain('<textPath');
  });
});

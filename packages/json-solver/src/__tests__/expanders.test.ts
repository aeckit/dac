import { describe, it, expect } from 'vitest';
import { solveDocumentGeometry, MAX_ARRAY_ITEMS } from '../index';
import type { DetailDocument, ConstructDocument } from '../types';

describe('@aeckit/dac-json-solver Polygon, LinearArray, and PolarArray', () => {
  it('expands a regular Polygon (hexagon) and a 5-point star Polygon into closed Polylines', () => {
    const doc: DetailDocument = {
      type: 'CAD::Detail',
      version: '1.0',
      scale: '1:1',
      geometry: [
        {
          type: 'CAD::Shape::Polygon',
          componentId: 'hex',
          cx: 2,
          cy: 3,
          r: 1,
          sides: 6,
          rotation: 0,
        },
        {
          type: 'CAD::Shape::Polygon',
          componentId: 'star',
          cx: 0,
          cy: 0,
          r: 1,
          innerRadius: 0.382,
          sides: 5,
          rotation: 90,
          fill: 'var(--cad-stroke)',
          strokeWidth: 0,
        },
      ],
    };

    const groups = solveDocumentGeometry(doc, 1.0);
    const hex = groups.find(g => g.componentId === 'hex')!.shapes[0] as any;
    expect(hex.type).toBe('CAD::Shape::Polyline');
    expect(hex.closed).toBe(true);
    expect(hex.points).toHaveLength(6);
    expect(hex.points[0][0]).toBeCloseTo(3);
    expect(hex.points[0][1]).toBeCloseTo(3);

    const star = groups.find(g => g.componentId === 'star')!.shapes[0] as any;
    expect(star.type).toBe('CAD::Shape::Polyline');
    expect(star.closed).toBe(true);
    expect(star.points).toHaveLength(10);
    // Vertex 0 at 90 deg -> top point (0, 1)
    expect(star.points[0][0]).toBeCloseTo(0);
    expect(star.points[0][1]).toBeCloseTo(1);
    expect(star.strokeWidth).toBe(0);
  });

  it('expands 1D and nested 2D LinearArray with {index} support', () => {
    const doc: DetailDocument = {
      type: 'CAD::Detail',
      version: '1.0',
      scale: '1:1',
      parameters: {
        cols: { type: 'number', default: 3 },
        rows: { type: 'number', default: 2 },
        sx: { type: 'number', default: 6 },
        sy: { type: 'number', default: 4 },
      },
      geometry: [
        {
          type: 'CAD::Array::Linear',
          componentId: 'rebar_grid',
          count: '{parameters.rows}',
          dx: 0,
          dy: '{parameters.sy}',
          items: [
            {
              type: 'CAD::Array::Linear',
              count: '{parameters.cols}',
              dx: '{parameters.sx}',
              dy: 0,
              items: [
                {
                  type: 'CAD::Shape::Circle',
                  cx: 0,
                  cy: 0,
                  r: 0.25,
                },
              ],
            },
          ],
        },
        {
          type: 'LinearArray',
          componentId: 'labels',
          count: 3,
          dx: 2,
          dy: 0,
          items: [
            {
              type: 'CAD::Annotation::Text',
              x: 0,
              y: 0,
              text: 'B{index}',
            },
          ],
        },
      ],
    };

    const groups = solveDocumentGeometry(doc, 1.0);
    const gridShapes = groups.find(g => g.componentId === 'rebar_grid')!.shapes as any[];
    expect(gridShapes).toHaveLength(6);
    expect(gridShapes.map(s => [s.cx, s.cy])).toEqual([
      [0, 0],
      [6, 0],
      [12, 0],
      [0, 4],
      [6, 4],
      [12, 4],
    ]);

    const labelShapes = groups.find(g => g.componentId === 'labels')!.shapes as any[];
    expect(labelShapes.map(s => s.text)).toEqual(['B0', 'B1', 'B2']);
  });

  it('expands PolarArray with rotateItems: true (radial ticks) and rotateItems: false (upright stars)', () => {
    const doc: DetailDocument = {
      type: 'CAD::Detail',
      version: '1.0',
      scale: '1:1',
      geometry: [
        {
          type: 'CAD::Array::Polar',
          componentId: 'ticks',
          cx: 0,
          cy: 0,
          count: 4,
          startAngle: 0,
          sweepAngle: 360,
          rotateItems: true,
          items: [{ type: 'CAD::Shape::Line', x1: 1, y1: 0, x2: 2, y2: 0 }],
        },
        {
          type: 'CAD::Array::Polar',
          componentId: 'side_stars',
          cx: 0,
          cy: 0,
          count: 2,
          startAngle: 0,
          sweepAngle: 360,
          rotateItems: false,
          items: [
            {
              type: 'CAD::Shape::Polygon',
              cx: 0.75,
              cy: 0,
              r: 0.1,
              innerRadius: 0.0382,
              sides: 5,
              rotation: 90,
            },
          ],
        },
        {
          type: 'PolarArray',
          componentId: 'half_arc',
          cx: 0,
          cy: 0,
          count: 3,
          startAngle: 0,
          sweepAngle: 180,
          includeEnd: true,
          rotateItems: false,
          items: [{ type: 'CAD::Shape::Circle', cx: 1, cy: 0, r: 0.05 }],
        },
      ],
    };

    const groups = solveDocumentGeometry(doc, 1.0);
    const ticks = groups.find(g => g.componentId === 'ticks')!.shapes as any[];
    expect(ticks).toHaveLength(4);
    // 90 deg tick points vertically from (0,1) to (0,2)
    expect(ticks[1].x1).toBeCloseTo(0);
    expect(ticks[1].y1).toBeCloseTo(1);
    expect(ticks[1].x2).toBeCloseTo(0);
    expect(ticks[1].y2).toBeCloseTo(2);

    const stars = groups.find(g => g.componentId === 'side_stars')!.shapes as any[];
    expect(stars).toHaveLength(2);
    // Right star centered at (+0.75, 0) with top vertex at (+0.75, +0.1)
    expect(stars[0].points[0][0]).toBeCloseTo(0.75);
    expect(stars[0].points[0][1]).toBeCloseTo(0.1);
    // Left star orbited to (-0.75, 0) STILL upright with top vertex at (-0.75, +0.1)
    expect(stars[1].points[0][0]).toBeCloseTo(-0.75);
    expect(stars[1].points[0][1]).toBeCloseTo(0.1);

    const halfArc = groups.find(g => g.componentId === 'half_arc')!.shapes as any[];
    expect(halfArc).toHaveLength(3);
    expect(halfArc[0].cx).toBeCloseTo(1);
    expect(halfArc[1].cy).toBeCloseTo(1);
    expect(halfArc[2].cx).toBeCloseTo(-1);
  });

  it('enforces MAX_ARRAY_ITEMS and MAX_ARRAY_DEPTH safety caps with warnings', () => {
    const doc: DetailDocument = {
      type: 'CAD::Detail',
      version: '1.0',
      scale: '1:1',
      geometry: [
        {
          type: 'CAD::Array::Linear',
          componentId: 'huge',
          count: 5000,
          dx: 1,
          dy: 0,
          items: [{ type: 'CAD::Shape::Circle', cx: 0, cy: 0, r: 0.1 }],
        },
      ],
    };

    const groups = solveDocumentGeometry(doc, 1.0);
    const huge = groups.find(g => g.componentId === 'huge')!;
    expect(huge.shapes).toHaveLength(MAX_ARRAY_ITEMS);
    expect(huge.warnings?.some(w => w.message.includes('safety limit'))).toBe(true);
  });

  it('expands PolarArray, Polygon, and ArcText inside a rotated ConstructReference', () => {
    const stampConstruct: ConstructDocument = {
      type: 'CAD::Construct',
      version: '1.0',
      parameters: {
        licenseNumber: { type: 'string', default: '000000' },
      },
      geometry: [
        {
          type: 'CAD::Annotation::ArcText',
          componentId: 'top_arc',
          cx: 0,
          cy: 0,
          r: 0.75,
          text: 'DISTRICT OF COLUMBIA',
          centerAngle: 90,
          spanAngle: 160,
          direction: 'cw',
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
              cx: 0.75,
              cy: 0,
              r: 0.07,
              innerRadius: 0.027,
              sides: 5,
              rotation: 90,
            },
          ],
        },
      ],
    };

    const sheetDetail: DetailDocument = {
      type: 'CAD::Detail',
      version: '1.0',
      scale: '1:1',
      geometry: [
        {
          type: 'ConstructReference',
          componentId: 'dc_stamp_ref',
          constructId: 'us-pe-stamp-dc',
          x: 10,
          y: 5,
          rotation: 90,
          parameterOverrides: {
            licenseNumber: '001234',
          },
        },
      ],
    };

    const groups = solveDocumentGeometry(sheetDetail, 1.0, {}, 18, id =>
      id === 'us-pe-stamp-dc' ? stampConstruct : undefined
    );
    const refGroup = groups.find(g => g.componentId === 'dc_stamp_ref')!;
    expect(refGroup.shapes).toHaveLength(4); // 1 ArcText + 1 Text + 2 star Polylines

    const arcText = refGroup.shapes.find(s => s.type === 'CAD::Annotation::ArcText') as any;
    expect(arcText.cx).toBeCloseTo(10);
    expect(arcText.cy).toBeCloseTo(5);
    expect(arcText.centerAngle).toBeCloseTo(180); // 90 + refRot(90)

    const licenseText = refGroup.shapes.find(s => s.type === 'CAD::Annotation::Text') as any;
    expect(licenseText.text).toBe('No. 001234');
    expect(licenseText.x).toBeCloseTo(10);
    expect(licenseText.y).toBeCloseTo(5);
    expect(licenseText.rotation).toBeCloseTo(90);
  });
});

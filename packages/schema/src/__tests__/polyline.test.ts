import { describe, it, expect } from 'vitest';
import { PolylineSchema, RectangleSchema, PolygonSchema, GeometryPrimitiveSchema, validateDetailDocument } from '../index';

describe('PolylineSchema validation', () => {
  it('validates a valid open polyline with numeric coordinates', () => {
    const raw = {
      type: 'CAD::Shape::Polyline',
      componentId: 'poly-1',
      points: [
        [0, 0],
        [10, 5],
        [20, 0]
      ],
      color: '#ff0000',
      strokeWidth: 2,
      strokeDasharray: '4 2',
      rotation: 45
    };

    const parsed = PolylineSchema.parse(raw);
    expect(parsed.type).toBe('CAD::Shape::Polyline');
    expect(parsed.points).toHaveLength(3);
    expect(Boolean(parsed.closed)).toBe(false);
    expect(parsed.color).toBe('#ff0000');
    expect(parsed.rotation).toBe(45);
  });

  it('validates a valid closed polyline with fill and short type alias', () => {
    const raw = {
      type: 'Polyline',
      componentId: 'poly-closed',
      points: [
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 10]
      ],
      closed: true,
      fill: '#00ff00'
    };

    const parsed = PolylineSchema.parse(raw);
    expect(parsed.type).toBe('Polyline');
    expect(parsed.closed).toBe(true);
    expect(parsed.fill).toBe('#00ff00');
  });

  it('validates expression-based coordinates in points', () => {
    const raw = {
      type: 'CAD::Shape::Polyline',
      points: [
        [0, '{parameters.baseY}'],
        ['{parameters.width}', 10],
        ['{parameters.width} * 2', '{parameters.height}']
      ]
    };

    const parsed = PolylineSchema.parse(raw);
    expect(parsed.points[0]).toEqual([0, '{parameters.baseY}']);
    expect(parsed.points[1]).toEqual(['{parameters.width}', 10]);
    expect(parsed.points[2]).toEqual(['{parameters.width} * 2', '{parameters.height}']);
  });

  it('rejects point lists with fewer than 2 points', () => {
    const emptyPoints = {
      type: 'CAD::Shape::Polyline',
      points: []
    };
    expect(() => PolylineSchema.parse(emptyPoints)).toThrow();

    const singlePoint = {
      type: 'CAD::Shape::Polyline',
      points: [[0, 0]]
    };
    expect(() => PolylineSchema.parse(singlePoint)).toThrow();
  });

  it('rejects invalid point coordinate tuples', () => {
    const invalidTuple = {
      type: 'CAD::Shape::Polyline',
      points: [
        [0, 0],
        [10] // missing Y
      ]
    };
    expect(() => PolylineSchema.parse(invalidTuple)).toThrow();

    const nonNumericOrString = {
      type: 'CAD::Shape::Polyline',
      points: [
        [0, 0],
        [10, true as any]
      ]
    };
    expect(() => PolylineSchema.parse(nonNumericOrString)).toThrow();
  });

  it('validates a polyline with hatch property', () => {
    const raw = {
      type: 'CAD::Shape::Polyline',
      componentId: 'poly-hatch',
      points: [
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 10]
      ],
      closed: true,
      hatch: 'Concrete'
    };

    const parsed = PolylineSchema.parse(raw);
    expect(parsed.hatch).toBe('Concrete');
    expect(parsed.closed).toBe(true);
  });

  it('validates polyline inside DetailDocument through validateDetailDocument', () => {
    const doc = {
      type: 'CAD::Detail',
      version: '1.0',
      scale: '1:1',
      geometry: [
        {
          type: 'CAD::Shape::Polyline',
          componentId: 'poly-doc',
          points: [
            [0, 0],
            [5, 5]
          ]
        }
      ]
    };

    const validated = validateDetailDocument(doc);
    expect(validated.geometry).toHaveLength(1);
    expect(validated.geometry[0].type).toBe('CAD::Shape::Polyline');
  });

  it('validates numeric and expression cornerRadius', () => {
    const numericCorner = {
      type: 'CAD::Shape::Polyline',
      points: [
        [0, 0],
        [10, 0],
        [10, 10]
      ],
      cornerRadius: 1.5
    };
    const parsed1 = PolylineSchema.parse(numericCorner);
    expect(parsed1.cornerRadius).toBe(1.5);

    const exprCorner = {
      type: 'Polyline',
      points: [
        [0, 0],
        [10, 0],
        [10, 10]
      ],
      cornerRadius: '{parameters.rebarSize.bendRadius}'
    };
    const parsed2 = PolylineSchema.parse(exprCorner);
    expect(parsed2.cornerRadius).toBe('{parameters.rebarSize.bendRadius}');
  });

  it('validates numeric and expression hatchScale on Polyline, Rectangle, and Polygon', () => {
    const poly = PolylineSchema.parse({
      type: 'CAD::Shape::Polyline',
      points: [[0, 0], [10, 0], [10, 10]],
      closed: true,
      hatch: 'Earth',
      hatchScale: 2,
    });
    expect(poly.hatch).toBe('Earth');
    expect(poly.hatchScale).toBe(2);

    const rect = RectangleSchema.parse({
      type: 'CAD::Shape::Rectangle',
      x: 0,
      y: 0,
      width: 12,
      height: 6,
      hatch: 'Earth',
      hatchScale: '{parameters.earthScale}',
    });
    expect(rect.hatchScale).toBe('{parameters.earthScale}');

    const polygon = PolygonSchema.parse({
      type: 'CAD::Shape::Polygon',
      r: 5,
      sides: 6,
      hatch: 'Earth',
      hatchScale: 0.5,
    });
    expect(polygon.hatchScale).toBe(0.5);

    expect(() =>
      RectangleSchema.parse({
        type: 'CAD::Shape::Rectangle',
        hatch: 'Earth',
        hatchScale: true as any,
      })
    ).toThrow();
  });

  it('rejects invalid cornerRadius types', () => {
    const invalidCorner = {
      type: 'CAD::Shape::Polyline',
      points: [
        [0, 0],
        [10, 0]
      ],
      cornerRadius: true as any
    };
    expect(() => PolylineSchema.parse(invalidCorner)).toThrow();
  });
});

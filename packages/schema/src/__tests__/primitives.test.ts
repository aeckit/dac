import { describe, it, expect } from 'vitest';
import { zodToJsonSchema } from 'zod-to-json-schema';
import {
  PolygonSchema,
  ArcTextSchema,
  TextSchema,
  LinearArraySchema,
  PolarArraySchema,
  VisualizerDocumentSchema,
  exportJsonSchema,
} from '../index';

describe('@aeckit/dac-schema new primitives', () => {
  it('validates CAD::Shape::Polygon for regular and star polygons strictly', () => {
    const star = PolygonSchema.safeParse({
      type: 'CAD::Shape::Polygon',
      componentId: 'star-1',
      cx: '{parameters.r}',
      cy: 0,
      r: 0.08,
      innerRadius: 0.03,
      sides: 5,
      rotation: 90,
      fill: 'var(--cad-stroke)',
      strokeWidth: 0,
    });
    expect(star.success).toBe(true);

    const unknownField = PolygonSchema.safeParse({
      type: 'Polygon',
      r: 1,
      extraBadProp: true,
    });
    expect(unknownField.success).toBe(false);
  });

  it('validates extended CAD::Annotation::Text typography properties', () => {
    const valid = TextSchema.safeParse({
      type: 'CAD::Annotation::Text',
      x: 0,
      y: 0,
      text: 'No. PE000000',
      fontSize: 11,
      textAnchor: 'middle',
      dominantBaseline: 'central',
      fontFamily: 'Arial Narrow, sans-serif',
      fontWeight: 700,
      letterSpacing: '0.04em',
    });
    expect(valid.success).toBe(true);

    const invalidAnchor = TextSchema.safeParse({
      type: 'Text',
      x: 0,
      y: 0,
      text: 'Bad',
      textAnchor: 'center',
    });
    expect(invalidAnchor.success).toBe(false);
  });

  it('validates CAD::Annotation::ArcText with cw/ccw direction', () => {
    const topArc = ArcTextSchema.safeParse({
      type: 'CAD::Annotation::ArcText',
      componentId: 'outer-top',
      cx: 0,
      cy: 0,
      r: '{parameters.diameter * 0.425}',
      text: 'DISTRICT OF COLUMBIA',
      centerAngle: 90,
      spanAngle: 160,
      direction: 'cw',
      fontSize: 11,
      dominantBaseline: 'central',
      letterSpacing: '0.06em',
    });
    expect(topArc.success).toBe(true);

    const badDir = ArcTextSchema.safeParse({
      type: 'ArcText',
      r: 1,
      text: 'BAD',
      direction: 'clockwise',
    });
    expect(badDir.success).toBe(false);
  });

  it('validates LinearArray and PolarArray including nested arrays', () => {
    const nested = LinearArraySchema.safeParse({
      type: 'CAD::Array::Linear',
      componentId: 'grid',
      count: '{parameters.gridY}',
      dx: 0,
      dy: '{parameters.spacingY}',
      items: [
        {
          type: 'LinearArray',
          count: '{parameters.gridX}',
          dx: '{parameters.spacingX}',
          dy: 0,
          items: [{ type: 'CAD::Shape::Circle', cx: 0, cy: 0, r: 0.25 }],
        },
      ],
    });
    expect(nested.success).toBe(true);

    const polar = PolarArraySchema.safeParse({
      type: 'CAD::Array::Polar',
      componentId: 'stars',
      cx: 0,
      cy: 0,
      count: 2,
      startAngle: 0,
      sweepAngle: 360,
      includeEnd: false,
      rotateItems: false,
      items: [
        {
          type: 'CAD::Shape::Polygon',
          cx: 0.74,
          cy: 0,
          r: 0.07,
          innerRadius: 0.027,
          sides: 5,
          rotation: 90,
        },
      ],
    });
    expect(polar.success).toBe(true);

    const emptyItems = PolarArraySchema.safeParse({
      type: 'PolarArray',
      count: 4,
      items: [],
    });
    expect(emptyItems.success).toBe(false);
  });

  it('exports valid JSON Schema with recursive z.lazy arrays for exportJsonSchema and Monaco', async () => {
    const exported = await exportJsonSchema();
    expect(exported).toBeDefined();
    expect((exported as any).definitions?.DrawingAsCodeDocument).toBeDefined();

    const monacoSchema = zodToJsonSchema(VisualizerDocumentSchema as any, 'dac');
    expect(monacoSchema).toBeDefined();
    expect((monacoSchema as any).definitions?.dac).toBeDefined();
    const serialized = JSON.stringify(monacoSchema);
    expect(serialized).toContain('CAD::Array::Linear');
    expect(serialized).toContain('CAD::Array::Polar');
    expect(serialized).toContain('CAD::Shape::Polygon');
    expect(serialized).toContain('CAD::Annotation::ArcText');
  });
});

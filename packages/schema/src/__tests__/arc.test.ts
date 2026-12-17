import { describe, it, expect } from 'vitest';
import { ArcSchema, GeometryPrimitiveSchema } from '../index';

describe('ArcSchema', () => {
  it('parses CAD::Shape::Arc and Arc alias with defaults', () => {
    const res1 = ArcSchema.parse({ type: 'CAD::Shape::Arc' });
    expect(res1.cx).toBe(0);
    expect(res1.cy).toBe(0);
    expect(res1.r).toBe(5);
    expect(res1.startAngle).toBe(0);
    expect(res1.endAngle).toBe(90);

    const res2 = GeometryPrimitiveSchema.parse({
      type: 'Arc',
      cx: '{parameters.x}',
      cy: 10,
      r: '{parameters.doorWidth}',
      startAngle: 0,
      endAngle: 90,
      sweepDirection: 'cw',
    });
    expect(res2.type).toBe('Arc');
    expect((res2 as any).sweepDirection).toBe('cw');
  });

  it('rejects unknown properties due to .strict()', () => {
    const res = ArcSchema.safeParse({
      type: 'CAD::Shape::Arc',
      cx: 0,
      cy: 0,
      r: 36,
      bogusField: true,
    });
    expect(res.success).toBe(false);
  });
});

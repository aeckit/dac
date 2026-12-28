import { describe, it, expect } from 'vitest';
import {
  BaseShapeSchema,
  RectangleSchema,
  ConstructReferenceSchema,
} from '../index';

describe('@aeckit/dac-schema visibility validation', () => {
  it('accepts boolean, expression string, and numeric visible values on BaseShapeSchema and primitives', () => {
    expect(BaseShapeSchema.safeParse({ visible: true }).success).toBe(true);
    expect(BaseShapeSchema.safeParse({ visible: false }).success).toBe(true);
    expect(BaseShapeSchema.safeParse({ visible: '{parameters.showPlate}' }).success).toBe(true);
    expect(BaseShapeSchema.safeParse({ visible: 0 }).success).toBe(true);

    expect(
      RectangleSchema.safeParse({
        type: 'CAD::Shape::Rectangle',
        x: 0,
        y: 0,
        width: 10,
        height: 4,
        visible: false,
      }).success
    ).toBe(true);

    expect(
      ConstructReferenceSchema.safeParse({
        type: 'ConstructReference',
        x: 0,
        y: 0,
        constructId: 'bolt',
        visible: false,
      }).success
    ).toBe(true);
  });

  it('rejects non-primitive values for visible', () => {
    expect(BaseShapeSchema.safeParse({ visible: { nested: true } }).success).toBe(false);
    expect(BaseShapeSchema.safeParse({ visible: [false] }).success).toBe(false);
  });
});

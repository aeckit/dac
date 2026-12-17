import { describe, it, expect } from 'vitest';
import {
  solveDocumentGeometry,
  computeBoundingBox,
  rotatePrimitiveAround,
  mirrorPrimitive,
} from '../index';

describe('CAD::Shape::Arc solver support', () => {
  it('evaluates arc expressions and validates solved primitives', () => {
    const groups = solveDocumentGeometry({
      type: 'CAD::Detail',
      version: '1.0',
      scale: '1:1',
      parameters: {
        doorW: { type: 'number', default: 36 },
        angle: { type: 'number', default: 90 },
      },
      geometry: [
        {
          type: 'CAD::Shape::Arc',
          componentId: 'swing_1',
          cx: 10,
          cy: 20,
          r: '{parameters.doorW}',
          startAngle: 0,
          endAngle: '{parameters.angle}',
          sweepDirection: 'ccw',
        },
      ],
    } as any);

    expect(groups).toHaveLength(1);
    expect(groups[0].warnings).toEqual([]);
    const arc = groups[0].shapes[0];
    expect(arc.r).toBe(36);
    expect(arc.startAngle).toBe(0);
    expect(arc.endAngle).toBe(90);
    expect(arc.sweepDirection).toBe('ccw');
  });

  it('computes exact arc bounding box including cardinal extrema', () => {
    // 45 deg to 135 deg CCW passes through 90 deg (top y = 10)
    const b1 = computeBoundingBox([
      {
        componentId: 'a1',
        componentType: 'Arc',
        shapes: [
          {
            type: 'CAD::Shape::Arc',
            componentId: 'a1',
            cx: 0,
            cy: 0,
            r: 10,
            startAngle: 45,
            endAngle: 135,
            sweepDirection: 'ccw',
          },
        ],
      },
    ]);
    expect(b1.maxY).toBeCloseTo(10, 5);
    expect(b1.minY).toBeCloseTo(10 * Math.SQRT1_2, 5);
    expect(b1.minX).toBeCloseTo(-10 * Math.SQRT1_2, 5);
    expect(b1.maxX).toBeCloseTo(10 * Math.SQRT1_2, 5);

    // Same angles CW passes through 0, 270, 180
    const b2 = computeBoundingBox([
      {
        componentId: 'a2',
        componentType: 'Arc',
        shapes: [
          {
            type: 'CAD::Shape::Arc',
            componentId: 'a2',
            cx: 0,
            cy: 0,
            r: 10,
            startAngle: 45,
            endAngle: 135,
            sweepDirection: 'cw',
          },
        ],
      },
    ]);
    expect(b2.minX).toBeCloseTo(-10, 5);
    expect(b2.maxX).toBeCloseTo(10, 5);
    expect(b2.minY).toBeCloseTo(-10, 5);
    expect(b2.maxY).toBeCloseTo(10 * Math.SQRT1_2, 5);
  });

  it('rotates and mirrors Arc primitives accurately', () => {
    const arc = {
      type: 'CAD::Shape::Arc',
      componentId: 'a1',
      cx: 0,
      cy: 0,
      r: 36,
      startAngle: 0,
      endAngle: 90,
      sweepDirection: 'ccw',
    };

    const rotated = rotatePrimitiveAround(arc, 0, 0, 90, true);
    expect(rotated.startAngle).toBe(90);
    expect(rotated.endAngle).toBe(180);
    expect(rotated.sweepDirection).toBe('ccw');

    const mirroredX = mirrorPrimitive(arc, 'x', 18);
    expect(mirroredX.cx).toBe(36);
    expect(mirroredX.startAngle).toBe(180);
    expect(mirroredX.endAngle).toBe(90);
    expect(mirroredX.sweepDirection).toBe('cw');

    const mirroredY = mirrorPrimitive(arc, 'y', 0);
    expect(mirroredY.cy).toBe(0);
    expect(mirroredY.startAngle).toBe(-0);
    expect(mirroredY.endAngle).toBe(-90);
    expect(mirroredY.sweepDirection).toBe('cw');
  });
});

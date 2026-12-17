import { describe, it, expect } from 'vitest';
import { computeBoundingBox } from '../bounds';
import type { SolvedGroup } from '../types';

describe('computeBoundingBox (@aeckit/dac-json-solver)', () => {
  it('supports Rectangle short alias as well as CAD::Shape::Rectangle', () => {
    const groups: SolvedGroup[] = [
      {
        componentId: 'r1',
        componentType: 'Rectangle',
        shapes: [{ type: 'Rectangle', x: 10, y: 20, width: 30, height: 40 }],
      },
    ];
    const box = computeBoundingBox(groups);
    expect(box).toEqual({
      minX: 10,
      minY: 20,
      maxX: 40,
      maxY: 60,
      width: 30,
      height: 40,
      hasGeometry: true,
    });
  });

  it('computes Leader bounds from x/y/dx/dy', () => {
    const groups: SolvedGroup[] = [
      {
        componentId: 'l1',
        componentType: 'Leader',
        shapes: [{ type: 'CAD::Annotation::Leader', x: 5, y: 5, dx: 10, dy: 4 }],
      },
    ];
    const box = computeBoundingBox(groups);
    expect(box.hasGeometry).toBe(true);
    expect(box.minX).toBe(5);
    expect(box.maxX).toBe(15);
    expect(box.minY).toBe(5);
    expect(box.maxY).toBe(9);
  });

  it('returns fallback box when empty', () => {
    const box = computeBoundingBox([]);
    expect(box.hasGeometry).toBe(false);
    expect(box.width).toBe(10);
    expect(box.height).toBe(10);
  });
});

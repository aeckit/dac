import { describe, it, expect } from 'vitest';
import { snapPlanPoint } from '../utils/planSnap';

describe('snapPlanPoint', () => {
  const doc = {
    type: 'CAD::Plan',
    geometry: [
      { type: 'CAD::Plan::Grid', componentId: 'g_a', label: 'A', orientation: 'vertical', position: 0 },
      { type: 'CAD::Plan::Grid', componentId: 'g_b', label: 'B', orientation: 'vertical', position: 240 },
      { type: 'CAD::Plan::Grid', componentId: 'g_1', label: '1', orientation: 'horizontal', position: 120 },
      { type: 'CAD::Plan::Wall', componentId: 'w_other', x1: 100, y1: 50, x2: 100, y2: 150 },
    ],
  };

  it('snaps to coincident wall endpoints within tolerance with highest priority', () => {
    const snapped = snapPlanPoint({
      x: 103,
      y: 52,
      doc,
      excludeComponentId: 'w_active',
      snapTolerance: 6,
    });
    expect(snapped).toEqual({ x: 100, y: 50, snappedTo: 'endpoint' });
  });

  it('snaps X to vertical gridlines and Y to horizontal gridlines', () => {
    const snapped = snapPlanPoint({
      x: 237,
      y: 123,
      doc,
      excludeComponentId: 'w_active',
      snapTolerance: 6,
    });
    expect(snapped).toEqual({ x: 240, y: 120, snappedTo: 'grid' });
  });

  it('constrains to orthogonal axis when shiftKey is held', () => {
    const snapped = snapPlanPoint({
      x: 160,
      y: 14,
      anchorX: 50,
      anchorY: 10,
      shiftKey: true,
      doc: { geometry: [] },
    });
    expect(snapped).toEqual({ x: 160, y: 10, snappedTo: 'ortho' });
  });
});

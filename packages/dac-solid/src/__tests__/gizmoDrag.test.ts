import { describe, it, expect, vi } from 'vitest';
import { applyGizmoDragDelta } from '../utils/gizmoDrag';

describe('applyGizmoDragDelta', () => {
  it('uses architectural scale multiplier (1/4"=1\'-0") when resizing a CAD::Viewport', () => {
    const updateShape = vi.fn();
    applyGizmoDragDelta({
      mode: 'w',
      shape: {
        type: 'CAD::Viewport',
        componentId: 'vp_plan',
        scale: '1/4"=1\'-0"',
      },
      initial: {
        x: 2, y: 2, w: 12, h: 8,
        x1: 0, y1: 0, x2: 0, y2: 0,
        cx: 0, cy: 0, r: 0, dx: 0, dy: 0,
        offset: 0, position: 0, cropX: 0, cropY: 0, points: [],
      },
      dx: 1, // move west edge right by 1 paper inch
      dy: 0,
      globalParams: {},
      constructLengthMeta: null,
      updateShape,
    });

    expect(updateShape).toHaveBeenCalledWith(
      'vp_plan',
      expect.objectContaining({
        x: 3,
        width: 11,
        cropX: 48, // 1 paper inch / (1/48) = 48 model inches
      }),
      true
    );
  });

  it('moves vertical and horizontal Grid shapes by updating position', () => {
    const updateShape = vi.fn();
    applyGizmoDragDelta({
      mode: 'move',
      shape: { type: 'CAD::Plan::Grid', componentId: 'g_a', orientation: 'vertical' },
      initial: {
        x: 0, y: 0, w: 0, h: 0,
        x1: 0, y1: 0, x2: 0, y2: 0,
        cx: 0, cy: 0, r: 0, dx: 0, dy: 0,
        offset: 0, position: 120, points: [],
      },
      dx: 24,
      dy: 10,
      globalParams: {},
      constructLengthMeta: null,
      updateShape,
    });
    expect(updateShape).toHaveBeenCalledWith('g_a', { position: 144 }, true);
  });
});

import { describe, it, expect, vi } from 'vitest';
import { createComponent } from 'solid-js';
import { render } from '@solidjs/web';
import { WallGrips } from '../components/WallGrips';
import { applyGizmoDragDelta } from '../utils/gizmoDrag';

describe('WallGrips & wall endpoint drag', () => {
  it('renders wall-start, wall-end handles and active justification line indicator', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const onDragStart = vi.fn();
    const onDragEnd = vi.fn();

    const dispose = render(
      () =>
        createComponent(WallGrips, {
          p1: { x: 10, y: 20 },
          p2: { x: 210, y: 20 },
          justification: 'exteriorFace',
          onDragStart,
          onDragEnd,
        }),
      container
    );

    const startHandle = container.querySelector('[data-gizmo-handle="wall-start"]') as HTMLElement | null;
    const endHandle = container.querySelector('[data-gizmo-handle="wall-end"]') as HTMLElement | null;
    const refLine = container.querySelector('[data-wall-justification-line="exteriorFace"]');

    expect(startHandle).not.toBeNull();
    expect(endHandle).not.toBeNull();
    expect(refLine).not.toBeNull();

    startHandle!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    endHandle!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(onDragStart).toHaveBeenCalledTimes(1);
    expect(onDragEnd).toHaveBeenCalledTimes(1);

    dispose();
    container.remove();
  });

  it('snaps dragged wall endpoints to grids and delegates to moveWallEndpoint', () => {
    const moveWallEndpoint = vi.fn();
    const updateShape = vi.fn();
    const doc = {
      type: 'CAD::Plan',
      geometry: [
        { type: 'CAD::Plan::Grid', componentId: 'g_b', label: 'B', orientation: 'vertical', position: 240 },
      ],
    };

    applyGizmoDragDelta({
      mode: 'wall-end',
      shape: { type: 'CAD::Plan::Wall', componentId: 'w_north' },
      initial: {
        x: 0, y: 0, w: 0, h: 0,
        x1: 0, y1: 120, x2: 200, y2: 120,
        cx: 0, cy: 0, r: 0, dx: 0, dy: 0,
        offset: 0, position: 0, points: [],
      },
      dx: 38, // 200 + 38 = 238 -> snaps to Grid B at 240
      dy: 0,
      globalParams: {},
      constructLengthMeta: null,
      doc,
      moveWallEndpoint,
      updateShape,
    });

    expect(moveWallEndpoint).toHaveBeenCalledWith('w_north', 'end', 240, 120, {
      moveConnectedCorners: true,
      isTransient: true,
    });
  });
});

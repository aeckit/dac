import { describe, it, expect, vi } from 'vitest';
import { createComponent } from 'solid-js';
import { render } from '@solidjs/web';
import { DoorGrips } from '../components/DoorGrips';
import { applyGizmoDragDelta } from '../utils/gizmoDrag';

describe('DoorGrips & door drag interactions', () => {
  it('renders slide/width handles and triggers flip swing & flip hinge callbacks', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const onDragSlide = vi.fn();
    const onDragWidthStart = vi.fn();
    const onDragWidthEnd = vi.fn();
    const onFlipSwing = vi.fn();
    const onFlipHinge = vi.fn();

    const dispose = render(
      () =>
        createComponent(DoorGrips, {
          center: { x: 100, y: 50 },
          start: { x: 82, y: 50 },
          end: { x: 118, y: 50 },
          onDragSlide,
          onDragWidthStart,
          onDragWidthEnd,
          onFlipSwing,
          onFlipHinge,
        }),
      container
    );

    const slideHandle = container.querySelector('[data-gizmo-handle="door-slide"]') as HTMLElement | null;
    const widthStart = container.querySelector('[data-gizmo-handle="door-width-start"]') as HTMLElement | null;
    const widthEnd = container.querySelector('[data-gizmo-handle="door-width-end"]') as HTMLElement | null;
    const flipSwingBtn = container.querySelector('[data-gizmo-action="door-flip-swing"]') as HTMLButtonElement | null;
    const flipHingeBtn = container.querySelector('[data-gizmo-action="door-flip-hinge"]') as HTMLButtonElement | null;

    expect(slideHandle).not.toBeNull();
    expect(widthStart).not.toBeNull();
    expect(widthEnd).not.toBeNull();
    expect(flipSwingBtn).not.toBeNull();
    expect(flipHingeBtn).not.toBeNull();

    slideHandle!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    widthStart!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    widthEnd!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    flipSwingBtn!.click();
    flipHingeBtn!.click();

    expect(onDragSlide).toHaveBeenCalledTimes(1);
    expect(onDragWidthStart).toHaveBeenCalledTimes(1);
    expect(onDragWidthEnd).toHaveBeenCalledTimes(1);
    expect(onFlipSwing).toHaveBeenCalledTimes(1);
    expect(onFlipHinge).toHaveBeenCalledTimes(1);

    dispose();
    container.remove();
  });

  it('delegates door-slide drag to moveDoorAlongWall and door-width-end to updateShape', () => {
    const moveDoorAlongWall = vi.fn();
    const updateShape = vi.fn();
    const doc = {
      type: 'CAD::Plan',
      geometry: [
        { type: 'CAD::Plan::Wall', componentId: 'w_1', x1: 0, y1: 0, x2: 240, y2: 0 },
      ],
    };
    const door = {
      type: 'CAD::Plan::Door',
      componentId: 'door_1',
      hostWallId: 'w_1',
      offset: 0,
      offsetFrom: 'center',
      anchor: 'center',
      width: 36,
    };

    applyGizmoDragDelta({
      mode: 'door-slide',
      shape: door,
      initial: {
        x: 0, y: 0, w: 36, h: 0,
        x1: 0, y1: 0, x2: 0, y2: 0,
        cx: 0, cy: 0, r: 0, dx: 0, dy: 0,
        offset: 0, position: 0, points: [],
      },
      dx: 24,
      dy: 0,
      globalParams: {},
      constructLengthMeta: null,
      doc,
      moveDoorAlongWall,
      updateShape,
    });
    expect(moveDoorAlongWall).toHaveBeenCalledWith('door_1', 24, { isTransient: true });

    applyGizmoDragDelta({
      mode: 'door-width-end',
      shape: door,
      initial: {
        x: 0, y: 0, w: 36, h: 0,
        x1: 0, y1: 0, x2: 0, y2: 0,
        cx: 0, cy: 0, r: 0, dx: 0, dy: 0,
        offset: 0, position: 0, points: [],
      },
      dx: 6, // +12 -> 48" standard width
      dy: 0,
      globalParams: {},
      constructLengthMeta: null,
      doc,
      moveDoorAlongWall,
      updateShape,
    });
    expect(updateShape).toHaveBeenCalledWith('door_1', { width: 48 }, true);
  });
});

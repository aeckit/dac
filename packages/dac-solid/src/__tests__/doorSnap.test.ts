import { describe, it, expect } from 'vitest';
import { computeResizedDoorWidth, computeSlidDoorOffset } from '../utils/doorSnap';

describe('doorSnap utilities', () => {
  const planDoc = {
    type: 'CAD::Plan',
    version: '1.0',
    geometry: [
      { type: 'CAD::Plan::Grid', componentId: 'g_mid', label: 'B', orientation: 'vertical', position: 180 },
      { type: 'CAD::Plan::Wall', componentId: 'w_south', x1: 0, y1: 0, x2: 240, y2: 0, thickness: 6 },
    ],
  };

  it('slides a door along its host wall, snaps to wall midpoint & intersecting grids, and clamps to wall bounds', () => {
    const door = {
      type: 'CAD::Plan::Door',
      componentId: 'door_1',
      hostWallId: 'w_south',
      offset: 0,
      offsetFrom: 'center',
      anchor: 'center',
      width: 36,
    };

    // Drag +58 from center (120 -> 178): within 4" of Grid B at 180 -> snaps to 180 (offset = +60)
    const snappedGrid = computeSlidDoorOffset({
      door,
      doc: planDoc,
      initialOffset: 0,
      dx: 58,
      dy: 0,
      globalParams: {},
    });
    expect(snappedGrid).toBe(60);

    // Drag way past end (+500): clamps to maxCenter = 240 - 18 = 222 -> offset = 102
    const clamped = computeSlidDoorOffset({
      door,
      doc: planDoc,
      initialOffset: 0,
      dx: 500,
      dy: 0,
      globalParams: {},
    });
    expect(clamped).toBe(102);
  });

  it('resizes door width and snaps to standard architectural widths (e.g. 36", 42", 72")', () => {
    const door = {
      type: 'CAD::Plan::Door',
      componentId: 'door_1',
      hostWallId: 'w_south',
      offset: 0,
      offsetFrom: 'center',
      anchor: 'center',
      width: 36,
    };

    // Drag end jamb by +2.5 (center-anchored -> +5 width -> 41" -> snaps to standard 42")
    const resized = computeResizedDoorWidth({
      door,
      doc: planDoc,
      initialWidth: 36,
      end: 'end',
      dx: 2.5,
      dy: 0,
      globalParams: {},
    });
    expect(resized).toBe(42);
  });
});

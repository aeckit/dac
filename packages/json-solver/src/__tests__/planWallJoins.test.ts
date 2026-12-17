import { describe, it, expect } from 'vitest';
import type { PlanDocument } from '@aeckit/dac-schema';
import { solvePlanDocument } from '../index';

describe('CAD::Plan wall joins (L-corners, T-junctions, multi-layer assemblies)', () => {
  it('miters 90-degree L-corners cleanly without overlapping corner squares', () => {
    const doc: PlanDocument = {
      type: 'CAD::Plan',
      version: '1.0',
      scale: '1/4"=1\'-0"',
      wallDefaults: {
        exteriorJustification: 'exteriorFace',
        interiorJustification: 'center',
        exteriorSide: 'auto',
        defaultThickness: 6,
      },
      geometry: [
        { type: 'CAD::Plan::Wall', componentId: 'w_west', role: 'exterior', x1: 0, y1: 0, x2: 0, y2: 120 },
        { type: 'CAD::Plan::Wall', componentId: 'w_north', role: 'exterior', x1: 0, y1: 120, x2: 240, y2: 120 },
        { type: 'CAD::Plan::Wall', componentId: 'w_east', role: 'exterior', x1: 240, y1: 120, x2: 240, y2: 0 },
        { type: 'CAD::Plan::Wall', componentId: 'w_south', role: 'exterior', x1: 240, y1: 0, x2: 0, y2: 0 },
      ],
    };

    const layout = solvePlanDocument(doc);
    const northPts = layout.groups.find((g) => g.componentId === 'w_north')!.shapes[0].points as [number, number][];
    const westPts = layout.groups.find((g) => g.componentId === 'w_west')!.shapes[0].points as [number, number][];

    // Both walls share exact mitered outer corner (0, 120) and exact mitered inner corner (6, 114)
    expect(northPts).toContainEqual([0, 120]);
    expect(northPts).toContainEqual([6, 114]);
    expect(northPts).toContainEqual([240, 120]);
    expect(northPts).toContainEqual([234, 114]);

    expect(westPts).toContainEqual([0, 120]);
    expect(westPts).toContainEqual([6, 114]);
    expect(westPts).toContainEqual([0, 0]);
    expect(westPts).toContainEqual([6, 6]);
  });

  it('miters composite multi-layer wallTypes cleanly layer-by-layer at L-corners', () => {
    const doc: PlanDocument = {
      type: 'CAD::Plan',
      version: '1.0',
      scale: '1/4"=1\'-0"',
      wallDefaults: {
        exteriorJustification: 'exteriorFace',
        interiorJustification: 'center',
        exteriorSide: 'left',
        defaultThickness: 6.5,
      },
      wallTypes: {
        ext_2x6: {
          defaultRole: 'exterior',
          layers: [
            { name: 'Sheathing', role: 'sheathing', thickness: 0.5 },
            { name: 'Stud', role: 'core', thickness: 5.5, hatch: 'WallCut' },
            { name: 'Gypsum', role: 'finishInterior', thickness: 0.5 },
          ],
        },
      },
      geometry: [
        { type: 'CAD::Plan::Wall', componentId: 'w_west', wallType: 'ext_2x6', x1: 0, y1: 0, x2: 0, y2: 120 },
        { type: 'CAD::Plan::Wall', componentId: 'w_north', wallType: 'ext_2x6', x1: 0, y1: 120, x2: 240, y2: 120 },
      ],
    };

    const layout = solvePlanDocument(doc);
    const northLayers = layout.groups.find((g) => g.componentId === 'w_north')!.shapes;
    expect(northLayers).toHaveLength(3);

    // Layer 1 (Stud core, 0.5..6.0 inward from exterior): outer miter at (0.5, 119.5), inner miter at (6, 114)
    const studPts = northLayers[1].points as [number, number][];
    expect(studPts.some(([x, y]) => Math.abs(x - 0.5) < 1e-4 && Math.abs(y - 119.5) < 1e-4)).toBe(true);
    expect(studPts.some(([x, y]) => Math.abs(x - 6) < 1e-4 && Math.abs(y - 114) < 1e-4)).toBe(true);
  });

  it('trims an interior T-junction partition cleanly against an exterior wall interior face', () => {
    const doc: PlanDocument = {
      type: 'CAD::Plan',
      version: '1.0',
      scale: '1/4"=1\'-0"',
      wallDefaults: {
        exteriorJustification: 'exteriorFace',
        interiorJustification: 'center',
        exteriorSide: 'left',
        defaultThickness: 6,
      },
      geometry: [
        // North exterior wall at y=120, builds inward to y=114
        { type: 'CAD::Plan::Wall', componentId: 'w_north', role: 'exterior', thickness: 6, x1: 0, y1: 120, x2: 240, y2: 120 },
        // Interior partition terminating at (120, 120) from below
        { type: 'CAD::Plan::Wall', componentId: 'w_part', role: 'interior', thickness: 4, fill: '#cbd5e1', x1: 120, y1: 0, x2: 120, y2: 120 },
      ],
    };

    const layout = solvePlanDocument(doc);
    const partPts = layout.groups.find((g) => g.componentId === 'w_part')!.shapes[0].points as [number, number][];
    const maxY = Math.max(...partPts.map((p) => p[1]));
    // Must stop at the interior face of w_north (y = 114), NOT poke through to y = 120!
    expect(maxY).toBeCloseTo(114);
  });

  it('suppresses the dividing end-cap stroke at a same-wallType T-junction', () => {
    const doc: PlanDocument = {
      type: 'CAD::Plan',
      version: '1.0',
      scale: '1/4"=1\'-0"',
      wallTypes: {
        int_2x4: {
          defaultRole: 'interior',
          layers: [{ name: 'Core', role: 'core', thickness: 4, fill: '#94a3b8' }],
        },
      },
      geometry: [
        { type: 'CAD::Plan::Wall', componentId: 'w_main', wallType: 'int_2x4', x1: 0, y1: 100, x2: 200, y2: 100 },
        { type: 'CAD::Plan::Wall', componentId: 'w_branch', wallType: 'int_2x4', x1: 100, y1: 0, x2: 100, y2: 100 },
      ],
    };

    const layout = solvePlanDocument(doc);
    const branchShapes = layout.groups.find((g) => g.componentId === 'w_branch')!.shapes;
    // Emits fill-only polygon + 3 edge lines (left, right, start) — NO 'end' cap line across the T-seam!
    expect(branchShapes.some((s) => s.componentId?.endsWith('_fill'))).toBe(true);
    expect(branchShapes.some((s) => s.componentId?.endsWith('_edge_left'))).toBe(true);
    expect(branchShapes.some((s) => s.componentId?.endsWith('_edge_right'))).toBe(true);
    expect(branchShapes.some((s) => s.componentId?.endsWith('_edge_start'))).toBe(true);
    expect(branchShapes.some((s) => s.componentId?.endsWith('_edge_end'))).toBe(false);
  });

  it('guards against acute near-collinear wall miter spikes', () => {
    const doc: PlanDocument = {
      type: 'CAD::Plan',
      version: '1.0',
      scale: '1/4"=1\'-0"',
      geometry: [
        { type: 'CAD::Plan::Wall', componentId: 'w1', thickness: 6, x1: 0, y1: 0, x2: 100, y2: 0 },
        { type: 'CAD::Plan::Wall', componentId: 'w2', thickness: 6, x1: 100, y1: 0, x2: 200, y2: 0.5 },
      ],
    };

    const layout = solvePlanDocument(doc);
    const pts1 = layout.groups.find((g) => g.componentId === 'w1')!.shapes[0].points as [number, number][];
    for (const [x, y] of pts1) {
      expect(Math.abs(x)).toBeLessThan(200);
      expect(Math.abs(y)).toBeLessThan(30);
    }
  });
});

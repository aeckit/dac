import { describe, it, expect } from 'vitest';
import type { PlanDocument, SheetConfiguration } from '@aeckit/dac-schema';
import {
  solvePlanDocument,
  solveSheetDocument,
  detectAutoExteriorSides,
  computeWallFaceOffsets,
} from '../index';

describe('CAD::Plan wall justification & exterior alignment', () => {
  it('aligns exterior wall exteriorFace flush on grid and builds inward for CW perimeter', () => {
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
        // Clockwise loop from (0,0) -> (0,120) -> (240,120) -> (240,0) -> (0,0)
        { type: 'CAD::Plan::Wall', componentId: 'w_west', role: 'exterior', x1: 0, y1: 0, x2: 0, y2: 120 },
        { type: 'CAD::Plan::Wall', componentId: 'w_north', role: 'exterior', x1: 0, y1: 120, x2: 240, y2: 120 },
        { type: 'CAD::Plan::Wall', componentId: 'w_east', role: 'exterior', x1: 240, y1: 120, x2: 240, y2: 0 },
        { type: 'CAD::Plan::Wall', componentId: 'w_south', role: 'exterior', x1: 240, y1: 0, x2: 0, y2: 0 },
      ],
    };

    const layout = solvePlanDocument(doc);
    // All 4 exterior walls must stay strictly inside [0..240] x [0..120]!
    expect(layout.bounds.minX).toBeCloseTo(0);
    expect(layout.bounds.maxX).toBeCloseTo(240);
    expect(layout.bounds.minY).toBeCloseTo(0);
    expect(layout.bounds.maxY).toBeCloseTo(120);

    // West wall should span x = [0, 6]
    const west = layout.groups.find((g) => g.componentId === 'w_west')!;
    const westXs = (west.shapes[0].points as [number, number][]).map((p) => p[0]);
    expect(Math.min(...westXs)).toBeCloseTo(0);
    expect(Math.max(...westXs)).toBeCloseTo(6);

    // North wall should span y = [114, 120]
    const north = layout.groups.find((g) => g.componentId === 'w_north')!;
    const northYs = (north.shapes[0].points as [number, number][]).map((p) => p[1]);
    expect(Math.min(...northYs)).toBeCloseTo(114);
    expect(Math.max(...northYs)).toBeCloseTo(120);
  });

  it('auto-detects outward exterior face for CCW loops and even mixed-direction perimeter walls', () => {
    // Counter-clockwise loop with one wall drawn backwards (east wall reversed)
    const sides = detectAutoExteriorSides([
      { componentId: 'south', role: 'exterior', x1: 0, y1: 0, x2: 200, y2: 0 },
      { componentId: 'east_rev', role: 'exterior', x1: 200, y1: 100, x2: 200, y2: 0 }, // reversed relative to CCW
      { componentId: 'north', role: 'exterior', x1: 200, y1: 100, x2: 0, y2: 100 },
      { componentId: 'west', role: 'exterior', x1: 0, y1: 100, x2: 0, y2: 0 },
    ]);

    expect(sides.get('south')).toBe('right');
    expect(sides.get('east_rev')).toBe('left'); // reversed edge -> flipped outward normal!
    expect(sides.get('north')).toBe('right');
    expect(sides.get('west')).toBe('right');
  });

  it('supports coreExterior, coreCenter, coreInterior, interiorFace, center, left, right, and justificationOffset', () => {
    // Wall assembly: 1" siding (0..1), 5.5" core (1..6.5), 0.5" gyp (6.5..7) => total 7
    const coreExt = computeWallFaceOffsets('coreExterior', 7, 1, 6.5, 'left', 0);
    // Exterior finish sits +1 outside grid, interior finish sits -6 inside grid
    expect(coreExt.leftOffset).toBeCloseTo(1);
    expect(coreExt.rightOffset).toBeCloseTo(-6);

    const coreCenter = computeWallFaceOffsets('coreCenter', 7, 1, 6.5, 'left', 0);
    expect(coreCenter.leftOffset).toBeCloseTo(3.75);
    expect(coreCenter.rightOffset).toBeCloseTo(-3.25);

    const coreInt = computeWallFaceOffsets('coreInterior', 7, 1, 6.5, 'left', 0);
    expect(coreInt.leftOffset).toBeCloseTo(6.5);
    expect(coreInt.rightOffset).toBeCloseTo(-0.5);

    const intFace = computeWallFaceOffsets('interiorFace', 7, 1, 6.5, 'left', 0);
    expect(intFace.leftOffset).toBeCloseTo(7);
    expect(intFace.rightOffset).toBeCloseTo(0);

    const withOffset = computeWallFaceOffsets('exteriorFace', 6, 0, 6, 'left', 1.5);
    expect(withOffset.leftOffset).toBeCloseTo(1.5);
    expect(withOffset.rightOffset).toBeCloseTo(-4.5);

    const geomLeft = computeWallFaceOffsets('left', 6, 0, 6, 'right', 0);
    expect(geomLeft.leftOffset).toBeCloseTo(0);
    expect(geomLeft.rightOffset).toBeCloseTo(-6);

    const geomRight = computeWallFaceOffsets('right', 6, 0, 6, 'left', 0);
    expect(geomRight.leftOffset).toBeCloseTo(6);
    expect(geomRight.rightOffset).toBeCloseTo(0);
  });

  it('respects wallDefaults -> wallType -> wall justification override hierarchy and multi-layer expansion', () => {
    const doc: PlanDocument = {
      type: 'CAD::Plan',
      version: '1.0',
      scale: '1/4"=1\'-0"',
      wallDefaults: {
        exteriorJustification: 'exteriorFace',
        interiorJustification: 'center',
        exteriorSide: 'left',
        defaultThickness: 4.5,
      },
      wallTypes: {
        ext_2x6: {
          defaultRole: 'exterior',
          justification: 'coreExterior',
          layers: [
            { name: 'Sheathing', role: 'sheathing', thickness: 0.5 },
            { name: 'Stud Core', role: 'core', thickness: 5.5, hatch: 'WallCut' },
            { name: 'Gypsum', role: 'finishInterior', thickness: 0.5 },
          ],
        },
      },
      geometry: [
        // Horizontal wall (0, 100) -> (120, 100), exteriorSide = 'left' (+Y is exterior)
        { type: 'CAD::Plan::Wall', componentId: 'w_type_default', wallType: 'ext_2x6', x1: 0, y1: 100, x2: 120, y2: 100 },
        { type: 'CAD::Plan::Wall', componentId: 'w_interior', role: 'interior', x1: 0, y1: 0, x2: 120, y2: 0 },
      ],
    };

    const layout = solvePlanDocument(doc);
    const extGroup = layout.groups.find((g) => g.componentId === 'w_type_default')!;
    expect(extGroup.shapes).toHaveLength(3); // 3 composite layers
    // Core exterior aligns with y = 100, so sheathing spans y = [100, 100.5], stud [94.5, 100], gyp [94, 94.5]
    const sheathingYs = (extGroup.shapes[0].points as [number, number][]).map((p) => p[1]);
    expect(Math.min(...sheathingYs)).toBeCloseTo(100);
    expect(Math.max(...sheathingYs)).toBeCloseTo(100.5);

    const studYs = (extGroup.shapes[1].points as [number, number][]).map((p) => p[1]);
    expect(Math.min(...studYs)).toBeCloseTo(94.5);
    expect(Math.max(...studYs)).toBeCloseTo(100);
    expect(extGroup.shapes[1].hatch).toBe('WallCut');

    // Interior wall defaults to center with defaultThickness 4.5 -> y = [-2.25, +2.25]
    const intGroup = layout.groups.find((g) => g.componentId === 'w_interior')!;
    const intYs = (intGroup.shapes[0].points as [number, number][]).map((p) => p[1]);
    expect(Math.min(...intYs)).toBeCloseTo(-2.25);
    expect(Math.max(...intYs)).toBeCloseTo(2.25);
  });

  it('solves a CAD::Plan placed inside a CAD::SheetConfiguration viewport', () => {
    const planDoc: PlanDocument = {
      type: 'CAD::Plan',
      version: '1.0',
      scale: '1/4"=1\'-0"',
      geometry: [
        { type: 'CAD::Plan::Grid', componentId: 'gA', label: 'A', orientation: 'vertical', position: 0 },
        { type: 'CAD::Plan::Wall', componentId: 'w1', role: 'exterior', thickness: 6, x1: '{grids.A}', y1: 0, x2: 120, y2: 0 },
      ],
    };

    const sheet: SheetConfiguration = {
      type: 'CAD::SheetConfiguration',
      sheetNumber: 'A101',
      sheetName: 'Floor Plan',
      viewports: [
        {
          detail: 'floor-plan.json',
          x: 2,
          y: 2,
          width: 16,
          height: 12,
          scale: '1/4"=1\'-0"',
          componentId: 'vp_plan',
        },
      ],
    };

    const viewportsMap = new Map<string, PlanDocument>([['floor-plan.json', planDoc]]);
    const solvedSheet = solveSheetDocument(sheet, {}, viewportsMap);
    expect(solvedSheet.viewports).toHaveLength(1);
    expect(solvedSheet.viewports[0].scaleMultiplier).toBeCloseTo(0.25 / 12);
    expect(solvedSheet.viewports[0].resolvedDetailGroups.some((g) => g.componentId === 'w1')).toBe(true);
    expect(solvedSheet.viewports[0].resolvedDetailGroups.some((g) => g.componentId === 'gA')).toBe(true);
  });

  it('propagates wall-level and layer-override hatchScale onto solved wall polylines', () => {
    const doc: PlanDocument = {
      type: 'CAD::Plan',
      version: '1.0',
      scale: '1/4"=1\'-0"',
      wallTypes: {
        composite_earth: {
          defaultRole: 'exterior',
          layers: [
            { name: 'Backfill', role: 'finishExterior', thickness: 4, hatch: 'Earth', hatchScale: 2 },
            { name: 'Core', role: 'core', thickness: 6, hatch: 'WallCut' },
          ],
        },
      },
      geometry: [
        {
          type: 'CAD::Plan::Wall',
          componentId: 'w_composite',
          wallType: 'composite_earth',
          hatchScale: 0.75,
          x1: 0,
          y1: 0,
          x2: 120,
          y2: 0,
        },
        {
          type: 'CAD::Plan::Wall',
          componentId: 'w_single',
          thickness: 6,
          hatch: 'Earth',
          hatchScale: 1.5,
          x1: 0,
          y1: 60,
          x2: 120,
          y2: 60,
        },
      ],
    };

    const layout = solvePlanDocument(doc);
    const comp = layout.groups.find((g) => g.componentId === 'w_composite')!;
    expect(comp.shapes[0].hatch).toBe('Earth');
    expect(comp.shapes[0].hatchScale).toBeCloseTo(2);
    expect(comp.shapes[1].hatch).toBe('WallCut');
    expect(comp.shapes[1].hatchScale).toBeCloseTo(0.75);

    const single = layout.groups.find((g) => g.componentId === 'w_single')!;
    expect(single.shapes[0].hatch).toBe('Earth');
    expect(single.shapes[0].hatchScale).toBeCloseTo(1.5);
  });
});

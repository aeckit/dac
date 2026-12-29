import { describe, it, expect } from 'vitest';
import {
  PlanDocumentSchema,
  GridSchema,
  WallSchema,
  ViewportSchema,
  VisualizerDocumentSchema,
  validatePlanDocument,
} from '../index';

describe('CAD::Plan, Grid, and Wall schemas', () => {
  it('validates a complete CAD::Plan document with wallDefaults, wallTypes, grids, and walls', () => {
    const doc = {
      type: 'CAD::Plan',
      version: '1.0',
      scale: '1/4"=1\'-0"',
      wallDefaults: {
        exteriorJustification: 'exteriorFace',
        interiorJustification: 'center',
        exteriorSide: 'auto',
        defaultThickness: 5.5,
      },
      wallTypes: {
        ext_2x6: {
          label: '2x6 Exterior Wall',
          defaultRole: 'exterior',
          justification: 'coreExterior',
          layers: [
            { name: 'Siding', role: 'finishExterior', thickness: 0.75 },
            { name: 'Sheathing', role: 'sheathing', thickness: 0.5 },
            { name: '2x6 Stud', role: 'core', thickness: 5.5, hatch: 'WallCut' },
            { name: 'Gypsum', role: 'finishInterior', thickness: 0.5 },
          ],
        },
      },
      geometry: [
        {
          type: 'CAD::Plan::Grid',
          componentId: 'grid_a',
          label: 'A',
          orientation: 'vertical',
          position: 0,
        },
        {
          type: 'CAD::Plan::Wall',
          componentId: 'wall_west',
          role: 'exterior',
          wallType: 'ext_2x6',
          justification: 'exteriorFace',
          x1: '{grids.A}',
          y1: 0,
          x2: '{grids.A}',
          y2: 240,
        },
      ],
    };

    const parsed = validatePlanDocument(doc);
    expect(parsed.type).toBe('CAD::Plan');
    expect(parsed.wallDefaults?.exteriorJustification).toBe('exteriorFace');
    expect(parsed.wallTypes?.ext_2x6.layers).toHaveLength(4);
    expect(VisualizerDocumentSchema.safeParse(doc).success).toBe(true);
  });

  it('supports short aliases Grid and Wall and injects sensible defaults', () => {
    const grid = GridSchema.parse({ type: 'Grid', label: '1', orientation: 'horizontal', position: 0 });
    expect(grid.bubbles).toBe('both');

    const wall = WallSchema.parse({ type: 'Wall', x1: 0, y1: 0, x2: 144, y2: 0 });
    expect(wall.role).toBe('interior');
    expect(wall.x2).toBe(144);
  });

  it('enforces strict keys on GridSchema and WallSchema', () => {
    expect(
      GridSchema.safeParse({ type: 'CAD::Plan::Grid', label: 'A', orientation: 'vertical', x: 10 }).success
    ).toBe(false);
    expect(
      WallSchema.safeParse({ type: 'CAD::Plan::Wall', x1: 0, y1: 0, x2: 10, y2: 0, x: 5 }).success
    ).toBe(false);
  });

  it('rejects invalid wall justifications', () => {
    expect(
      WallSchema.safeParse({
        type: 'CAD::Plan::Wall',
        x1: 0,
        y1: 0,
        x2: 10,
        y2: 0,
        justification: 'invalidMode',
      }).success
    ).toBe(false);
  });

  it('defaults PlanDocument scale to 1/4"=1\'-0" when omitted', () => {
    const parsed = PlanDocumentSchema.parse({
      type: 'CAD::Plan',
      version: '1.0',
      geometry: [],
    });
    expect(parsed.scale).toBe('1/4"=1\'-0"');
  });

  it('validates numeric and expression hatchScale on Wall and WallLayer', () => {
    const doc = validatePlanDocument({
      type: 'CAD::Plan',
      version: '1.0',
      wallTypes: {
        foundation: {
          defaultRole: 'exterior',
          layers: [
            { name: 'Earth Backfill', role: 'finishExterior', thickness: 4, hatch: 'Earth', hatchScale: 1.5 },
            { name: 'Concrete', role: 'core', thickness: 8, hatch: 'Concrete', hatchScale: '{parameters.scale}' },
          ],
        },
      },
      geometry: [
        {
          type: 'CAD::Plan::Wall',
          componentId: 'w_earth',
          x1: 0,
          y1: 0,
          x2: 120,
          y2: 0,
          hatch: 'Earth',
          hatchScale: 2,
        },
      ],
    });

    expect(doc.wallTypes?.foundation.layers[0].hatchScale).toBe(1.5);
    expect(doc.wallTypes?.foundation.layers[1].hatchScale).toBe('{parameters.scale}');
    expect((doc.geometry[0] as any).hatchScale).toBe(2);
  });

  it('allows inline CAD::Plan documents inside ViewportSchema.detail', () => {
    const vp = ViewportSchema.safeParse({
      detail: {
        type: 'CAD::Plan',
        version: '1.0',
        scale: '1/4"=1\'-0"',
        geometry: [],
      },
      x: 2,
      y: 2,
      scale: '1/4"=1\'-0"',
    });
    expect(vp.success).toBe(true);
  });
});

import { describe, it, expect } from 'vitest';
import type { PlanDocument } from '@aeckit/dac-schema';
import { solvePlanDocument, resolvePlanParameters } from '../index';

describe('CAD::Plan grid solving', () => {
  it('injects {grids.<label>} variables for walls and auto-spans grids across plan bounds', () => {
    const doc: PlanDocument = {
      type: 'CAD::Plan',
      version: '1.0',
      scale: '1/4"=1\'-0"',
      geometry: [
        { type: 'CAD::Plan::Grid', componentId: 'g_a', label: 'A', orientation: 'vertical', position: 0, bubbles: 'both' },
        { type: 'CAD::Plan::Grid', componentId: 'g_b', label: 'B', orientation: 'vertical', position: 240, bubbles: 'both' },
        { type: 'CAD::Plan::Grid', componentId: 'g_1', label: '1', orientation: 'horizontal', position: 0, bubbles: 'both' },
        { type: 'CAD::Plan::Grid', componentId: 'g_2', label: '2', orientation: 'horizontal', position: 180, bubbles: 'both' },
        {
          type: 'CAD::Plan::Wall',
          componentId: 'w_north',
          role: 'exterior',
          thickness: 6,
          x1: '{grids.A}',
          y1: '{grids.2}',
          x2: '{grids.B}',
          y2: '{grids.2}',
        },
        {
          type: 'CAD::Plan::Wall',
          componentId: 'w_east',
          role: 'exterior',
          thickness: 6,
          x1: '{grids.B}',
          y1: '{grids.2}',
          x2: '{grids.B}',
          y2: '{grids.1}',
        },
        {
          type: 'CAD::Plan::Wall',
          componentId: 'w_south',
          role: 'exterior',
          thickness: 6,
          x1: '{grids.B}',
          y1: '{grids.1}',
          x2: '{grids.A}',
          y2: '{grids.1}',
        },
        {
          type: 'CAD::Plan::Wall',
          componentId: 'w_west',
          role: 'exterior',
          thickness: 6,
          x1: '{grids.A}',
          y1: '{grids.1}',
          x2: '{grids.A}',
          y2: '{grids.2}',
        },
      ],
    };

    const resolvedParams = resolvePlanParameters(doc);
    expect(resolvedParams.grids).toEqual({ A: 0, B: 240, '1': 0, '2': 180 });

    const layout = solvePlanDocument(doc);
    expect(layout.scaleMultiplier).toBeCloseTo(0.25 / 12);

    const gridA = layout.groups.find((g) => g.componentId === 'g_a');
    expect(gridA).toBeDefined();
    expect(gridA!.componentType).toBe('Grid');
    const lineA = gridA!.shapes.find((s) => s.type === 'CAD::Shape::Line');
    expect(lineA).toBeDefined();
    // Auto-spanned from minY(0) - overhang(24) to maxY(180) + overhang(24)
    expect(lineA!.x1).toBe(0);
    expect(lineA!.y1).toBe(-24);
    expect(lineA!.y2).toBe(204);

    // Both start and end bubbles rendered (2 circles + 2 texts + 1 line = 5 shapes)
    expect(gridA!.shapes).toHaveLength(5);
  });

  it('emits diagnostic warnings on duplicate grid labels and respects bubbles="none"', () => {
    const doc: PlanDocument = {
      type: 'CAD::Plan',
      version: '1.0',
      scale: '1/4"=1\'-0"',
      geometry: [
        { type: 'CAD::Plan::Grid', componentId: 'g1', label: 'A', orientation: 'vertical', position: 0, bubbles: 'none' },
        { type: 'CAD::Plan::Grid', componentId: 'g2', label: 'A', orientation: 'vertical', position: 120, bubbles: 'start' },
      ],
    };

    const layout = solvePlanDocument(doc);
    const g1 = layout.groups.find((g) => g.componentId === 'g1')!;
    const g2 = layout.groups.find((g) => g.componentId === 'g2')!;
    expect(g1.shapes).toHaveLength(1); // line only
    expect(g2.shapes).toHaveLength(3); // line + 1 bubble + 1 label
    expect(g2.warnings?.some((w) => w.message.includes('Duplicate grid label'))).toBe(true);
  });
});

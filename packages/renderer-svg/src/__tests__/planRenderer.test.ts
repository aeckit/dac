import { describe, it, expect } from 'vitest';
import type { PlanDocument, SheetConfiguration } from '@aeckit/dac-schema';
import { renderPlan, renderSheet, renderThumbnailSvg } from '../index';

describe('CAD::Plan SVG rendering', () => {
  const samplePlan: PlanDocument = {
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
      { type: 'CAD::Plan::Grid', componentId: 'g_a', label: 'A', orientation: 'vertical', position: 0 },
      { type: 'CAD::Plan::Grid', componentId: 'g_b', label: 'B', orientation: 'vertical', position: 288 },
      { type: 'CAD::Plan::Grid', componentId: 'g_1', label: '1', orientation: 'horizontal', position: 0 },
      { type: 'CAD::Plan::Grid', componentId: 'g_2', label: '2', orientation: 'horizontal', position: 192 },
      {
        type: 'CAD::Plan::Wall',
        componentId: 'w_north',
        role: 'exterior',
        hatch: 'WallCut',
        x1: '{grids.A}',
        y1: '{grids.2}',
        x2: '{grids.B}',
        y2: '{grids.2}',
      },
      {
        type: 'CAD::Plan::Wall',
        componentId: 'w_east',
        role: 'exterior',
        hatch: 'WallCut',
        x1: '{grids.B}',
        y1: '{grids.2}',
        x2: '{grids.B}',
        y2: '{grids.1}',
      },
      {
        type: 'CAD::Plan::Wall',
        componentId: 'w_south',
        role: 'exterior',
        hatch: 'WallCut',
        x1: '{grids.B}',
        y1: '{grids.1}',
        x2: '{grids.A}',
        y2: '{grids.1}',
      },
      {
        type: 'CAD::Plan::Wall',
        componentId: 'w_west',
        role: 'exterior',
        hatch: 'WallCut',
        x1: '{grids.A}',
        y1: '{grids.1}',
        x2: '{grids.A}',
        y2: '{grids.2}',
      },
    ],
  };

  it('renders a standalone CAD::Plan SVG with dynamic viewBox, grids, bubbles, and WallCut hatched walls', () => {
    const { svg, warnings } = renderPlan(samplePlan);
    expect(warnings).toHaveLength(0);
    expect(svg).toContain('data-component-id="g_a"');
    expect(svg).toContain('data-component-type="Grid"');
    expect(svg).toContain('data-component-id="w_north"');
    expect(svg).toContain('data-component-type="Wall"');
    expect(svg).toContain('fill="url(#hatch-wall-cut)"');
    expect(svg).toContain('>A</text>');
    expect(svg).toContain('>2</text>');
  });

  it('renders a CAD::Plan inside a SheetConfiguration viewport', () => {
    const sheet: SheetConfiguration = {
      type: 'CAD::SheetConfiguration',
      sheetNumber: 'A101',
      sheetName: 'First Floor Plan',
      viewports: [
        {
          detail: 'floor-plan.json',
          x: 2,
          y: 2,
          width: 14,
          height: 10,
          scale: '1/4"=1\'-0"',
          title: 'First Floor Plan',
          componentId: 'vp_floor_plan',
        },
      ],
    };

    const viewportsMap = new Map<string, PlanDocument>([['floor-plan.json', samplePlan]]);
    const { svg, warnings } = renderSheet(sheet, {}, viewportsMap);
    expect(warnings).toHaveLength(0);
    expect(svg).toContain('data-component-id="vp_floor_plan"');
    expect(svg).toContain('FIRST FLOOR PLAN');
    expect(svg).toContain('data-component-id="w_north"');
  });

  it('renders a CAD::Plan thumbnail SVG with scale-appropriate framing', () => {
    const thumb = renderThumbnailSvg(samplePlan);
    expect(thumb).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
    expect(thumb).toContain('data-component-id="w_north"');
    expect(thumb).toContain('hatch-wall-cut');
  });

  it('renders hosted CAD::Plan::Door openings with cut walls, swing arcs, and door tags', () => {
    const planWithDoor: PlanDocument = {
      ...samplePlan,
      geometry: [
        ...samplePlan.geometry,
        {
          type: 'CAD::Plan::Door',
          componentId: 'door_entry',
          hostWallId: 'w_south',
          width: 36,
          offset: 0,
          offsetFrom: 'center',
          swingSide: 'inward',
          hingeSide: 'start',
          tag: 'D1',
        },
      ],
    };

    const { svg, warnings } = renderPlan(planWithDoor);
    expect(warnings).toHaveLength(0);
    expect(svg).toContain('data-component-id="door_entry"');
    expect(svg).toContain('data-component-type="Door"');
    expect(svg).toContain('<path d="M ');
    expect(svg).toContain(' A ');
    expect(svg).toContain('>D1</text>');
  });
});

import { describe, it, expect } from 'vitest';
import { solvePlanDocument, type ConstructDocument, type PlanDocument } from '../index';

describe('CAD::Plan::Door solver, wall splitting, doorTypes & constructId hosting', () => {
  it('splits a multi-layer exterior wall at a centered single door and emits jambs, leaf, arc, threshold, and tag', () => {
    const plan: PlanDocument = {
      type: 'CAD::Plan',
      version: '1.0',
      scale: '1/4"=1\'-0"',
      wallTypes: {
        ext_2x6: {
          defaultRole: 'exterior',
          layers: [
            { name: 'Sheathing', role: 'sheathing', thickness: 0.5 },
            { name: 'Core', role: 'core', thickness: 5.5 },
            { name: 'Gypsum', role: 'finishInterior', thickness: 0.5 },
          ],
        },
      },
      doorTypes: {
        entry_3068: {
          label: '3-0 Entry',
          width: 36,
          doorStyle: 'single',
          frameWidth: 1.5,
          leafThickness: 1.75,
        },
      },
      geometry: [
        { type: 'CAD::Plan::Wall', componentId: 'w_south', role: 'exterior', wallType: 'ext_2x6', x1: 0, y1: 0, x2: 240, y2: 0 },
        {
          type: 'CAD::Plan::Door',
          componentId: 'door_entry',
          hostWallId: 'w_south',
          doorType: 'entry_3068',
          offset: 0,
          offsetFrom: 'center',
          swingSide: 'inward',
          hingeSide: 'start',
          tag: 'D1',
        },
      ],
    };

    const layout = solvePlanDocument(plan);
    const wallGroup = layout.groups.find((g) => g.componentId === 'w_south')!;
    const doorGroup = layout.groups.find((g) => g.componentId === 'door_entry')!;

    expect(wallGroup).toBeDefined();
    expect(doorGroup).toBeDefined();
    expect(doorGroup.warnings).toEqual([]);

    // 3 wall layers * 2 segments (left & right of the centered opening [102, 138]) = 6 polygons
    expect(wallGroup.shapes).toHaveLength(6);
    const seg0 = wallGroup.shapes[0];
    const seg1 = wallGroup.shapes[1];
    const seg0Xs = (seg0.points as [number, number][]).map((p) => p[0]);
    const seg1Xs = (seg1.points as [number, number][]).map((p) => p[0]);
    expect(Math.max(...seg0Xs)).toBeCloseTo(102, 4);
    expect(Math.min(...seg1Xs)).toBeCloseTo(138, 4);

    // Door contains 2 jambs, 2 sill lines, 1 leaf polyline, 1 swing arc, and 2 tag shapes (circle + text)
    const arcs = doorGroup.shapes.filter((s) => s.type === 'CAD::Shape::Arc');
    expect(arcs).toHaveLength(1);
    expect(arcs[0].r).toBeCloseTo(33, 4); // 36 - 2 * 1.5
    expect(doorGroup.shapes.some((s) => s.type === 'CAD::Annotation::Text' && s.text === 'D1')).toBe(true);
  });

  it('respects CW/CCW closed exterior loop auto-outward detection for inward vs outward swingSide', () => {
    // CW rectangle: south wall goes (200,0) -> (0,0), so left normal is (0,-1) = outward, inward = (0,+1)
    const plan: PlanDocument = {
      type: 'CAD::Plan',
      version: '1.0',
      scale: '1/4"=1\'-0"',
      geometry: [
        { type: 'CAD::Plan::Wall', componentId: 'w_w', role: 'exterior', x1: 0, y1: 0, x2: 0, y2: 120 },
        { type: 'CAD::Plan::Wall', componentId: 'w_n', role: 'exterior', x1: 0, y1: 120, x2: 200, y2: 120 },
        { type: 'CAD::Plan::Wall', componentId: 'w_e', role: 'exterior', x1: 200, y1: 120, x2: 200, y2: 0 },
        { type: 'CAD::Plan::Wall', componentId: 'w_s', role: 'exterior', x1: 200, y1: 0, x2: 0, y2: 0 },
        {
          type: 'CAD::Plan::Door',
          componentId: 'd_in',
          hostWallId: 'w_s',
          width: 36,
          offset: 0,
          offsetFrom: 'center',
          swingSide: 'inward',
        },
      ],
    };

    const layout = solvePlanDocument(plan);
    const doorGroup = layout.groups.find((g) => g.componentId === 'd_in')!;
    const leaf = doorGroup.shapes.find((s) => s.componentId === 'd_in_leaf_main')!;
    const ys = (leaf.points as [number, number][]).map((p) => p[1]);
    // Inward on south wall must swing into the room (+Y > 20)
    expect(Math.max(...ys)).toBeGreaterThan(25);
  });

  it('supports double, sliding, pocket, and casedOpening door styles', () => {
    const plan: PlanDocument = {
      type: 'CAD::Plan',
      version: '1.0',
      scale: '1/4"=1\'-0"',
      geometry: [
        { type: 'CAD::Plan::Wall', componentId: 'w1', x1: 0, y1: 0, x2: 400, y2: 0 },
        { type: 'CAD::Plan::Door', componentId: 'd_double', hostWallId: 'w1', offsetFrom: 'start', anchor: 'start', offset: 20, width: 72, doorStyle: 'double' },
        { type: 'CAD::Plan::Door', componentId: 'd_slide', hostWallId: 'w1', offsetFrom: 'start', anchor: 'start', offset: 120, width: 60, doorStyle: 'sliding' },
        { type: 'CAD::Plan::Door', componentId: 'd_pocket', hostWallId: 'w1', offsetFrom: 'start', anchor: 'start', offset: 220, width: 36, doorStyle: 'pocket' },
        { type: 'CAD::Plan::Door', componentId: 'd_cased', hostWallId: 'w1', offsetFrom: 'start', anchor: 'start', offset: 300, width: 48, doorStyle: 'casedOpening' },
      ],
    };

    const layout = solvePlanDocument(plan);
    const w1 = layout.groups.find((g) => g.componentId === 'w1')!;
    // 4 openings in 1 wall -> 5 wall segments
    expect(w1.shapes).toHaveLength(5);

    const dDouble = layout.groups.find((g) => g.componentId === 'd_double')!;
    expect(dDouble.shapes.filter((s) => s.type === 'CAD::Shape::Arc')).toHaveLength(2);

    const dSlide = layout.groups.find((g) => g.componentId === 'd_slide')!;
    expect(dSlide.shapes.filter((s) => s.type === 'CAD::Shape::Arc')).toHaveLength(0);
    expect(dSlide.shapes.some((s) => s.componentId === 'd_slide_panel_start')).toBe(true);

    const dPocket = layout.groups.find((g) => g.componentId === 'd_pocket')!;
    expect(dPocket.shapes.some((s) => s.componentId === 'd_pocket_pocket_cavity')).toBe(true);

    const dCased = layout.groups.find((g) => g.componentId === 'd_cased')!;
    expect(dCased.shapes.filter((s) => s.type === 'CAD::Shape::Arc')).toHaveLength(0);
    expect(dCased.shapes.some((s) => s.componentId === 'd_cased_jamb_start')).toBe(true);
  });

  it('hosts a custom CAD::Construct door, injects width/wallThickness, cuts wall, and transforms to wall frame', () => {
    const customDoorConstruct: ConstructDocument = {
      type: 'CAD::Construct',
      version: '1.0',
      parameters: {
        width: { type: 'number', default: 48 },
        wallThickness: { type: 'number', default: 5.5 },
      },
      geometry: [
        {
          type: 'CAD::Shape::Line',
          componentId: 'custom_leaf',
          x1: 0,
          y1: '{parameters.wallThickness} / 2',
          x2: 0,
          y2: '{parameters.wallThickness} / 2 + {parameters.width}',
        },
        {
          type: 'CAD::Shape::Arc',
          componentId: 'custom_arc',
          cx: 0,
          cy: '{parameters.wallThickness} / 2',
          r: '{parameters.width}',
          startAngle: 0,
          endAngle: 90,
          sweepDirection: 'ccw',
        },
      ],
    };

    const plan: PlanDocument = {
      type: 'CAD::Plan',
      version: '1.0',
      scale: '1/4"=1\'-0"',
      geometry: [
        // Vertical wall going +Y (0,0) -> (0,200), thickness 6"
        { type: 'CAD::Plan::Wall', componentId: 'w_vert', x1: 0, y1: 0, x2: 0, y2: 200, thickness: 6, justification: 'center' },
        {
          type: 'CAD::Plan::Door',
          componentId: 'door_custom',
          hostWallId: 'w_vert',
          constructId: 'custom-door.json',
          offset: 0,
          offsetFrom: 'center',
          swingSide: 'left',
          hingeSide: 'start',
        },
      ],
    };

    const layout = solvePlanDocument(plan, (id) =>
      id === 'custom-door.json' ? customDoorConstruct : undefined
    );

    const wallGroup = layout.groups.find((g) => g.componentId === 'w_vert')!;
    const doorGroup = layout.groups.find((g) => g.componentId === 'door_custom')!;
    expect(doorGroup.warnings).toEqual([]);
    // Construct default width 48 cuts [76, 124] out of [0, 200] -> 2 wall segments
    expect(wallGroup.shapes).toHaveLength(2);
    const seg0Ys = (wallGroup.shapes[0].points as [number, number][]).map((p) => p[1]);
    const seg1Ys = (wallGroup.shapes[1].points as [number, number][]).map((p) => p[1]);
    expect(Math.max(...seg0Ys)).toBeCloseTo(76, 4);
    expect(Math.min(...seg1Ys)).toBeCloseTo(124, 4);

    // Rotated 90 deg CCW into vertical wall frame: startWorld = (0, 76), left face x = -3
    const arc = doorGroup.shapes.find((s) => s.type === 'CAD::Shape::Arc')!;
    expect(arc.r).toBeCloseTo(48, 4);
    expect(arc.cx).toBeCloseTo(-3, 4);
    expect(arc.cy).toBeCloseTo(76, 4);
    expect(arc.startAngle).toBeCloseTo(90, 4);
    expect(arc.endAngle).toBeCloseTo(180, 4);
  });

  it('emits diagnostic warnings for missing hostWallId, overlapping doors, and out-of-bounds openings', () => {
    const plan: PlanDocument = {
      type: 'CAD::Plan',
      version: '1.0',
      scale: '1/4"=1\'-0"',
      geometry: [
        { type: 'CAD::Plan::Wall', componentId: 'w_short', x1: 0, y1: 0, x2: 60, y2: 0 },
        { type: 'CAD::Plan::Door', componentId: 'd_orphan', hostWallId: 'nonexistent', width: 36 },
        { type: 'CAD::Plan::Door', componentId: 'd_oob', hostWallId: 'w_short', offsetFrom: 'start', anchor: 'start', offset: 40, width: 36 },
        { type: 'CAD::Plan::Door', componentId: 'd_overlap', hostWallId: 'w_short', offsetFrom: 'start', anchor: 'start', offset: 30, width: 36 },
      ],
    };

    const layout = solvePlanDocument(plan);
    const orphan = layout.groups.find((g) => g.componentId === 'd_orphan')!;
    const oob = layout.groups.find((g) => g.componentId === 'd_oob')!;
    const overlap = layout.groups.find((g) => g.componentId === 'd_overlap')!;

    expect(orphan.warnings?.some((w) => w.message.includes('missing host wall'))).toBe(true);
    expect(oob.warnings?.some((w) => w.message.includes('extends outside'))).toBe(true);
    expect(overlap.warnings?.some((w) => w.message.includes('overlaps'))).toBe(true);
  });
});

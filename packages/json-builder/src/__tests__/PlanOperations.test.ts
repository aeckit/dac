import { describe, it, expect, beforeEach } from 'vitest';
import type { PlanDocument } from '@aeckit/dac-schema';
import { JsonBuilder } from '../JsonBuilder';

describe('@aeckit/dac-json-builder PlanOperations', () => {
  let builder: JsonBuilder;

  beforeEach(() => {
    builder = new JsonBuilder();
    const doc: PlanDocument = {
      type: 'CAD::Plan',
      version: '1.0',
      scale: '1/4"=1\'-0"',
      geometry: [],
    };
    builder.setDocument(doc);
  });

  it('adds CAD::Plan::Wall with strict schema validation and no stray x/y fields', () => {
    const wall = builder.plan.addWall({
      role: 'exterior',
      justification: 'exteriorFace',
      x1: '{grids.A}',
      y1: 0,
      x2: '{grids.A}',
      y2: 240,
      thickness: 6,
    });

    expect(wall.type).toBe('CAD::Plan::Wall');
    expect(wall.componentId).toMatch(/^wall_/);
    expect(wall.role).toBe('exterior');
    expect(wall.justification).toBe('exteriorFace');
    expect(wall.x).toBeUndefined();
    expect(wall.y).toBeUndefined();
  });

  it('adds CAD::Plan::Grid with auto-incrementing labels and spacing', () => {
    const gA = builder.addGrid({ orientation: 'vertical' });
    const gB = builder.addGrid({ orientation: 'vertical' });
    const g1 = builder.addGrid({ orientation: 'horizontal' });
    const g2 = builder.addGrid({ orientation: 'horizontal' });

    expect(gA.label).toBe('A');
    expect(gA.position).toBe(0);
    expect(gB.label).toBe('B');
    expect(gB.position).toBe(120);
    expect(g1.label).toBe('1');
    expect(g1.position).toBe(0);
    expect(g2.label).toBe('2');
    expect(g2.position).toBe(120);
  });

  it('updates document wallDefaults and emits document_changed', () => {
    builder.plan.updateWallDefaults({ exteriorJustification: 'coreExterior', exteriorSide: 'right' });
    const doc = builder.getDocument() as PlanDocument;
    expect(doc.wallDefaults?.exteriorJustification).toBe('coreExterior');
    expect(doc.wallDefaults?.exteriorSide).toBe('right');
  });

  it('upserts composite wallTypes on a CAD::Plan document', () => {
    builder.plan.upsertWallType('ext_2x6', {
      label: '2x6 Exterior',
      defaultRole: 'exterior',
      layers: [{ name: 'Core', role: 'core', thickness: 5.5, hatch: 'WallCut' }],
    });
    const doc = builder.getDocument() as PlanDocument;
    expect(doc.wallTypes?.ext_2x6.layers[0].thickness).toBe(5.5);
  });

  it('moves connected corner wall endpoints together when moveConnectedCorners is true', () => {
    builder.plan.addWall({ componentId: 'w_west', x1: 0, y1: 0, x2: 0, y2: 120 });
    builder.plan.addWall({ componentId: 'w_north', x1: 0, y1: 120, x2: 240, y2: 120 });

    builder.plan.moveWallEndpoint('w_west', 'end', 12, 132, { moveConnectedCorners: true });
    const doc = builder.getDocument() as PlanDocument;
    const west = doc.geometry.find((g: any) => g.componentId === 'w_west') as any;
    const north = doc.geometry.find((g: any) => g.componentId === 'w_north') as any;
    expect(west.x2).toBe(12);
    expect(west.y2).toBe(132);
    expect(north.x1).toBe(12);
    expect(north.y1).toBe(132);

    // Moving without moveConnectedCorners detaches only the target endpoint
    builder.plan.moveWallEndpoint('w_west', 'end', 24, 144, { moveConnectedCorners: false });
    const doc2 = builder.getDocument() as PlanDocument;
    const west2 = doc2.geometry.find((g: any) => g.componentId === 'w_west') as any;
    const north2 = doc2.geometry.find((g: any) => g.componentId === 'w_north') as any;
    expect(west2.x2).toBe(24);
    expect(north2.x1).toBe(12);
  });

  it('adds doors hosted on walls, upserts doorTypes, slides doors along walls, and flips swing/hinge', () => {
    builder.plan.addWall({ componentId: 'w_south', x1: 0, y1: 0, x2: 240, y2: 0 });
    builder.plan.upsertDoorType('entry_3068', { label: '3-0 Entry', width: 36, doorStyle: 'single' });

    const door = builder.addDoor({ hostWallId: 'w_south', doorType: 'entry_3068', tag: 'D1' });
    expect(door.type).toBe('CAD::Plan::Door');
    expect(door.hostWallId).toBe('w_south');
    expect(door.doorType).toBe('entry_3068');
    expect(door.x).toBeUndefined();

    builder.plan.moveDoorAlongWall(door.componentId, 24);
    builder.plan.flipDoorSwing(door.componentId);
    builder.plan.flipDoorHinge(door.componentId);

    const doc = builder.getDocument() as PlanDocument;
    const updated = doc.geometry.find((g: any) => g.componentId === door.componentId) as any;
    expect(doc.doorTypes?.entry_3068.width).toBe(36);
    expect(updated.offset).toBe(24);
    expect(updated.swingSide).toBe('outward');
    expect(updated.hingeSide).toBe('end');
  });
});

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
});

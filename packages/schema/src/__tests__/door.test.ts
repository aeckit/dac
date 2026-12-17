import { describe, it, expect } from 'vitest';
import {
  DoorSchema,
  DoorTypeSchema,
  PlanDocumentSchema,
  GeometryPrimitiveSchema,
} from '../index';

describe('CAD::Plan::Door & DoorTypeSchema', () => {
  it('parses CAD::Plan::Door and Door alias with sensible defaults', () => {
    const parsed = DoorSchema.parse({
      type: 'CAD::Plan::Door',
      hostWallId: 'wall_south',
    });
    expect(parsed.hostWallId).toBe('wall_south');
    expect(parsed.offset).toBe(0);
    expect(parsed.offsetFrom).toBe('center');
    expect(parsed.anchor).toBe('center');
    expect(parsed.swingSide).toBe('inward');
    expect(parsed.hingeSide).toBe('start');

    const alias = GeometryPrimitiveSchema.parse({
      type: 'Door',
      componentId: 'door_1',
      hostWallId: 'wall_north',
      width: '{parameters.entryWidth}',
      doorStyle: 'double',
      constructId: 'french-door.json',
      parameterOverrides: { sidelights: 2 },
    });
    expect(alias.type).toBe('Door');
    expect((alias as any).constructId).toBe('french-door.json');
  });

  it('rejects unknown fields on DoorSchema and DoorTypeSchema', () => {
    expect(
      DoorSchema.safeParse({
        type: 'CAD::Plan::Door',
        hostWallId: 'wall_1',
        unknownProp: 123,
      }).success
    ).toBe(false);

    expect(
      DoorTypeSchema.safeParse({
        width: 36,
        unknownProp: true,
      }).success
    ).toBe(false);
  });

  it('validates PlanDocument with doorTypes and hosted doors', () => {
    const plan = PlanDocumentSchema.parse({
      type: 'CAD::Plan',
      version: '1.0',
      doorTypes: {
        entry_3068: {
          label: '3-0 x 6-8 Entry Door',
          width: 36,
          doorStyle: 'single',
          frameWidth: 2,
          leafThickness: 1.75,
        },
        double_6068: {
          width: 72,
          doorStyle: 'double',
        },
      },
      geometry: [
        {
          type: 'CAD::Plan::Wall',
          componentId: 'wall_south',
          x1: 0,
          y1: 0,
          x2: 240,
          y2: 0,
        },
        {
          type: 'CAD::Plan::Door',
          componentId: 'door_entry',
          hostWallId: 'wall_south',
          doorType: 'entry_3068',
          offset: 0,
          offsetFrom: 'center',
          tag: 'D1',
        },
      ],
    });

    expect(plan.doorTypes?.entry_3068.width).toBe(36);
    expect(plan.geometry).toHaveLength(2);
  });
});

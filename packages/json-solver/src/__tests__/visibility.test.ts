import { describe, it, expect } from 'vitest';
import type { ConstructDocument, DetailDocument, PlanDocument } from '../types';
import {
  isShapeVisible,
  solveDetailDocument,
  solvePlanDocument,
  resolvePlanParameters,
  computeBoundingBox,
} from '../index';

describe('@aeckit/dac-json-solver visibility handling', () => {
  it('evaluates boolean, numeric, string, and parametric expression visibility consistently', () => {
    expect(isShapeVisible({})).toBe(true);
    expect(isShapeVisible({ visible: undefined })).toBe(true);
    expect(isShapeVisible({ visible: '' })).toBe(true);
    expect(isShapeVisible({ visible: true })).toBe(true);
    expect(isShapeVisible({ visible: false })).toBe(false);
    expect(isShapeVisible({ visible: 'false' })).toBe(false);
    expect(isShapeVisible({ visible: 'False' })).toBe(false);
    expect(isShapeVisible({ visible: 0 })).toBe(false);
    expect(isShapeVisible({ visible: '0' })).toBe(false);
    expect(isShapeVisible({ visible: 1 })).toBe(true);
    expect(isShapeVisible({ visible: '{parameters.show}' }, { show: false })).toBe(false);
    expect(isShapeVisible({ visible: '{parameters.show}' }, { show: true })).toBe(true);
    expect(isShapeVisible({ visible: '{index} > 0' }, { index: 0 })).toBe(false);
    expect(isShapeVisible({ visible: '{index} > 0' }, { index: 1 })).toBe(true);
  });

  it('solves hidden standard shapes, ConstructReferences, and Arrays while marking visible: false', () => {
    const boltConstruct: ConstructDocument = {
      type: 'CAD::Construct',
      version: '1.0',
      parameters: {
        showWasher: { type: 'boolean', default: false },
      },
      geometry: [
        { type: 'CAD::Shape::Circle', componentId: 'shaft', cx: 0, cy: 0, r: 0.5 },
        {
          type: 'CAD::Shape::Circle',
          componentId: 'washer',
          cx: 0,
          cy: 0,
          r: 1.0,
          visible: '{parameters.showWasher}',
        },
      ],
    };

    const doc: DetailDocument = {
      type: 'CAD::Detail',
      version: '1.0',
      scale: '1:1',
      parameters: {
        showHiddenBox: { type: 'boolean', default: false },
      },
      geometry: [
        {
          type: 'CAD::Shape::Rectangle',
          componentId: 'visible_box',
          x: 0,
          y: 0,
          width: 4,
          height: 4,
        },
        {
          type: 'CAD::Shape::Rectangle',
          componentId: 'hidden_box',
          x: 100,
          y: 0,
          width: 4,
          height: 4,
          visible: '{parameters.showHiddenBox}',
        },
        {
          type: 'ConstructReference',
          componentId: 'hidden_ref',
          constructId: 'bolt',
          x: 10,
          y: 0,
          visible: false,
        },
        {
          type: 'ConstructReference',
          componentId: 'partial_ref',
          constructId: 'bolt',
          x: 20,
          y: 0,
        },
        {
          type: 'CAD::Array::Linear',
          componentId: 'hidden_arr',
          count: 2,
          dx: 2,
          dy: 0,
          visible: false,
          items: [{ type: 'CAD::Shape::Circle', cx: 0, cy: 0, r: 0.5 }],
        },
        {
          type: 'CAD::Array::Linear',
          componentId: 'indexed_arr',
          count: 2,
          dx: 2,
          dy: 0,
          items: [{ type: 'CAD::Shape::Circle', cx: 0, cy: 0, r: 0.5, visible: '{index} > 0' }],
        },
      ],
    };

    const layout = solveDetailDocument(doc, 24, 18, (id) => (id === 'bolt' ? boltConstruct : undefined));

    const visibleBox = layout.groups.find((g) => g.componentId === 'visible_box')!;
    expect(visibleBox.visible).toBeUndefined();
    expect(visibleBox.shapes).toHaveLength(1);

    const hiddenBox = layout.groups.find((g) => g.componentId === 'hidden_box')!;
    expect(hiddenBox.visible).toBe(false);
    expect(hiddenBox.shapes).toHaveLength(1);
    expect(hiddenBox.shapes[0].visible).toBe(false);

    const hiddenRef = layout.groups.find((g) => g.componentId === 'hidden_ref')!;
    expect(hiddenRef.visible).toBe(false);
    expect(hiddenRef.shapes).toHaveLength(2);
    expect(hiddenRef.shapes.every((s) => s.visible === false)).toBe(true);

    const partialRef = layout.groups.find((g) => g.componentId === 'partial_ref')!;
    expect(partialRef.visible).toBeUndefined();
    expect(partialRef.shapes).toHaveLength(2);
    expect(partialRef.shapes.find((s) => s.componentId === 'partial_ref_shaft')!.visible).toBeUndefined();
    expect(partialRef.shapes.find((s) => s.componentId === 'partial_ref_washer')!.visible).toBe(false);

    const hiddenArr = layout.groups.find((g) => g.componentId === 'hidden_arr')!;
    expect(hiddenArr.visible).toBe(false);
    expect(hiddenArr.shapes).toHaveLength(2);
    expect(hiddenArr.shapes.every((s) => s.visible === false)).toBe(true);

    const indexedArr = layout.groups.find((g) => g.componentId === 'indexed_arr')!;
    expect(indexedArr.visible).toBeUndefined();
    expect(indexedArr.shapes).toHaveLength(2);
    expect(indexedArr.shapes[0].visible).toBe(false);
    expect(indexedArr.shapes[1].visible).toBe(true);

    // Bounding box includes hidden by default, and excludes hidden when includeHidden: false
    const allBounds = computeBoundingBox(layout.groups);
    expect(allBounds.maxX).toBe(104);

    const visibleOnlyBounds = computeBoundingBox(layout.groups, { includeHidden: false });
    expect(visibleOnlyBounds.maxX).toBeCloseTo(20.5); // partial_ref shaft at x=20, r=0.5 (washer r=1 is hidden)
  });

  it('keeps hidden CAD::Plan Grids, Walls, and Doors functional while marking them visible: false', () => {
    const planDoc: PlanDocument = {
      type: 'CAD::Plan',
      version: '1.0',
      scale: '1/4"=1\'-0"',
      geometry: [
        {
          type: 'CAD::Plan::Grid',
          componentId: 'g_a',
          label: 'A',
          orientation: 'vertical',
          position: 24,
          visible: false,
        },
        {
          type: 'CAD::Plan::Wall',
          componentId: 'w_1',
          role: 'exterior',
          thickness: 6,
          x1: '{grids.A}',
          y1: 0,
          x2: 144,
          y2: 0,
          visible: false,
        },
        {
          type: 'CAD::Plan::Door',
          componentId: 'd_1',
          hostWallId: 'w_1',
          offset: 0,
          offsetFrom: 'center',
          anchor: 'center',
          width: 36,
          swingSide: 'inward',
          hingeSide: 'start',
          visible: false,
        },
      ],
    };

    // Hidden grid still populates {grids.A}
    const planParams = resolvePlanParameters(planDoc);
    expect(planParams.grids).toEqual({ A: 24 });

    const layout = solvePlanDocument(planDoc);
    const gridGroup = layout.groups.find((g) => g.componentId === 'g_a')!;
    const wallGroup = layout.groups.find((g) => g.componentId === 'w_1')!;
    const doorGroup = layout.groups.find((g) => g.componentId === 'd_1')!;

    expect(gridGroup.visible).toBe(false);
    expect(gridGroup.shapes.length).toBeGreaterThan(0);
    expect(gridGroup.shapes.every((s) => s.visible === false)).toBe(true);

    expect(wallGroup.visible).toBe(false);
    expect(wallGroup.shapes.length).toBeGreaterThan(0);
    expect(wallGroup.shapes.every((s) => s.visible === false)).toBe(true);

    expect(doorGroup.visible).toBe(false);
    expect(doorGroup.shapes.length).toBeGreaterThan(0);
    expect(doorGroup.shapes.every((s) => s.visible === false)).toBe(true);
  });
});

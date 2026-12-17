import { describe, it, expect } from 'vitest';
import { createComponent } from 'solid-js';
import { render } from '@solidjs/web';
import { DacProvider, DacCanvas, DacInspector, DacToolbar, useDac } from '../index';
import {
  supportsEightWayResize,
  isWallGizmoType,
  isGridGizmoType,
  isDoorGizmoType,
} from '../utils/gizmoCapabilities';

const flush = () => new Promise((r) => setTimeout(r, 30));

describe('@aeckit/dac-solid CAD::Plan UI integration', () => {
  const samplePlanDoc = {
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
      { type: 'CAD::Plan::Grid', componentId: 'g_a', label: 'A', orientation: 'vertical', position: 12 },
      {
        type: 'CAD::Plan::Wall',
        componentId: 'w_north',
        role: 'exterior',
        thickness: 6,
        x1: '{grids.A}',
        y1: 120,
        x2: 240,
        y2: 120,
      },
    ],
  };

  it('excludes Wall, Grid, and Door from 8-way resize and identifies their gizmo types', () => {
    expect(supportsEightWayResize('CAD::Plan::Wall')).toBe(false);
    expect(supportsEightWayResize('Wall')).toBe(false);
    expect(supportsEightWayResize('CAD::Plan::Grid')).toBe(false);
    expect(supportsEightWayResize('CAD::Plan::Door')).toBe(false);
    expect(supportsEightWayResize('Door')).toBe(false);
    expect(isWallGizmoType('CAD::Plan::Wall')).toBe(true);
    expect(isGridGizmoType('CAD::Plan::Grid')).toBe(true);
    expect(isDoorGizmoType('CAD::Plan::Door')).toBe(true);
  });

  it('renders CAD::Plan in DacCanvas with grids and walls and shows PlanDefaultsInspector', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    let dacApi: ReturnType<typeof useDac> | null = null;
    function Harness() {
      dacApi = useDac();
      return [
        createComponent(DacCanvas, {}),
        createComponent(DacInspector, {}),
        createComponent(DacToolbar, {}),
      ];
    }

    const dispose = render(
      () => createComponent(DacProvider, { doc: samplePlanDoc, get children() { return createComponent(Harness, {}); } }),
      container
    );
    await flush();

    // Canvas rendered SVG containing both grid and wall groups
    expect(container.querySelector('[data-component-id="g_a"]')).not.toBeNull();
    expect(container.querySelector('[data-component-id="w_north"]')).not.toBeNull();

    // PlanDefaultsInspector is mounted and updates wallDefaults
    const extJustSelect = container.querySelector('[data-plan-default="exteriorJustification"]') as HTMLSelectElement | null;
    expect(extJustSelect).not.toBeNull();
    expect(extJustSelect!.value).toBe('exteriorFace');

    extJustSelect!.value = 'coreExterior';
    extJustSelect!.dispatchEvent(new Event('change', { bubbles: true }));
    await flush();
    expect(dacApi!.doc().wallDefaults.exteriorJustification).toBe('coreExterior');

    // Toolbar displays Wall, Grid & Door tools for CAD::Plan
    const addWallBtn = container.querySelector('[data-toolbar-action="add-wall"]') as HTMLButtonElement | null;
    const addGridBtn = container.querySelector('[data-toolbar-action="add-grid"]') as HTMLButtonElement | null;
    const addDoorBtn = container.querySelector('[data-toolbar-action="add-door"]') as HTMLButtonElement | null;
    expect(addWallBtn).not.toBeNull();
    expect(addGridBtn).not.toBeNull();
    expect(addDoorBtn).not.toBeNull();

    // Selecting wall resolves {grids.A} -> 12 in PropertyField and shows justification select
    dacApi!.selectShape('w_north');
    await flush();
    expect(container.textContent).toContain('↳ Resolved:');
    expect(container.textContent).toContain('12');
    expect(container.querySelector('[data-property-select="justification"]')).not.toBeNull();

    // Clicking Door toolbar button adds a door hosted on the selected wall and shows Door inspector controls
    addDoorBtn!.click();
    await flush();
    expect(container.querySelector('[data-property-select="hostWallId"]')).not.toBeNull();
    expect(container.querySelector('[data-property-select="swingSide"]')).not.toBeNull();
    const flipSwingBtn = container.querySelector('[data-inspector-action="flip-door-swing"]') as HTMLButtonElement | null;
    expect(flipSwingBtn).not.toBeNull();
    flipSwingBtn!.click();
    await flush();
    const addedDoor = dacApi!.doc().geometry.find((g: any) => g.type === 'CAD::Plan::Door');
    expect(addedDoor.hostWallId).toBe('w_north');
    expect(addedDoor.swingSide).toBe('outward');

    dispose();
    container.remove();
  });
});

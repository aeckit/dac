import { describe, it, expect } from 'vitest';
import { createComponent } from 'solid-js';
import { render } from '@solidjs/web';
import { PaperTheme } from '@aeckit/dac-renderer-svg';
import { DacProvider, DacCanvas, DacInspector, useDac } from '../index';

const flush = () => new Promise((r) => setTimeout(r, 30));

describe('@aeckit/dac-solid visibility and boolean toggle switches', () => {
  it('collapses Geometries list by default with count, shows subtle hidden badge without row toggles, and renders toggle switches for boolean properties', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    let dacApi: ReturnType<typeof useDac> | null = null;
    const doc = {
      type: 'CAD::Detail',
      version: '1.0',
      scale: '1:1',
      parameters: {
        showTrim: { label: 'Show Trim', type: 'boolean', default: true },
      },
      geometry: [
        {
          type: 'CAD::Shape::Rectangle',
          componentId: 'box_1',
          x: 0,
          y: 0,
          width: 4,
          height: 4,
        },
        {
          type: 'CAD::Shape::Polyline',
          componentId: 'poly_1',
          points: [[0, 0], [4, 0], [4, 4]],
        },
        {
          type: 'CAD::Shape::Rectangle',
          componentId: 'expr_box',
          x: 6,
          y: 0,
          width: 2,
          height: 2,
          visible: '{parameters.showTrim}',
        },
      ],
    };

    function Harness() {
      dacApi = useDac();
      return [
        createComponent(DacCanvas, {}),
        createComponent(DacInspector, {}),
      ];
    }

    const dispose = render(
      () =>
        createComponent(DacProvider, {
          doc,
          canvasTheme: PaperTheme,
          get children() {
            return createComponent(Harness, {});
          },
        }),
      container
    );
    await flush();

    // Document-level boolean parameter renders as a toggle switch (not raw checkbox)
    const paramToggle = container.querySelector('[data-toggle="showTrim"]') as HTMLButtonElement | null;
    expect(paramToggle).not.toBeNull();
    expect(paramToggle!.getAttribute('role')).toBe('switch');
    expect(paramToggle!.getAttribute('aria-checked')).toBe('true');

    // Geometries list is collapsed by default with count in header
    const geomHeaderBtn = container.querySelector('[data-geometries-toggle="true"]') as HTMLButtonElement | null;
    expect(geomHeaderBtn).not.toBeNull();
    expect(geomHeaderBtn!.textContent).toContain('Geometries (3)');
    expect(geomHeaderBtn!.getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('[data-geometry-item="box_1"]')).toBeNull();

    // Expand Geometries list -> shows geometry cards with no row toggles
    geomHeaderBtn!.click();
    await flush();
    expect(geomHeaderBtn!.getAttribute('aria-expanded')).toBe('true');
    const boxListCard = container.querySelector('[data-geometry-item="box_1"]') as HTMLElement | null;
    expect(boxListCard).not.toBeNull();
    expect(boxListCard!.querySelector('[role="switch"]')).toBeNull();
    expect(boxListCard!.querySelector('[data-hidden-badge="true"]')).toBeNull();

    // Select box_1 -> visible property renders as a toggle switch defaulting to true
    dacApi!.selectShape('box_1');
    await flush();
    const propVisibleToggle = container.querySelector('[data-toggle="visible"]') as HTMLButtonElement | null;
    expect(propVisibleToggle).not.toBeNull();
    expect(propVisibleToggle!.getAttribute('role')).toBe('switch');
    expect(propVisibleToggle!.getAttribute('aria-checked')).toBe('true');

    // Toggle visible off -> sets visible: false and renders hidden styling on canvas
    propVisibleToggle!.click();
    await flush();
    expect(dacApi!.doc().geometry[0].visible).toBe(false);
    expect(propVisibleToggle!.getAttribute('aria-checked')).toBe('false');
    const hiddenGroup = container.querySelector('[data-component-id="box_1"]');
    expect(hiddenGroup).not.toBeNull();
    expect(hiddenGroup!.classList.contains('cad-hidden-geometry')).toBe(true);
    expect(hiddenGroup!.classList.contains('interactive-component')).toBe(true);

    // Clear selection -> Geometries list is collapsed again; expanding shows subtle "hidden" badge on box_1
    dacApi!.clearSelection();
    await flush();
    const geomHeaderAfter = container.querySelector('[data-geometries-toggle="true"]') as HTMLButtonElement | null;
    expect(geomHeaderAfter!.getAttribute('aria-expanded')).toBe('false');
    geomHeaderAfter!.click();
    await flush();
    const hiddenBoxCard = container.querySelector('[data-geometry-item="box_1"]') as HTMLElement | null;
    expect(hiddenBoxCard!.getAttribute('data-visible')).toBe('false');
    expect(hiddenBoxCard!.querySelector('[data-hidden-badge="true"]')?.textContent).toBe('hidden');
    expect(hiddenBoxCard!.querySelector('[role="switch"]')).toBeNull();

    // Select poly_1 -> undefined boolean `closed` and `visible` both render as toggle switches
    dacApi!.selectShape('poly_1');
    await flush();
    const closedToggle = container.querySelector('[data-toggle="closed"]') as HTMLButtonElement | null;
    const polyVisibleToggle = container.querySelector('[data-toggle="visible"]') as HTMLButtonElement | null;
    expect(closedToggle).not.toBeNull();
    expect(closedToggle!.getAttribute('aria-checked')).toBe('false');
    expect(polyVisibleToggle).not.toBeNull();
    expect(polyVisibleToggle!.getAttribute('aria-checked')).toBe('true');

    closedToggle!.click();
    await flush();
    expect(dacApi!.doc().geometry[1].closed).toBe(true);

    // Select expr_box -> parametric expression stays editable as text input with resolved preview
    dacApi!.selectShape('expr_box');
    await flush();
    expect(container.querySelector('[data-toggle="visible"]')).toBeNull();
    expect(container.textContent).toContain('↳ Resolved:');
    expect(container.textContent).toContain('true');

    // Ensure no raw checkbox inputs remain in the inspector
    expect(container.querySelectorAll('input[type="checkbox"]').length).toBe(0);

    dispose();
    container.remove();
  });
});

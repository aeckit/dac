import { describe, it, expect } from 'vitest';
import {
  BlueprintTheme,
  PaperTheme,
  inlineSvgThemeVariables,
  parseSvgViewBox,
  prepareStandaloneSvg,
  renderDocument,
  resolveThemeInput,
} from '../index';

describe('@aeckit/dac-renderer-svg unified document renderer & standalone SVG helpers', () => {
  it('resolves theme string aliases and custom theme objects', () => {
    expect(resolveThemeInput('light')).toEqual(PaperTheme);
    expect(resolveThemeInput('paper')).toEqual(PaperTheme);
    expect(resolveThemeInput('dark')).toEqual(BlueprintTheme);
    expect(resolveThemeInput('blueprint')).toEqual(BlueprintTheme);
    expect(resolveThemeInput(undefined, BlueprintTheme)).toEqual(BlueprintTheme);

    const custom = { ...PaperTheme, background: '#123456' };
    expect(resolveThemeInput(custom)).toEqual(custom);
  });

  it('renders a CAD::Detail document with default sandbox vs auto-fitted viewBox', () => {
    const doc = {
      type: 'CAD::Detail',
      version: '1.0',
      scale: '1:1',
      geometry: [
        {
          type: 'CAD::Shape::Rectangle',
          componentId: 'footing',
          x: -10,
          y: -12,
          width: 30,
          height: 22,
        },
      ],
    };

    const sandbox = renderDocument(doc, { theme: 'light', fit: false });
    expect(sandbox.svg).toContain('viewBox="0 0 24 18"');
    expect(sandbox.svg).toContain('data-component-id="footing"');

    const fitted = renderDocument(doc, { theme: 'light', fit: true, isInteractive: false });
    const vb = parseSvgViewBox(fitted.svg);
    expect(vb).not.toBeNull();
    // Geometry spans 30x22 in 1:1 paper inches, so fitted viewBox must exceed 30x22
    expect(vb!.width).toBeGreaterThan(30);
    expect(vb!.height).toBeGreaterThan(22);
    expect(fitted.svg).not.toContain('class="interactive-component');
  });

  it('supports thumbnail mode and grid/origin toggles', () => {
    const doc = {
      type: 'CAD::Detail',
      version: '1.0',
      scale: '1:1',
      geometry: [
        {
          type: 'CAD::Shape::Rectangle',
          componentId: 'plate',
          x: 0,
          y: 0,
          width: 5.5,
          height: 1.5,
        },
      ],
    };

    const noChrome = renderDocument(doc, { theme: 'dark', fit: true, showGrid: false, showOrigin: false });
    expect(noChrome.svg).not.toContain('infinite-grid');
    expect(noChrome.svg).not.toContain('cad-origin-indicator');

    const thumb = renderDocument(doc, { theme: 'light', thumbnail: true });
    expect(thumb.svg).toContain('class="blueprint-bg"');
    expect(thumb.svg).not.toContain('infinite-grid');
    expect(thumb.svg).not.toContain('cad-origin-indicator');
  });

  it('renders CAD::SheetConfiguration and CAD::Project with nestedDocs', () => {
    const detailDoc = {
      type: 'CAD::Detail',
      version: '1.0',
      scale: '1:1',
      geometry: [
        { type: 'CAD::Shape::Rectangle', componentId: 'box', x: 0, y: 0, width: 4, height: 2 },
      ],
    };
    const sheetDoc = {
      type: 'CAD::SheetConfiguration',
      sheetNumber: 'A101',
      paperSize: 'ARCH D',
      viewports: [{ detail: 'box.json', x: 2, y: 2, width: 8, height: 6, scale: '1:1' }],
      geometry: [],
    };
    const projectDoc = {
      type: 'CAD::Project',
      sheets: ['sheet.json'],
    };

    const nestedDocs = new Map<string, any>([
      ['box.json', detailDoc],
      ['sheet.json', sheetDoc],
    ]);

    const sheetRes = renderDocument(sheetDoc, { nestedDocs, theme: 'light' });
    expect(sheetRes.svg).toContain('viewBox="0 0 36 24"');
    expect(sheetRes.svg).toContain('data-component-id="box"');

    // Without activeSheetId and fallbackToFirstSheet=false (UI default), shows prompt
    const projIdle = renderDocument(projectDoc, { nestedDocs });
    expect(projIdle.svg).toContain('Select a sheet to view');

    // With fallbackToFirstSheet=true (CLI default), renders first sheet
    const projAuto = renderDocument(projectDoc, { nestedDocs, fallbackToFirstSheet: true, theme: 'light' });
    expect(projAuto.svg).toContain('viewBox="0 0 36 24"');
    expect(projAuto.svg).toContain('data-component-id="box"');
  });

  it('inlines CSS theme variables and computes explicit pixel dimensions for standalone export', () => {
    const rawSvg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24" width="100%" height="100%">
        <defs>
          <marker id="arrow"><path d="M 0 2 L 10 5 L 0 8 z" class="dimension-arrow" fill="currentColor" /></marker>
        </defs>
        <rect class="blueprint-bg" fill="var(--cad-bg)" />
        <line stroke="var(--cad-dim-line, #000000)" />
        <style>.blueprint-bg { fill: var(--cad-bg); } .dimension-arrow { fill: currentColor; }</style>
      </svg>
    `;

    const inlined = inlineSvgThemeVariables(rawSvg, BlueprintTheme);
    expect(inlined).not.toContain('var(--cad-');
    expect(inlined).toContain(`fill="${BlueprintTheme.background}"`);
    expect(inlined).toContain(`stroke="${BlueprintTheme.dimensionLine}"`);
    expect(inlined).toContain(`fill="${BlueprintTheme.dimensionLine}"`);

    const prepared = prepareStandaloneSvg(rawSvg, PaperTheme, { width: 1200 });
    expect(prepared.width).toBe(1200);
    expect(prepared.height).toBe(800);
    expect(prepared.svg).toContain('width="1200" height="800"');
    expect(prepared.svg).not.toContain('width="100%"');
  });
});

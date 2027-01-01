import { describe, expect, it } from 'vitest';
import {
  addSheetToProject,
  addViewportToSheet,
  buildNestedDocsIndex,
  computeRelativePosixPath,
  createDetailDocument,
  createProjectDocument,
  createSheetDocument,
  removeViewportFromSheet,
} from '../composition';

describe('DaC composition utilities', () => {
  it('creates starter detail, sheet, and project documents', () => {
    const detail = createDetailDocument({ name: 'Spread Footing', scale: '3/4"=1\'-0"' });
    expect(detail.type).toBe('CAD::Detail');
    expect(detail.metadata?.title).toBe('Spread Footing');

    const sheet = createSheetDocument({
      sheetNumber: 'S1.1',
      sheetName: 'FOUNDATION PLAN',
      paperSize: 'ARCH D',
      titleBlockRef: './titleblocks/arch-d.json',
    });
    expect(sheet.type).toBe('CAD::SheetConfiguration');
    expect(sheet.viewports).toEqual([]);

    const proj = createProjectDocument({ projectName: 'Smith Residence' });
    const updatedProj = addSheetToProject(proj, './sheets/S1.1.json');
    const deduped = addSheetToProject(updatedProj, './sheets/S1.1.json');
    expect(deduped.sheets).toEqual(['./sheets/S1.1.json']);
  });

  it('auto-lays out multiple viewports without stacking at the same origin', () => {
    let sheet = createSheetDocument({
      sheetNumber: 'S2.1',
      sheetName: 'TYPICAL DETAILS',
      paperSize: 'ARCH D',
    });

    const first = addViewportToSheet(sheet, { detail: '../details/d1.json', width: 8, height: 6 });
    sheet = first.sheet;
    const second = addViewportToSheet(sheet, { detail: '../details/d2.json', width: 8, height: 6 });
    sheet = second.sheet;

    expect(sheet.viewports).toHaveLength(2);
    expect(first.viewport.detailNumber).toBe('1');
    expect(second.viewport.detailNumber).toBe('2');
    expect(second.viewport.x).toBeGreaterThan(first.viewport.x);

    const afterRemove = removeViewportFromSheet(sheet, first.viewport.componentId!);
    expect(afterRemove.viewports).toHaveLength(1);
    expect(afterRemove.viewports[0].detail).toBe('../details/d2.json');
  });

  it('computes relative POSIX paths and builds nestedDocs index', () => {
    expect(
      computeRelativePosixPath('drawings/sheets/S1.1.json', 'drawings/details/footing.json')
    ).toBe('../details/footing.json');

    const docs = new Map<string, any>([
      ['drawings/details/footing.json', { type: 'CAD::Detail', name: 'Footing' }],
      ['standards/titleblocks/arch-d.json', { type: 'CAD::TitleBlock', name: 'ARCH D' }],
    ]);

    const idx = buildNestedDocsIndex('drawings/sheets/S1.1.json', docs);
    expect(idx.get('../details/footing.json')?.name).toBe('Footing');
    expect(idx.get('footing.json')?.name).toBe('Footing');
    expect(idx.get('standards/titleblocks/arch-d.json')?.name).toBe('ARCH D');
  });
});

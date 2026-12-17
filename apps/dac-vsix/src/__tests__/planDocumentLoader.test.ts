import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type { ConstructResolverHost } from '../constructResolver';
import { parseAndLoadDacDocument } from '../documentLoader';

describe('dac-vsix CAD::Plan document loading', () => {
  let tmpRoot: string;

  beforeEach(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dac-vsix-plan-'));
  });

  afterEach(() => {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  });

  it('loads a SheetConfiguration referencing a CAD::Plan viewport', async () => {
    const planDoc = {
      type: 'CAD::Plan',
      version: '1.0',
      scale: '1/4"=1\'-0"',
      geometry: [
        { type: 'CAD::Plan::Grid', componentId: 'g_a', label: 'A', orientation: 'vertical', position: 0 },
        { type: 'CAD::Plan::Wall', componentId: 'w_1', role: 'exterior', thickness: 6, x1: '{grids.A}', y1: 0, x2: 120, y2: 0 },
      ],
    };

    const sheetDoc = {
      type: 'CAD::SheetConfiguration',
      sheetNumber: 'A101',
      sheetName: 'Floor Plan',
      viewports: [
        { detail: 'floor-plan.json', x: 2, y: 2, width: 16, height: 12, scale: '1/4"=1\'-0"' },
      ],
    };

    const planPath = path.join(tmpRoot, 'floor-plan.json');
    const sheetPath = path.join(tmpRoot, 'sheet.json');
    fs.writeFileSync(planPath, JSON.stringify(planDoc), 'utf8');
    fs.writeFileSync(sheetPath, JSON.stringify(sheetDoc), 'utf8');

    const host: ConstructResolverHost = {
      workspaceRoots: [tmpRoot],
      findFilesByBasename: async () => [],
    };

    const loaded = await parseAndLoadDacDocument(JSON.stringify(sheetDoc), sheetPath, host);
    expect(loaded).not.toBeNull();
    expect(loaded!.viewportsMap?.['floor-plan.json']?.type).toBe('CAD::Plan');
    expect(loaded!.viewportsMap?.['floor-plan.json']?.geometry).toHaveLength(2);
  });

  it('loads a CAD::Plan containing hosted doors and resolves door constructId dependencies', async () => {
    const customDoorConstruct = {
      type: 'CAD::Construct',
      version: '1.0',
      parameters: { width: { type: 'number', default: 42 } },
      geometry: [
        { type: 'CAD::Shape::Arc', componentId: 'swing', cx: 0, cy: 0, r: '{parameters.width}', startAngle: 0, endAngle: 90 },
      ],
    };

    const planDoc = {
      type: 'CAD::Plan',
      version: '1.0',
      scale: '1/4"=1\'-0"',
      doorTypes: {
        custom_entry: { width: 42, constructId: 'custom-door.json' },
      },
      geometry: [
        { type: 'CAD::Plan::Wall', componentId: 'w_1', role: 'exterior', thickness: 6, x1: 0, y1: 0, x2: 180, y2: 0 },
        { type: 'CAD::Plan::Door', componentId: 'd_1', hostWallId: 'w_1', doorType: 'custom_entry', tag: 'D1' },
      ],
    };

    const constructPath = path.join(tmpRoot, 'custom-door.json');
    const planPath = path.join(tmpRoot, 'floor-plan.json');
    fs.writeFileSync(constructPath, JSON.stringify(customDoorConstruct), 'utf8');
    fs.writeFileSync(planPath, JSON.stringify(planDoc), 'utf8');

    const host: ConstructResolverHost = {
      workspaceRoots: [tmpRoot],
    };

    const loaded = await parseAndLoadDacDocument(JSON.stringify(planDoc), planPath, host);
    expect(loaded).not.toBeNull();
    expect(loaded!.doc.type).toBe('CAD::Plan');
    expect(loaded!.constructsMap?.['custom-door.json']?.type).toBe('CAD::Construct');
  });
});

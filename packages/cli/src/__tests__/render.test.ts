import { describe, it, expect, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  renderFileToImage,
  resolveDefaultOutputPath,
  resolveOutputFormat,
} from '../commands/render';
import { loadWorkspaceDocs } from '../workspaceLoader';

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dac-cli-render-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('@aeckit/dac-cli render command', () => {
  it('resolves output format and default paths cleanly', () => {
    expect(resolveOutputFormat(undefined, undefined)).toBe('png');
    expect(resolveOutputFormat('out/preview.svg', undefined)).toBe('svg');
    expect(resolveOutputFormat('out/preview.png', undefined)).toBe('png');
    expect(resolveOutputFormat('out/preview.png', 'svg')).toBe('svg');
    expect(() => resolveOutputFormat(undefined, 'gif')).toThrow(/Unsupported format/);
    expect(resolveDefaultOutputPath('/tmp/detail.json', 'png')).toBe('/tmp/detail.png');
    expect(resolveDefaultOutputPath('/tmp/detail.json', 'svg')).toBe('/tmp/detail.svg');
  });

  it('renders a CAD::Detail JSON file to PNG and SVG', () => {
    const dir = createTempDir();
    const detailPath = path.join(dir, 'plate.json');
    fs.writeFileSync(
      detailPath,
      JSON.stringify({
        type: 'CAD::Detail',
        version: '1.0',
        scale: '1:1',
        geometry: [
          {
            componentId: 'plate',
            type: 'CAD::Shape::Rectangle',
            x: 0,
            y: 0,
            width: 5.5,
            height: 1.5,
            hatch: 'TimberCross',
          },
          {
            componentId: 'dim-width',
            type: 'CAD::Annotation::Dimension',
            x1: 0,
            y1: 0,
            x2: 5.5,
            y2: 0,
            offset: 20,
          },
        ],
      }),
      'utf-8'
    );

    const pngOut = path.join(dir, 'out', 'plate.png');
    const pngRes = renderFileToImage(detailPath, { output: pngOut, width: 800, theme: 'light' });
    expect(pngRes.format).toBe('png');
    expect(pngRes.width).toBe(800);
    expect(pngRes.height).toBeGreaterThan(0);
    expect(fs.existsSync(pngOut)).toBe(true);
    const pngBytes = fs.readFileSync(pngOut);
    expect(pngBytes.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);

    const svgOut = path.join(dir, 'out', 'plate.svg');
    const svgRes = renderFileToImage(detailPath, { output: svgOut, width: 800, theme: 'dark', thumbnail: true });
    expect(svgRes.format).toBe('svg');
    const svgContent = fs.readFileSync(svgOut, 'utf-8');
    expect(svgContent).toContain('<svg');
    expect(svgContent).toContain('width="800"');
    expect(svgContent).toContain('data-component-id="plate"');
    expect(svgContent).not.toContain('var(--cad-');
  });

  it('loads sibling workspace documents and constructs for sheet rendering', () => {
    const dir = createTempDir();
    const constructsDir = path.join(dir, 'constructs');
    fs.mkdirSync(constructsDir, { recursive: true });

    fs.writeFileSync(
      path.join(constructsDir, 'stud.json'),
      JSON.stringify({
        type: 'CAD::Construct',
        version: '1.0',
        geometry: [
          { componentId: 'stud-rect', type: 'CAD::Shape::Rectangle', x: 0, y: 0, width: 1.5, height: 3.5 },
        ],
      }),
      'utf-8'
    );

    fs.writeFileSync(
      path.join(dir, 'wall-detail.json'),
      JSON.stringify({
        type: 'CAD::Detail',
        version: '1.0',
        scale: '1:1',
        geometry: [
          { componentId: 'stud-ref', type: 'ConstructReference', constructId: 'stud.json', x: 0, y: 0 },
        ],
      }),
      'utf-8'
    );

    const sheetPath = path.join(dir, 'sheet.json');
    fs.writeFileSync(
      sheetPath,
      JSON.stringify({
        type: 'CAD::SheetConfiguration',
        sheetNumber: 'A101',
        paperSize: 'ARCH D',
        viewports: [{ detail: 'wall-detail.json', x: 2, y: 2, width: 10, height: 8, scale: '1:1' }],
        geometry: [],
      }),
      'utf-8'
    );

    const { nestedDocs, constructResolver } = loadWorkspaceDocs(sheetPath);
    expect(nestedDocs.has('wall-detail.json')).toBe(true);
    expect(constructResolver('stud.json')).toBeDefined();

    const svgOut = path.join(dir, 'sheet.svg');
    const res = renderFileToImage(sheetPath, { output: svgOut, theme: 'light', width: 900 });
    expect(res.width).toBe(900);
    expect(res.height).toBe(600); // ARCH D 36x24 => 3:2 aspect ratio
    const svg = fs.readFileSync(svgOut, 'utf-8');
    expect(svg).toContain('viewBox="0 0 36 24"');
    expect(svg).toContain('data-component-id="stud-ref"');
  });
});

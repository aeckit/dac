import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createComponent } from 'solid-js';
import { render } from '@solidjs/web';
import { BlueprintTheme, PaperTheme } from '@aeckit/dac-renderer-svg';
import type { DetailDocument } from '@aeckit/dac-schema';
import {
  DacProvider,
  useDac,
  exportDocumentToBlob,
  downloadDocument,
  rasterizeSvgToBlob,
  normalizeExportFilename,
  getExportMimeType,
  getExportExtension,
} from '../index';

const sampleDetail: DetailDocument = {
  type: 'CAD::Detail',
  version: '1.0',
  metadata: {
    id: 'monolithic-slab-edge',
    title: 'Monolithic Slab Edge',
    tags: [],
    notes: [],
  },
  scale: '1-1/2" = 1\'-0"',
  geometry: [
    {
      componentId: 'sheet_cell_bounds',
      type: 'CAD::Shape::Rectangle',
      x: -20,
      y: -28,
      width: 56,
      height: 50,
      visible: false,
    },
    {
      componentId: 'slab',
      type: 'CAD::Shape::Rectangle',
      x: 0,
      y: 0,
      width: 12,
      height: 4,
    },
    {
      componentId: 'sill_plate',
      type: 'CAD::Shape::Rectangle',
      x: 0,
      y: 4,
      width: 5.5,
      height: 1.5,
    },
  ],
};

function setupBrowserCanvasMocks() {
  const fillRectCalls: Array<{ fillStyle: string; x: number; y: number; w: number; h: number }> = [];
  const drawImageCalls: Array<{ width: number; height: number }> = [];
  const toBlobCalls: Array<{ mimeType?: string; quality?: number; width: number; height: number }> = [];
  const createdUrls: string[] = [];
  const revokedUrls: string[] = [];
  const anchorClicks: Array<{ download: string; href: string }> = [];

  let urlCounter = 0;
  const origCreateObjectURL = URL.createObjectURL;
  const origRevokeObjectURL = URL.revokeObjectURL;
  const origImage = globalThis.Image;
  const origCreateElement = document.createElement.bind(document);

  URL.createObjectURL = vi.fn((blob: Blob) => {
    const url = `blob:mock-${++urlCounter}-${blob.type}`;
    createdUrls.push(url);
    return url;
  });

  URL.revokeObjectURL = vi.fn((url: string) => {
    revokedUrls.push(url);
  });

  class MockImage {
    onload: (() => void) | null = null;
    onerror: ((err?: any) => void) | null = null;
    private _src = '';
    get src() {
      return this._src;
    }
    set src(val: string) {
      this._src = val;
      queueMicrotask(() => {
        if (val.includes('fail-image')) {
          this.onerror?.(new Error('Image load failed'));
        } else {
          this.onload?.();
        }
      });
    }
  }
  (globalThis as any).Image = MockImage;

  const createElementSpy = vi.spyOn(document, 'createElement').mockImplementation(((tagName: string, options?: any) => {
    const el = origCreateElement(tagName, options);
    if (tagName.toLowerCase() === 'canvas') {
      const canvasEl = el as HTMLCanvasElement;
      const mockCtx = {
        fillStyle: '',
        fillRect: (x: number, y: number, w: number, h: number) => {
          fillRectCalls.push({ fillStyle: mockCtx.fillStyle, x, y, w, h });
        },
        drawImage: (_img: any, _x: number, _y: number, width: number, height: number) => {
          drawImageCalls.push({ width, height });
        },
      };
      (canvasEl as any).getContext = vi.fn(() => mockCtx);
      (canvasEl as any).toBlob = vi.fn((cb: (b: Blob | null) => void, mimeType?: string, quality?: number) => {
        toBlobCalls.push({
          mimeType,
          quality,
          width: canvasEl.width,
          height: canvasEl.height,
        });
        cb(new Blob(['mock-raster-bytes'], { type: mimeType || 'image/png' }));
      });
    } else if (tagName.toLowerCase() === 'a') {
      const anchorEl = el as HTMLAnchorElement;
      anchorEl.click = vi.fn(() => {
        anchorClicks.push({ download: anchorEl.download, href: anchorEl.href });
      });
    }
    return el;
  }) as any);

  const restore = () => {
    URL.createObjectURL = origCreateObjectURL;
    URL.revokeObjectURL = origRevokeObjectURL;
    (globalThis as any).Image = origImage;
    createElementSpy.mockRestore();
  };

  return {
    fillRectCalls,
    drawImageCalls,
    toBlobCalls,
    createdUrls,
    revokedUrls,
    anchorClicks,
    restore,
  };
}

describe('@aeckit/dac-solid export utilities', () => {
  let mocks: ReturnType<typeof setupBrowserCanvasMocks>;

  beforeEach(() => {
    mocks = setupBrowserCanvasMocks();
  });

  afterEach(() => {
    mocks.restore();
  });

  it('normalizes filenames, MIME types, and extensions', () => {
    expect(getExportMimeType('svg')).toBe('image/svg+xml');
    expect(getExportMimeType('png')).toBe('image/png');
    expect(getExportMimeType('jpeg')).toBe('image/jpeg');

    expect(getExportExtension('svg')).toBe('svg');
    expect(getExportExtension('png')).toBe('png');
    expect(getExportExtension('jpeg')).toBe('jpg');

    expect(normalizeExportFilename('slab-edge', 'png')).toBe('slab-edge.png');
    expect(normalizeExportFilename('slab-edge.png', 'png')).toBe('slab-edge.png');
    expect(normalizeExportFilename('slab-edge', 'jpeg')).toBe('slab-edge.jpg');
    expect(normalizeExportFilename('slab-edge.jpg', 'jpeg')).toBe('slab-edge.jpg');
    expect(normalizeExportFilename('slab-edge.jpeg', 'jpeg')).toBe('slab-edge.jpeg');
    expect(normalizeExportFilename('slab-edge', 'svg')).toBe('slab-edge.svg');
    expect(normalizeExportFilename('', 'png')).toBe('drawing.png');
    expect(normalizeExportFilename(undefined, 'jpeg')).toBe('drawing.jpg');
  });

  it('exports standalone SVG with inlined theme colors, explicit dimensions, and no hidden/grid/origin', async () => {
    const result = await exportDocumentToBlob(sampleDetail, {
      format: 'svg',
      width: 1200,
      theme: PaperTheme,
    });

    expect(result.format).toBe('svg');
    expect(result.mimeType).toBe('image/svg+xml');
    expect(result.extension).toBe('svg');
    expect(result.width).toBe(1200);
    expect(result.height).toBeGreaterThan(0);

    const svgText = await result.blob.text();
    expect(svgText).toContain('width="1200"');
    expect(svgText).toContain(`height="${result.height}"`);
    expect(svgText).not.toContain('var(--cad-');
    expect(svgText).not.toContain('sheet_cell_bounds');
    expect(svgText).not.toContain('infinite-grid');
    expect(svgText).not.toContain('cad-origin-indicator');
    expect(svgText).toContain('data-component-id="slab"');
    expect(svgText).toContain('class="blueprint-bg"');
  });

  it('supports transparent and custom background overrides for SVG export', async () => {
    const transparentRes = await exportDocumentToBlob(sampleDetail, {
      format: 'svg',
      background: null,
    });
    const transparentSvg = await transparentRes.blob.text();
    expect(transparentSvg).not.toContain('class="blueprint-bg"');

    const customBgRes = await exportDocumentToBlob(sampleDetail, {
      format: 'svg',
      background: '#f5f5dc',
    });
    const customSvg = await customBgRes.blob.text();
    expect(customSvg).toContain('fill="#f5f5dc"');
  });

  it('rasterizes PNG with theme background by default and preserves transparency when background is null', async () => {
    const defaultPng = await exportDocumentToBlob(sampleDetail, {
      format: 'png',
      width: 1000,
      theme: BlueprintTheme,
    });

    expect(defaultPng.format).toBe('png');
    expect(defaultPng.mimeType).toBe('image/png');
    expect(defaultPng.extension).toBe('png');
    expect(defaultPng.width).toBe(1000);
    expect(mocks.toBlobCalls[0]).toMatchObject({
      mimeType: 'image/png',
      quality: undefined,
      width: 1000,
      height: defaultPng.height,
    });
    expect(mocks.fillRectCalls[0].fillStyle).toBe(BlueprintTheme.background);
    expect(mocks.drawImageCalls).toHaveLength(1);
    expect(mocks.revokedUrls).toHaveLength(1);

    mocks.fillRectCalls.length = 0;

    const transparentPng = await exportDocumentToBlob(sampleDetail, {
      format: 'png',
      width: 800,
      background: 'transparent',
    });

    expect(transparentPng.width).toBe(800);
    expect(mocks.fillRectCalls).toHaveLength(0);
  });

  it('rasterizes JPEG with opaque background even when background is null, and clamps quality', async () => {
    const jpegRes = await exportDocumentToBlob(sampleDetail, {
      format: 'jpeg',
      width: 1600,
      theme: PaperTheme,
      background: null,
      quality: 1.5,
    });

    expect(jpegRes.format).toBe('jpeg');
    expect(jpegRes.mimeType).toBe('image/jpeg');
    expect(jpegRes.extension).toBe('jpg');
    expect(mocks.fillRectCalls[0].fillStyle).toBe(PaperTheme.background);
    expect(mocks.toBlobCalls[0]).toMatchObject({
      mimeType: 'image/jpeg',
      quality: 1,
      width: 1600,
      height: jpegRes.height,
    });
  });

  it('downloads exported files with normalized filenames and revokes object URLs', async () => {
    await downloadDocument(sampleDetail, undefined, { format: 'jpeg', width: 800 });

    expect(mocks.anchorClicks).toHaveLength(1);
    expect(mocks.anchorClicks[0].download).toBe('monolithic-slab-edge.jpg');
    // Both the temporary SVG URL and the final download Blob URL must be revoked
    expect(mocks.revokedUrls.length).toBe(mocks.createdUrls.length);
  });

  it('resolves ConstructReference documents via nestedDocs during export', async () => {
    const woodConstruct = {
      type: 'CAD::Construct',
      version: '1.0',
      geometry: [
        {
          componentId: 'lumber_rect',
          type: 'CAD::Shape::Rectangle',
          x: 0,
          y: 0,
          width: 3.5,
          height: 1.5,
        },
      ],
    };

    const docWithConstruct = {
      type: 'CAD::Detail',
      version: '1.0',
      scale: '1:1',
      geometry: [
        {
          componentId: 'plate_ref',
          type: 'ConstructReference',
          constructId: 'wood-section',
          origin: { x: 0, y: 0 },
        },
      ],
    };

    const nestedDocs = new Map<string, any>([['wood-section', woodConstruct]]);
    const res = await exportDocumentToBlob(docWithConstruct, {
      format: 'svg',
      nestedDocs,
    });

    const svgText = await res.blob.text();
    expect(svgText).toContain('width="3.5"');
    expect(svgText).toContain('height="1.5"');
  });

  it('rejects cleanly when exporting an invalid document or rasterizing an unloadable image', async () => {
    await expect(exportDocumentToBlob(null)).rejects.toThrow('Cannot export an empty or invalid DaC document');

    URL.createObjectURL = vi.fn(() => 'blob:fail-image');
    await expect(
      rasterizeSvgToBlob('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"></svg>')
    ).rejects.toThrow('Failed to load SVG into Image for rasterization');
    expect(mocks.revokedUrls).toContain('blob:fail-image');
  });

  it('exposes exportImage and downloadExport from useDac using live context doc, theme, and playback options', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    let dacApi!: ReturnType<typeof useDac>;

    function Consumer() {
      dacApi = useDac();
      return null;
    }

    const dispose = render(
      () =>
        createComponent(DacProvider, {
          doc: JSON.parse(JSON.stringify(sampleDetail)),
          canvasTheme: BlueprintTheme,
          get children() {
            return createComponent(Consumer, {});
          },
        }),
      container
    );

    // Default export uses context's BlueprintTheme
    const pngRes = await dacApi.exportImage({ format: 'png', width: 900 });
    expect(pngRes.width).toBe(900);
    expect(mocks.fillRectCalls[0].fillStyle).toBe(BlueprintTheme.background);

    // Live edits via updateShape are reflected in exported SVG
    dacApi.updateShape('slab', { x: 25 });
    await Promise.resolve();
    const editedSvgRes = await dacApi.exportImage({ format: 'svg' });
    const editedSvg = await editedSvgRes.blob.text();
    expect(editedSvg).toContain('x="25"');

    // Playback slicing is ignored by default, respected when useEffectiveDoc: true
    dacApi.seekPlayback(2); // includes sheet_cell_bounds (hidden) + slab, excludes sill_plate
    await Promise.resolve();
    const fullSvg = await (await dacApi.exportImage({ format: 'svg' })).blob.text();
    expect(fullSvg).toContain('data-component-id="sill_plate"');

    const playbackSvg = await (await dacApi.exportImage({ format: 'svg', useEffectiveDoc: true })).blob.text();
    expect(playbackSvg).toContain('data-component-id="slab"');
    expect(playbackSvg).not.toContain('data-component-id="sill_plate"');

    // downloadExport uses doc.metadata.id automatically when filename is omitted
    await dacApi.downloadExport(undefined, { format: 'png' });
    expect(mocks.anchorClicks[0].download).toBe('monolithic-slab-edge.png');

    dispose();
    container.remove();
  });
});

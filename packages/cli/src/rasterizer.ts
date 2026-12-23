import { Resvg } from '@resvg/resvg-js';

export interface RasterizeOptions {
  width?: number;
  background?: string;
}

export interface RasterizeResult {
  png: Buffer;
  width: number;
  height: number;
}

/**
 * Rasterizes a standalone SVG string into a PNG buffer using @resvg/resvg-js.
 */
export function rasterizeSvgToPng(svg: string, options: RasterizeOptions = {}): RasterizeResult {
  const resvg = new Resvg(svg, {
    fitTo: options.width ? { mode: 'width', value: options.width } : undefined,
    background: options.background,
    font: {
      loadSystemFonts: true,
    },
  });

  const rendered = resvg.render();
  return {
    png: Buffer.from(rendered.asPng()),
    width: rendered.width,
    height: rendered.height,
  };
}

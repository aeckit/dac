import {
  PaperTheme,
  parseSvgViewBox,
  prepareStandaloneSvg,
  renderDocument,
  type ThemeOption,
} from '@aeckit/dac-renderer-svg';

export type ExportFormat = 'svg' | 'png' | 'jpeg';

export type RasterFormat = 'png' | 'jpeg';

export interface RasterizeSvgOptions {
  /** Target raster image format. Defaults to `'png'`. */
  format?: RasterFormat;
  /** Output width in pixels. Falls back to the SVG's explicit width or 1600. */
  width?: number;
  /** Output height in pixels. Falls back to the SVG's explicit height or aspect ratio. */
  height?: number;
  /**
   * Canvas background color filled before drawing the SVG.
   * For `'jpeg'`, defaults to `'#ffffff'` when omitted or `'transparent'`.
   * For `'png'`, pass `null` or `'transparent'` to preserve transparency.
   */
  background?: string | null;
  /** JPEG compression quality in `[0, 1]`. Defaults to `0.92`. */
  quality?: number;
}

export interface RasterizedBlobResult {
  blob: Blob;
  format: RasterFormat;
  mimeType: 'image/png' | 'image/jpeg';
  extension: 'png' | 'jpg';
  width: number;
  height: number;
}

export interface ExportDocumentOptions {
  /** Output format. Defaults to `'png'`. */
  format?: ExportFormat;
  /** Map of nested constructs / viewports / title blocks for resolving references. */
  nestedDocs?: Map<string, any>;
  /** Custom construct resolver callback (overrides `nestedDocs` lookup when provided). */
  constructResolver?: (id: string) => any;
  /** Active sheet ID when exporting a `CAD::Project`. */
  activeSheetId?: string | null;
  /** Fall back to the first sheet in a `CAD::Project` when `activeSheetId` is unset. Defaults to `true`. */
  fallbackToFirstSheet?: boolean;
  /** Theme used for rendering (`'light'`, `'dark'`, `'paper'`, `'blueprint'`, or a `CadTheme`). Defaults to `PaperTheme`. */
  theme?: ThemeOption;
  /** Target output width in pixels. Height is derived from the SVG `viewBox` aspect ratio. Defaults to `1600`. */
  width?: number;
  /** Auto-fit viewBox tightly to solved geometry bounds for Detail/Construct docs. Defaults to `true`. */
  fit?: boolean;
  /** Padding ratio applied around geometry bounds when `fit` is enabled. Defaults to `0.15`. */
  paddingRatio?: number;
  /** Render the background CAD grid. Defaults to `false`. */
  showGrid?: boolean;
  /** Render the UCS origin axes indicator. Defaults to `false`. */
  showOrigin?: boolean;
  /** Include hidden (`visible: false`) geometry in the export. Defaults to `false`. */
  showHidden?: boolean;
  /**
   * Background fill override.
   * - `undefined`: uses the resolved theme's background color.
   * - `null` or `'transparent'`: transparent background for SVG/PNG (ignored for JPEG, which falls back to theme background).
   * - CSS color string (e.g. `'#ffffff'`): overrides the background fill.
   */
  background?: string | null;
  /** JPEG compression quality in `[0, 1]`. Defaults to `0.92`. */
  quality?: number;
}

export interface ExportedDocumentResult {
  blob: Blob;
  format: ExportFormat;
  mimeType: 'image/svg+xml' | 'image/png' | 'image/jpeg';
  extension: 'svg' | 'png' | 'jpg';
  width: number;
  height: number;
  warnings: any[];
}

export function getExportMimeType(format: ExportFormat): 'image/svg+xml' | 'image/png' | 'image/jpeg' {
  switch (format) {
    case 'svg':
      return 'image/svg+xml';
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
    default:
      return 'image/png';
  }
}

export function getExportExtension(format: ExportFormat): 'svg' | 'png' | 'jpg' {
  switch (format) {
    case 'svg':
      return 'svg';
    case 'jpeg':
      return 'jpg';
    case 'png':
    default:
      return 'png';
  }
}

export function normalizeExportFilename(filename: string | undefined, format: ExportFormat): string {
  const trimmed = (filename ?? '').trim() || 'drawing';
  const ext = getExportExtension(format);
  const lower = trimmed.toLowerCase();

  if (format === 'jpeg' && (lower.endsWith('.jpg') || lower.endsWith('.jpeg'))) {
    return trimmed;
  }
  if (lower.endsWith(`.${ext}`)) {
    return trimmed;
  }

  return `${trimmed}.${ext}`;
}

function clampQuality(quality?: number): number {
  if (quality === undefined || !Number.isFinite(quality)) return 0.92;
  return Math.max(0, Math.min(1, quality));
}

function applySvgBackgroundOverride(svg: string, background: string | null | undefined): string {
  if (background === undefined) return svg;

  if (background === null || background.toLowerCase() === 'transparent') {
    return svg.replace(/<rect\b[^>]*\bclass="blueprint-bg"[^>]*\/>/gi, '');
  }

  return svg.replace(
    /(<rect\b[^>]*\bclass="blueprint-bg"[^>]*?)\s*\/?>/gi,
    (_full, openTag: string) => {
      const cleaned = openTag.replace(/\s+fill="[^"]*"/gi, '');
      return `${cleaned} fill="${background}" />`;
    }
  );
}

function parseExplicitSvgDimensions(svg: string): { width?: number; height?: number } {
  const tagMatch = svg.match(/<svg\b([^>]*)>/i);
  if (!tagMatch) return {};

  const attrs = tagMatch[1];
  const wMatch = attrs.match(/\bwidth="([0-9.]+)(?:px)?"/i);
  const hMatch = attrs.match(/\bheight="([0-9.]+)(?:px)?"/i);

  const width = wMatch ? Number(wMatch[1]) : undefined;
  const height = hMatch ? Number(hMatch[1]) : undefined;

  return {
    width: width && Number.isFinite(width) && width > 0 ? Math.round(width) : undefined,
    height: height && Number.isFinite(height) && height > 0 ? Math.round(height) : undefined,
  };
}

function loadSvgImage(svgUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load SVG into Image for rasterization'));
    img.src = svgUrl;
  });
}

/**
 * Rasterizes a standalone SVG string into a PNG or JPEG Blob using an offscreen HTML canvas.
 * Requires a browser environment with `document`, `Image`, `Blob`, and `URL.createObjectURL`.
 */
export async function rasterizeSvgToBlob(
  svg: string,
  options: RasterizeSvgOptions = {}
): Promise<RasterizedBlobResult> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    throw new Error('rasterizeSvgToBlob requires a browser environment');
  }

  const format: RasterFormat = options.format ?? 'png';
  const explicit = parseExplicitSvgDimensions(svg);
  const vb = parseSvgViewBox(svg);

  const width = Math.max(1, Math.round(options.width ?? explicit.width ?? 1600));
  const aspectRatio = vb ? vb.height / vb.width : explicit.width && explicit.height ? explicit.height / explicit.width : 0.75;
  const height = Math.max(1, Math.round(options.height ?? explicit.height ?? width * aspectRatio));

  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await loadSvgImage(svgUrl);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable');
    }

    const isTransparentRequest =
      options.background === null ||
      (typeof options.background === 'string' && options.background.toLowerCase() === 'transparent');

    if (format === 'jpeg') {
      // JPEG has no alpha channel; always fill an opaque background to avoid black pixels.
      ctx.fillStyle = !isTransparentRequest && options.background ? options.background : '#ffffff';
      ctx.fillRect(0, 0, width, height);
    } else if (!isTransparentRequest && options.background) {
      ctx.fillStyle = options.background;
      ctx.fillRect(0, 0, width, height);
    }

    ctx.drawImage(img, 0, 0, width, height);

    const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const quality = format === 'jpeg' ? clampQuality(options.quality) : undefined;

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) {
            resolve(result);
          } else {
            reject(new Error(`Failed to encode canvas as ${mimeType}`));
          }
        },
        mimeType,
        quality
      );
    });

    return {
      blob,
      format,
      mimeType,
      extension: getExportExtension(format) as 'png' | 'jpg',
      width,
      height,
    };
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

/**
 * Renders any DaC document (Detail, Construct, Plan, SheetConfiguration, or Project)
 * and exports it as an SVG, PNG, or JPEG Blob.
 */
export async function exportDocumentToBlob(
  doc: any,
  options: ExportDocumentOptions = {}
): Promise<ExportedDocumentResult> {
  if (!doc || typeof doc !== 'object') {
    throw new Error('Cannot export an empty or invalid DaC document');
  }

  const format: ExportFormat = options.format ?? 'png';
  const targetWidth = Math.max(1, Math.round(options.width ?? 1600));

  const { svg, warnings, resolvedTheme } = renderDocument(doc, {
    nestedDocs: options.nestedDocs,
    constructResolver: options.constructResolver,
    activeSheetId: options.activeSheetId,
    fallbackToFirstSheet: options.fallbackToFirstSheet ?? true,
    theme: options.theme,
    defaultTheme: PaperTheme,
    isInteractive: false,
    fit: options.fit ?? true,
    paddingRatio: options.paddingRatio ?? 0.15,
    showGrid: options.showGrid ?? false,
    showOrigin: options.showOrigin ?? false,
    showHidden: options.showHidden ?? false,
  });

  const standalone = prepareStandaloneSvg(svg, resolvedTheme, { width: targetWidth });
  const isTransparentRequest =
    options.background === null ||
    (typeof options.background === 'string' && options.background.toLowerCase() === 'transparent');

  const resolvedBackground =
    format === 'jpeg'
      ? !isTransparentRequest && options.background
        ? options.background
        : resolvedTheme.background
      : options.background === undefined
        ? resolvedTheme.background
        : options.background;

  const finalSvg =
    format === 'jpeg'
      ? applySvgBackgroundOverride(standalone.svg, resolvedBackground)
      : applySvgBackgroundOverride(standalone.svg, options.background);

  if (format === 'svg') {
    return {
      blob: new Blob([finalSvg], { type: 'image/svg+xml;charset=utf-8' }),
      format: 'svg',
      mimeType: 'image/svg+xml',
      extension: 'svg',
      width: standalone.width,
      height: standalone.height,
      warnings,
    };
  }

  const rasterized = await rasterizeSvgToBlob(finalSvg, {
    format,
    width: standalone.width,
    height: standalone.height,
    background: resolvedBackground,
    quality: options.quality,
  });

  return {
    ...rasterized,
    warnings,
  };
}

/**
 * Triggers a browser file download for a Blob.
 */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  if (typeof document === 'undefined') {
    throw new Error('triggerBlobDownload requires a browser environment');
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Renders any DaC document to SVG, PNG, or JPEG and triggers a browser file download.
 */
export async function downloadDocument(
  doc: any,
  filename?: string,
  options: ExportDocumentOptions = {}
): Promise<ExportedDocumentResult> {
  const format: ExportFormat = options.format ?? 'png';
  const defaultBase = doc?.metadata?.id || doc?.id || 'drawing';
  const resolvedFilename = normalizeExportFilename(filename ?? defaultBase, format);
  const result = await exportDocumentToBlob(doc, options);
  triggerBlobDownload(result.blob, resolvedFilename);
  return result;
}

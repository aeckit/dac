import type { CAC } from 'cac';
import fs from 'fs';
import path from 'path';
import picocolors from 'picocolors';
import {
  PaperTheme,
  prepareStandaloneSvg,
  renderDocument,
  resolveThemeInput,
} from '@aeckit/dac-renderer-svg';
import { rasterizeSvgToPng } from '../rasterizer';
import { loadWorkspaceDocs } from '../workspaceLoader';

export type OutputFormat = 'png' | 'svg';

export interface RenderCommandOptions {
  output?: string;
  format?: string;
  theme?: string;
  width?: number | string;
  fit?: boolean;
  thumbnail?: boolean;
  grid?: boolean;
  origin?: boolean;
  sheet?: string;
  workspace?: string;
  json?: boolean;
}

export interface RenderCommandResult {
  input: string;
  output: string;
  format: OutputFormat;
  width: number;
  height: number;
  warnings: Array<{ componentId?: string; componentType?: string; message: string }>;
}

export function resolveOutputFormat(outputPath?: string, explicitFormat?: string): OutputFormat {
  if (explicitFormat) {
    const normalized = explicitFormat.toLowerCase();
    if (normalized === 'png' || normalized === 'svg') {
      return normalized;
    }
    throw new Error(`Unsupported format "${explicitFormat}". Expected "png" or "svg".`);
  }

  if (outputPath) {
    const ext = path.extname(outputPath).toLowerCase();
    if (ext === '.svg') return 'svg';
    if (ext === '.png') return 'png';
  }

  return 'png';
}

export function resolveDefaultOutputPath(inputPath: string, format: OutputFormat): string {
  const parsed = path.parse(inputPath);
  return path.join(parsed.dir, `${parsed.name}.${format}`);
}

export function renderFileToImage(
  file: string,
  options: RenderCommandOptions = {},
  cwd: string = process.cwd()
): RenderCommandResult {
  const inputPath = path.resolve(cwd, file);
  if (!fs.existsSync(inputPath)) {
    throw new Error(`File not found at ${inputPath}`);
  }

  let doc: any;
  try {
    doc = JSON.parse(fs.readFileSync(inputPath, 'utf-8'));
  } catch (e: any) {
    throw new Error(`Invalid JSON syntax in ${file}: ${e.message}`);
  }

  if (!doc || typeof doc !== 'object' || !doc.type) {
    throw new Error('Document is missing a required "type" property.');
  }

  const format = resolveOutputFormat(options.output, options.format);
  const outputPath = options.output
    ? path.resolve(cwd, options.output)
    : resolveDefaultOutputPath(inputPath, format);

  const requestedWidth = options.width !== undefined ? Number(options.width) : 1600;
  if (!Number.isFinite(requestedWidth) || requestedWidth <= 0) {
    throw new Error(`Invalid width "${options.width}". Expected a positive number of pixels.`);
  }

  const theme = resolveThemeInput(options.theme as any, PaperTheme);
  const workspaceDir = options.workspace ? path.resolve(cwd, options.workspace) : undefined;
  const { nestedDocs, constructResolver } = loadWorkspaceDocs(inputPath, workspaceDir);

  const { svg, warnings } = renderDocument(doc, {
    nestedDocs,
    constructResolver,
    activeSheetId: options.sheet ?? null,
    fallbackToFirstSheet: true,
    theme,
    fit: options.fit ?? true,
    thumbnail: Boolean(options.thumbnail),
    isInteractive: false,
    showGrid: options.grid ?? true,
    showOrigin: options.origin ?? true,
  });

  const prepared = prepareStandaloneSvg(svg, theme, { width: requestedWidth });
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  let finalWidth = prepared.width;
  let finalHeight = prepared.height;

  if (format === 'svg') {
    fs.writeFileSync(outputPath, prepared.svg, 'utf-8');
  } else {
    const rasterized = rasterizeSvgToPng(prepared.svg, {
      width: prepared.width,
      background: theme.background,
    });
    fs.writeFileSync(outputPath, rasterized.png);
    finalWidth = rasterized.width;
    finalHeight = rasterized.height;
  }

  return {
    input: inputPath,
    output: outputPath,
    format,
    width: finalWidth,
    height: finalHeight,
    warnings: (warnings || []).map((w: any) => ({
      componentId: w.componentId,
      componentType: w.componentType,
      message: w.message || String(w),
    })),
  };
}

export function registerRenderCommand(cli: CAC): void {
  cli
    .command('render <file>', 'Render a Drawing-as-Code JSON file to a PNG or SVG image')
    .option('-o, --output <path>', 'Output image path (defaults to <input>.png or .svg)')
    .option('-f, --format <format>', 'Output format: png or svg (inferred from --output extension, default: png)')
    .option('-t, --theme <theme>', 'Canvas theme: light (paper, default) or dark (blueprint)', { default: 'light' })
    .option('-w, --width <px>', 'Output image width in pixels (default: 1600)', { default: 1600 })
    .option('--fit', 'Auto-fit viewBox to geometry bounds for Detail/Construct docs', { default: true })
    .option('--no-fit', 'Use raw 24x18 detail sandbox viewBox without auto-fitting')
    .option('--thumbnail', 'Render a clean catalog-style thumbnail without grid or origin axes')
    .option('--no-grid', 'Hide background CAD grid')
    .option('--no-origin', 'Hide CAD origin axes')
    .option('--sheet <id>', 'Sheet number or ID to render when input is a CAD::Project')
    .option('--workspace <dir>', 'Workspace directory to search for referenced sheets, details, and constructs')
    .option('--json', 'Output result metadata in JSON format for programmatic consumption')
    .action((file: string, options: RenderCommandOptions) => {
      try {
        const result = renderFileToImage(file, options);
        if (options.json) {
          console.log(JSON.stringify({ status: 'success', ...result }, null, 2));
        } else {
          console.log(
            picocolors.green(
              `Rendered ${path.basename(result.input)} -> ${result.output} (${result.width}x${result.height} ${result.format.toUpperCase()})`
            )
          );
          if (result.warnings.length > 0) {
            console.log(picocolors.yellow(`\n⚠ ${result.warnings.length} solver warning(s):`));
            for (const w of result.warnings) {
              const prefix = w.componentId
                ? picocolors.cyan(`[${w.componentId}${w.componentType ? ` | ${w.componentType}` : ''}]`)
                : picocolors.cyan('[Document]');
              console.log(`  ${prefix} ${picocolors.yellow(w.message)}`);
            }
          }
        }
        process.exit(0);
      } catch (e: any) {
        if (options.json) {
          console.log(JSON.stringify({ status: 'error', error: e.message }, null, 2));
        } else {
          console.error(picocolors.red(`Error: ${e.message}`));
        }
        process.exit(1);
      }
    });
}

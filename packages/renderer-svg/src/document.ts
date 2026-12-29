import type { ConstructDocument, DetailDocument, PlanDocument } from '@aeckit/dac-json-solver';
import {
  computeBoundingBox,
  resolveScaleMultiplier,
  solveDetailDocument,
  solveDocumentGeometry,
  solvePlanDocument,
} from '@aeckit/dac-json-solver';
import { getDefs } from './defs';
import { collectHatchVariants } from './hatches';
import { renderSheet, renderSolvedDetail, renderSolvedGroups, renderSolvedPlan } from './renderer';
import { getStyles } from './styles';
import { BlueprintTheme, CadTheme, PaperTheme } from './theme';
import type { CadThemeInput } from './thumbnail';

export type ThemeOption = CadThemeInput | 'paper' | 'blueprint';

export function resolveThemeInput(theme?: ThemeOption, fallback: CadTheme = PaperTheme): CadTheme {
  if (!theme) return fallback;
  if (typeof theme === 'string') {
    const normalized = theme.toLowerCase();
    if (normalized === 'light' || normalized === 'paper') return PaperTheme;
    if (normalized === 'dark' || normalized === 'blueprint') return BlueprintTheme;
    return fallback;
  }
  return theme;
}

export interface RenderDocumentOptions {
  nestedDocs?: Map<string, any>;
  constructResolver?: (id: string) => ConstructDocument | undefined;
  activeSheetId?: string | null;
  /** When rendering a CAD::Project without activeSheetId, fall back to the first sheet. */
  fallbackToFirstSheet?: boolean;
  theme?: ThemeOption;
  /** Fallback theme used when `theme` is undefined (defaults to BlueprintTheme to match getStyles). */
  defaultTheme?: CadTheme;
  /** Auto-fit viewBox tightly to solved geometry bounds for Detail/Construct docs. */
  fit?: boolean;
  /** Padding ratio applied around geometry bounds when `fit` or `thumbnail` is enabled. */
  paddingRatio?: number;
  /** Render a clean catalog-style thumbnail (auto-fitted, no grid/origin, filled background). */
  thumbnail?: boolean;
  isInteractive?: boolean;
  showGrid?: boolean;
  showOrigin?: boolean;
  showHidden?: boolean;
  sandboxWidth?: number;
  sandboxHeight?: number;
}

export interface RenderDocumentResult {
  svg: string;
  warnings: any[];
  resolvedTheme: CadTheme;
}

function renderCatalogThumbnail(
  doc: DetailDocument | PlanDocument | ConstructDocument,
  theme: CadTheme,
  paddingRatio: number,
  constructResolver?: (id: string) => ConstructDocument | undefined
): RenderDocumentResult {
  if (!doc || !Array.isArray(doc.geometry)) {
    return {
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="${theme.background}" /></svg>`,
      warnings: [],
      resolvedTheme: theme,
    };
  }

  const scale = 'scale' in doc && typeof doc.scale === 'string' ? resolveScaleMultiplier(doc.scale) : 1;
  const groups = solveDocumentGeometry(doc as any, scale, {}, 0, constructResolver);
  const warnings = groups.flatMap((g) => g.warnings || []);
  const geometries = renderSolvedGroups(groups, scale, 0, false, false);
  const extraHatches = collectHatchVariants(groups, scale);
  const bounds = computeBoundingBox(groups, { includeHidden: false });

  const padding = Math.max(bounds.width, bounds.height) * paddingRatio + 1;
  const vbX = bounds.minX - padding;
  const vbY = -(bounds.maxY + padding);
  const vbW = bounds.width + padding * 2;
  const vbH = bounds.height + padding * 2;

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" width="100%" height="100%">
  ${getDefs(scale, extraHatches)}
  <rect x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}" class="blueprint-bg" />
  ${geometries}
  ${getStyles(theme)}
</svg>
  `.trim();

  return { svg, warnings, resolvedTheme: theme };
}

function resolveSheetViewports(sheet: any, nestedDocs?: Map<string, any>): Map<string, DetailDocument | PlanDocument> {
  const viewportsMap = new Map<string, DetailDocument | PlanDocument>();
  if (Array.isArray(sheet.viewports) && nestedDocs) {
    for (const vp of sheet.viewports) {
      const detailDoc = nestedDocs.get(vp.detail);
      if (detailDoc) {
        viewportsMap.set(vp.detail, detailDoc);
      }
    }
  }
  return viewportsMap;
}

/**
 * Unified entry point to solve and render any DaC document type
 * (Project, SheetConfiguration, Plan, Detail, or Construct) to SVG.
 */
export function renderDocument(doc: any, options: RenderDocumentOptions = {}): RenderDocumentResult {
  const resolvedTheme = resolveThemeInput(options.theme, options.defaultTheme ?? BlueprintTheme);

  if (!doc || typeof doc !== 'object') {
    return { svg: '', warnings: [], resolvedTheme };
  }

  const nestedDocs = options.nestedDocs;
  const constructResolver = options.constructResolver ?? ((id: string) => nestedDocs?.get(id));
  const isInteractive = options.isInteractive ?? true;
  const showGrid = options.showGrid ?? true;
  const showOrigin = options.showOrigin ?? true;
  const fit = options.fit ?? false;
  const paddingRatio = options.paddingRatio ?? 0.15;
  const sandboxWidth = options.sandboxWidth ?? 24;
  const sandboxHeight = options.sandboxHeight ?? 18;

  if (doc.type === 'CAD::Project') {
    const requestedSheetId = options.activeSheetId;
    let sheetRef: any = undefined;

    if (requestedSheetId) {
      sheetRef =
        doc.sheets?.find((s: any) => s.sheetNumber === requestedSheetId || s.id === requestedSheetId) ||
        requestedSheetId;
    } else if (options.fallbackToFirstSheet && Array.isArray(doc.sheets) && doc.sheets.length > 0) {
      sheetRef = doc.sheets[0];
    }

    if (sheetRef) {
      const sheet = typeof sheetRef === 'object' ? sheetRef : nestedDocs?.get(sheetRef as string);
      if (sheet) {
        const viewportsMap = resolveSheetViewports(sheet, nestedDocs);
        const titleBlockRef = sheet.titleBlockRef || doc.defaultTitleBlockRef;
        const titleBlockDoc = titleBlockRef ? nestedDocs?.get(titleBlockRef) : undefined;
        const paperSize = sheet.paperSize || doc.defaultPaperSize || 'ARCH D';
        const res = renderSheet(
          sheet,
          doc.titleBlockParameters,
          viewportsMap,
          titleBlockDoc,
          0,
          0,
          paperSize,
          constructResolver,
          resolvedTheme,
          isInteractive
        );
        return { ...res, resolvedTheme };
      }
    }

    return {
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 100"><text x="50" y="50" fill="white">Select a sheet to view</text></svg>',
      warnings: [],
      resolvedTheme,
    };
  }

  if (doc.type === 'CAD::SheetConfiguration') {
    const viewportsMap = resolveSheetViewports(doc, nestedDocs);
    const titleBlockDoc = doc.titleBlockRef ? nestedDocs?.get(doc.titleBlockRef) : undefined;
    const paperSize = doc.paperSize || 'ARCH D';
    const res = renderSheet(
      doc,
      undefined,
      viewportsMap,
      titleBlockDoc,
      0,
      0,
      paperSize,
      constructResolver,
      resolvedTheme,
      isInteractive
    );
    return { ...res, resolvedTheme };
  }

  if (options.thumbnail) {
    return renderCatalogThumbnail(doc, resolvedTheme, paddingRatio, constructResolver);
  }

  if (doc.type === 'CAD::Plan') {
    const layout = solvePlanDocument(doc as PlanDocument, constructResolver);
    return {
      svg: renderSolvedPlan(layout, isInteractive, resolvedTheme, {
        showGrid,
        showOrigin,
        showHidden: options.showHidden,
      }),
      warnings: layout.groups.flatMap((g) => g.warnings || []),
      resolvedTheme,
    };
  }

  const layout = solveDetailDocument(doc as DetailDocument, sandboxWidth, sandboxHeight, constructResolver);
  return {
    svg: renderSolvedDetail(layout, isInteractive, resolvedTheme, {
      fit,
      paddingRatio,
      showGrid,
      showOrigin,
      showHidden: options.showHidden,
    }),
    warnings: layout.groups.flatMap((g) => g.warnings || []),
    resolvedTheme,
  };
}

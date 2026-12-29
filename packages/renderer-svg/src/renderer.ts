import type { SolvedGroup, SolvedDetailLayout, SolvedPlanLayout, SolvedSheetLayout, DetailDocument, PlanDocument, SheetConfiguration, TitleBlockDocument, ConstructDocument } from '@aeckit/dac-json-solver';
import { computeBoundingBox, solveDetailDocument, solvePlanDocument, solveSheetDocument } from '@aeckit/dac-json-solver';
import { L1_REGISTRY } from './drawers';
import { getDefs } from './defs';
import { collectHatchVariants, type HatchPatternVariant } from './hatches';
import { getStyles } from './styles';

/**
 * Converts SolvedGroups into SVG markup string.
 * When `showHidden` is false (default for non-interactive/print renders),
 * hidden groups and shapes (`visible: false`) are omitted completely.
 * When `showHidden` is true (default for interactive renders), hidden groups
 * and shapes are rendered with `.cad-hidden-geometry` styling (light purple dashed).
 */
export function renderSolvedGroups(
  groups: SolvedGroup[],
  scale: number,
  canvasHeight = 18,
  isInteractive = true,
  showHidden = isInteractive,
  hatchScope?: string
): string {
  const renderedGroups: string[] = [];
  const safeScale = scale > 0 ? scale : 1;
  const hiddenDash = `${Number((0.1 / safeScale).toFixed(4))} ${Number((0.06 / safeScale).toFixed(4))}`;

  for (const group of groups) {
    const isGroupHidden = group.visible === false;
    if (isGroupHidden && !showHidden) continue;

    const svgNodes: string[] = [];

    for (const shape of group.shapes) {
      const isShapeHidden = isGroupHidden || shape.visible === false;
      if (isShapeHidden && !showHidden) continue;

      const drawer = L1_REGISTRY[shape.type];
      if (!drawer) continue;

      try {
        const svg = drawer(shape, scale, canvasHeight, hatchScope);
        if (!isGroupHidden && shape.visible === false) {
          svgNodes.push(
            `<g class="cad-hidden-geometry" data-visible="false" style="--cad-hidden-dash: ${hiddenDash};">\n${svg}\n</g>`
          );
        } else {
          svgNodes.push(svg);
        }
      } catch (err) {
        console.error(`Failed to render shape "${shape.type}":`, err);
      }
    }

    if (!showHidden && svgNodes.length === 0 && group.shapes.length > 0) continue;

    const groupClasses = [
      isInteractive ? 'interactive-component pointer-cursor' : '',
      isGroupHidden ? 'cad-hidden-geometry' : '',
    ]
      .filter(Boolean)
      .join(' ');
    const hiddenAttrs = isGroupHidden
      ? ` data-visible="false" style="--cad-hidden-dash: ${hiddenDash};"`
      : '';

    renderedGroups.push(`
      <g data-component-id="${group.componentId}" data-component-type="${group.componentType || ''}" class="${groupClasses}"${hiddenAttrs}>
        ${svgNodes.join('\n')}
      </g>
    `);
  }

  return renderedGroups.join('\n');
}

/**
 * Generates CAD UCS / Origin indicator at (0,0)
 */
export function getOriginIndicator(canvasHeight = 18, scale = 1, extent = 50000): string {
  const originX = 0;
  const originY = canvasHeight; // SVG Y coordinate corresponding to Cartesian Y = 0
  const strokeWidth = (2 / 72) / scale;
  const circleRadius = (4 / 72) / scale;

  return `
    <!-- CAD Origin (0,0) / UCS Axis Indicator -->
    <g class="cad-origin-indicator" style="pointer-events: none;">
      <!-- Infinite Axes -->
      <line x1="${-extent}" y1="${originY}" x2="${extent}" y2="${originY}" stroke="var(--cad-origin-x)" stroke-width="${strokeWidth}" opacity="0.51" />
      <line x1="${originX}" y1="${-extent}" x2="${originX}" y2="${extent}" stroke="var(--cad-origin-y)" stroke-width="${strokeWidth}" opacity="0.51" />

      <!-- Origin Dot -->
      <circle cx="${originX}" cy="${originY}" r="${circleRadius}" fill="var(--cad-origin-x)" opacity="0.85" />
    </g>
  `;
}

import { CadTheme } from './theme';

export interface CanvasRenderOptions {
  fit?: boolean;
  paddingRatio?: number;
  showGrid?: boolean;
  showOrigin?: boolean;
  showHidden?: boolean;
}

function buildGridSvg(vbX: number, vbY: number, vbW: number, vbH: number, pad: number): { defs: string; rect: string } {
  return {
    defs: `<defs>
        <pattern id="infinite-grid" width="1" height="1" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="1" y2="0" class="grid-line" />
          <line x1="0" y1="0" x2="0" y2="1" class="grid-line" />
        </pattern>
      </defs>`,
    rect: `<rect x="${vbX - pad}" y="${vbY - pad}" width="${vbW + pad * 2}" height="${vbH + pad * 2}" fill="url(#infinite-grid)" />`,
  };
}

/**
 * Renders a full SolvedDetailLayout into a standalone SVG string
 */
export function renderSolvedDetail(
  layout: SolvedDetailLayout,
  isInteractive = true,
  theme?: CadTheme,
  options: CanvasRenderOptions = {}
): string {
  const { scaleMultiplier, canvasWidth, canvasHeight, groups } = layout;
  const showGrid = options.showGrid ?? true;
  const showOrigin = options.showOrigin ?? true;
  const showHidden = options.showHidden ?? isInteractive;
  const fit = options.fit ?? false;
  const paddingRatio = options.paddingRatio ?? 0.15;

  const geometries = renderSolvedGroups(groups, scaleMultiplier, canvasHeight, isInteractive, showHidden);
  const extraHatches = collectHatchVariants(groups, scaleMultiplier);

  let vbX = 0;
  let vbY = 0;
  let vbW = canvasWidth;
  let vbH = canvasHeight;

  if (fit) {
    const bounds = computeBoundingBox(groups, { includeHidden: showHidden });
    if (bounds.hasGeometry) {
      const svgMinX = 1 + bounds.minX * scaleMultiplier;
      const svgMaxX = 1 + bounds.maxX * scaleMultiplier;
      const svgMinY = 1 + (canvasHeight - bounds.maxY) * scaleMultiplier;
      const svgMaxY = 1 + (canvasHeight - bounds.minY) * scaleMultiplier;
      const contentW = Math.max(svgMaxX - svgMinX, 0.5);
      const contentH = Math.max(svgMaxY - svgMinY, 0.5);
      const pad = Math.max(Math.max(contentW, contentH) * paddingRatio, 0.75);

      vbX = svgMinX - pad;
      vbY = svgMinY - pad;
      vbW = contentW + pad * 2;
      vbH = contentH + pad * 2;
    }
  }

  const originExtent = isInteractive ? 50000 : Math.max(Math.abs(vbX) + vbW, Math.abs(vbY) + vbH, canvasWidth, canvasHeight) / Math.max(scaleMultiplier, 1e-4) + 10;
  const originIndicator = showOrigin ? getOriginIndicator(canvasHeight, scaleMultiplier, originExtent) : '';

  const bgPad = isInteractive ? (fit ? Math.max(vbW, vbH) * 2 + 5000 : 5000) : 0;
  const bgX = isInteractive ? (fit ? vbX - bgPad : -5000) : vbX;
  const bgY = isInteractive ? (fit ? vbY - bgPad : -5000) : vbY;
  const bgW = isInteractive ? (fit ? vbW + bgPad * 2 : 10000) : vbW;
  const bgH = isInteractive ? (fit ? vbH + bgPad * 2 : 10000) : vbH;
  const grid = showGrid ? buildGridSvg(isInteractive ? (fit ? vbX : 0) : vbX, isInteractive ? (fit ? vbY : 0) : vbY, isInteractive ? (fit ? vbW : 0) : vbW, isInteractive ? (fit ? vbH : 0) : vbH, bgPad) : { defs: '', rect: '' };

  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" width="100%" height="100%" style="overflow: visible;">
      ${getDefs(scaleMultiplier, extraHatches)}
      ${grid.defs}
      <rect x="${bgX}" y="${bgY}" width="${bgW}" height="${bgH}" class="blueprint-bg" />
      ${grid.rect}
      <g class="drawing-extents" transform="translate(1, 1) scale(${scaleMultiplier})">
        ${originIndicator}
        ${geometries}
      </g>
      ${getStyles(theme)}
    </svg>
  `;
}

/**
 * Renders a full SolvedPlanLayout into a standalone SVG string using dynamic plan bounds
 */
export function renderSolvedPlan(
  layout: SolvedPlanLayout,
  isInteractive = true,
  theme?: CadTheme,
  options: CanvasRenderOptions = {}
): string {
  const { scaleMultiplier, bounds, groups } = layout;
  const showGrid = options.showGrid ?? true;
  const showOrigin = options.showOrigin ?? true;
  const showHidden = options.showHidden ?? isInteractive;

  const geometries = renderSolvedGroups(groups, scaleMultiplier, 0, isInteractive, showHidden);
  const extraHatches = collectHatchVariants(groups, scaleMultiplier);
  const effectiveBounds = showHidden ? bounds : computeBoundingBox(groups, { includeHidden: false });

  const paperPad = 1.0;
  const contentW = effectiveBounds.hasGeometry ? effectiveBounds.width * scaleMultiplier : 10;
  const contentH = effectiveBounds.hasGeometry ? effectiveBounds.height * scaleMultiplier : 7;
  const vbW = Math.max(contentW + paperPad * 2, 12);
  const vbH = Math.max(contentH + paperPad * 2, 9);
  const centerX = effectiveBounds.hasGeometry ? ((effectiveBounds.minX + effectiveBounds.maxX) / 2) * scaleMultiplier : 5;
  const centerY = effectiveBounds.hasGeometry ? -((effectiveBounds.minY + effectiveBounds.maxY) / 2) * scaleMultiplier : -3.5;
  const vbX = centerX - vbW / 2;
  const vbY = centerY - vbH / 2;
  const originExtent = isInteractive ? 50000 : Math.max(Math.abs(vbX) + vbW, Math.abs(vbY) + vbH) / Math.max(scaleMultiplier, 1e-4) + 10;
  const originIndicator = showOrigin ? getOriginIndicator(0, scaleMultiplier, originExtent) : '';
  const bgPad = isInteractive ? 5000 : 0;
  const grid = showGrid ? buildGridSvg(vbX, vbY, vbW, vbH, bgPad) : { defs: '', rect: '' };

  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" width="100%" height="100%" style="overflow: visible;">
      ${getDefs(scaleMultiplier, extraHatches)}
      ${grid.defs}
      <rect x="${vbX - bgPad}" y="${vbY - bgPad}" width="${vbW + bgPad * 2}" height="${vbH + bgPad * 2}" class="blueprint-bg" />
      ${grid.rect}
      <g class="drawing-extents" transform="scale(${scaleMultiplier})">
        ${originIndicator}
        ${geometries}
      </g>
      ${getStyles(theme)}
    </svg>
  `;
}

/**
 * Renders a full SolvedSheetLayout into an SVG string
 */
export function renderSolvedSheet(sheetLayout: SolvedSheetLayout, isInteractive = true, theme?: CadTheme): string {
  const { paperWidth, paperHeight } = sheetLayout;
  let sheetContent = '';
  const sheetExtraHatches: HatchPatternVariant[] = [];

  if (sheetLayout.titleBlockGroups) {
    sheetExtraHatches.push(...collectHatchVariants(sheetLayout.titleBlockGroups, 1.0));
    const tbSvg = renderSolvedGroups(sheetLayout.titleBlockGroups, 1.0, paperHeight, false);
    sheetContent += `\n<!-- Title Block -->\n<g id="title-block-layer" transform="translate(${sheetLayout.titleBlockOffsetX}, ${-sheetLayout.titleBlockOffsetY})">${tbSvg}</g>`;
  }

  if (sheetLayout.sheetGeometryGroups) {
    sheetExtraHatches.push(...collectHatchVariants(sheetLayout.sheetGeometryGroups, 1.0));
    const geomSvg = renderSolvedGroups(sheetLayout.sheetGeometryGroups, 1.0, paperHeight, isInteractive);
    sheetContent += `\n<!-- Sheet Geometry -->\n<g id="sheet-geometry-layer">${geomSvg}</g>`;
  }

  sheetContent += '\n<!-- Viewports -->\n';
  for (let vpIdx = 0; vpIdx < sheetLayout.viewports.length; vpIdx++) {
    const vp = sheetLayout.viewports[vpIdx];
    const vpCanvasHeight = 18;
    const vpNeedsScope = Math.abs(vp.scaleMultiplier - 1) > 1e-6;
    const vpScope = vpNeedsScope ? `vp${vpIdx}` : undefined;
    sheetExtraHatches.push(
      ...collectHatchVariants(vp.resolvedDetailGroups, vp.scaleMultiplier, {
        scope: vpScope,
        includeDefaultScale: vpNeedsScope,
      })
    );
    const vpSvg = renderSolvedGroups(vp.resolvedDetailGroups, vp.scaleMultiplier, vpCanvasHeight, false, false, vpScope);

    const vpSvgY = paperHeight - vp.y - (vpCanvasHeight * vp.scaleMultiplier);
    const cidAttr = ` data-component-id="${vp.viewportId}" data-component-type="CAD::Viewport"`;

    const clipId = `clip-img-${vp.viewportId}-${Math.random().toString(36).substring(2, 9)}`;
    const hasDimensions = vp.width !== undefined && vp.height !== undefined;
    const clipDef = hasDimensions ? `<clipPath id="${clipId}"><rect x="0" y="${vpCanvasHeight - vp.height! / vp.scaleMultiplier}" width="${vp.width! / vp.scaleMultiplier}" height="${vp.height! / vp.scaleMultiplier}" /></clipPath>` : '';
    const clipAttr = hasDimensions ? ` clip-path="url(#${clipId})"` : '';

    let labelsSvg = '';
    if (hasDimensions) {
      const titlePos = vp.titlePosition || 'bottom';
      const titleOffsetY = (vp.titleOffsetY || 0) / vp.scaleMultiplier;
      const topEdge = vpCanvasHeight - (vp.height! / vp.scaleMultiplier);
      const bottomEdge = vpCanvasHeight;

      const rectX = 0;
      const rectY = topEdge;
      const rectW = vp.width! / vp.scaleMultiplier;
      const rectH = vp.height! / vp.scaleMultiplier;
      const borderAttr = vp.printBorder ? `stroke="var(--cad-stroke)" stroke-width="${1.5 / 72 / vp.scaleMultiplier}"` : 'stroke="none"';
      labelsSvg += `<rect class="viewport-boundary" x="${rectX}" y="${rectY}" width="${rectW}" height="${rectH}" fill="none" ${borderAttr} />\n`;

      const circleRadius = 0.25 / vp.scaleMultiplier;
      const lineY = titlePos === 'top'
        ? topEdge - circleRadius - (0.125 / vp.scaleMultiplier) - titleOffsetY
        : bottomEdge + circleRadius + (0.125 / vp.scaleMultiplier) + titleOffsetY;

      const circleCx = circleRadius;
      const circleCy = lineY;
      const lineStartX = circleCx + circleRadius;
      const lineEndX = vp.width! / vp.scaleMultiplier;

      const displayDetailNumber = vp.hideDetailNumber ? '' : (vp.detailNumber || '1');
      const textStartX = vp.hideDetailNumber ? 0 : lineStartX + (0.1 / vp.scaleMultiplier);

      if (!vp.hideDetailNumber) {
        labelsSvg += `<circle cx="${circleCx}" cy="${circleCy}" r="${circleRadius}" fill="none" stroke="var(--cad-stroke)" stroke-width="${1.5 / 72 / vp.scaleMultiplier}" />\n`;
        labelsSvg += `<text x="${circleCx}" y="${circleCy}" font-size="${0.25 / vp.scaleMultiplier}" fill="var(--cad-text)" font-family="monospace" text-anchor="middle" dominant-baseline="central">${displayDetailNumber}</text>\n`;
      }

      labelsSvg += `<line x1="${vp.hideDetailNumber ? 0 : lineStartX}" y1="${lineY}" x2="${lineEndX}" y2="${lineY}" stroke="var(--cad-stroke)" stroke-width="${1.5 / 72 / vp.scaleMultiplier}" />\n`;

      if (!vp.hideTitle) {
        const textY = lineY - (0.1 / vp.scaleMultiplier);
        labelsSvg += `<text x="${textStartX}" y="${textY}" font-size="${0.2 / vp.scaleMultiplier}" fill="var(--cad-text)" font-family="monospace" font-weight="bold" dominant-baseline="alphabetic">${vp.displayTitle.toUpperCase()}</text>\n`;
      }

      if (!vp.hideScale) {
        const textY = lineY + (0.1 / vp.scaleMultiplier);
        labelsSvg += `<text x="${textStartX}" y="${textY}" font-size="${0.125 / vp.scaleMultiplier}" fill="var(--cad-image-text)" font-family="monospace" dominant-baseline="hanging">${vp.scaleMultiplier}</text>\n`;
      }

      if (vp.titleNote) {
        const textX = lineEndX;
        const textY = lineY + (0.1 / vp.scaleMultiplier);
        labelsSvg += `<text x="${textX}" y="${textY}" font-size="${0.125 / vp.scaleMultiplier}" fill="var(--cad-image-text)" font-family="monospace" text-anchor="end" dominant-baseline="hanging">${vp.titleNote}</text>\n`;
      }
    } else {
      const titleY = vpCanvasHeight - (0.5 / vp.scaleMultiplier);
      if (!vp.hideTitle) {
        labelsSvg += `<text x="0" y="${titleY}" font-size="${0.5 / vp.scaleMultiplier}" fill="var(--cad-text)" font-family="monospace" font-weight="bold">${vp.displayTitle.toUpperCase()}</text>\n`;
      }
    }

    sheetContent += `
      ${hasDimensions ? `<defs>${clipDef}</defs>` : ''}
      <g${cidAttr} class="interactive-component pointer-cursor" data-viewport-id="viewport-${vp.detailId}" transform="translate(${vp.x}, ${vpSvgY}) scale(${vp.scaleMultiplier})">
        <g${clipAttr}>
          <g transform="translate(${-(vp.cropX || 0)}, ${vp.cropY || 0})">
            ${vpSvg}
          </g>
        </g>
        ${labelsSvg}
        ${hasDimensions ? `<rect x="0" y="${vpCanvasHeight - vp.height! / vp.scaleMultiplier}" width="${vp.width! / vp.scaleMultiplier}" height="${vp.height! / vp.scaleMultiplier}" fill="transparent" stroke="var(--cad-image-border)" stroke-width="${1.0 / 72 / vp.scaleMultiplier}" stroke-dasharray="0.1, 0.1" pointer-events="all" />` : ''}
      </g>
    `;
  }

  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${paperWidth} ${paperHeight}" width="100%" height="100%">
      ${getDefs(1, sheetExtraHatches)}
      <rect width="${paperWidth}" height="${paperHeight}" class="blueprint-bg" />
      <g id="sheet-content">
        ${sheetContent}
      </g>
      ${getStyles(theme)}
    </svg>
  `;
}

/**
 * Drop-in convenience function to solve and render a DetailDocument
 */
export function renderDetail(
  doc: DetailDocument,
  sandboxWidth = 24,
  sandboxHeight = 18,
  constructResolver?: (id: string) => ConstructDocument | undefined,
  theme?: CadTheme
): { svg: string, warnings: any[] } {
  const layout = solveDetailDocument(doc, sandboxWidth, sandboxHeight, constructResolver);
  return { svg: renderSolvedDetail(layout, true, theme), warnings: layout.groups.flatMap(g => g.warnings || []) };
}

/**
 * Drop-in convenience function to solve and render a PlanDocument
 */
export function renderPlan(
  doc: PlanDocument,
  constructResolver?: (id: string) => ConstructDocument | undefined,
  theme?: CadTheme
): { svg: string, warnings: any[] } {
  const layout = solvePlanDocument(doc, constructResolver);
  return { svg: renderSolvedPlan(layout, true, theme), warnings: layout.groups.flatMap(g => g.warnings || []) };
}

/**
 * Drop-in convenience function to solve and render a SheetConfiguration
 */
export function renderSheet(
  sheet: SheetConfiguration,
  projectTitleBlockParams: Record<string, any> = {},
  viewportsMap: Map<string, DetailDocument | PlanDocument>,
  titleBlockDoc?: TitleBlockDocument,
  tbOffsetX = 0,
  tbOffsetY = 0,
  paperSize = 'ARCH D',
  constructResolver?: (id: string) => ConstructDocument | undefined,
  theme?: CadTheme,
  isInteractive = true
): { svg: string, warnings: any[] } {
  const layout = solveSheetDocument(sheet, projectTitleBlockParams, viewportsMap, titleBlockDoc, tbOffsetX, tbOffsetY, paperSize, constructResolver);
  
  const warnings: any[] = [];
  if (layout.titleBlockGroups) warnings.push(...layout.titleBlockGroups.flatMap(g => g.warnings || []));
  if (layout.sheetGeometryGroups) warnings.push(...layout.sheetGeometryGroups.flatMap(g => g.warnings || []));
  layout.viewports.forEach(vp => {
    warnings.push(...vp.resolvedDetailGroups.flatMap(g => g.warnings || []));
  });

  return { svg: renderSolvedSheet(layout, isInteractive, theme), warnings };
}


import type {
  DetailDocument,
  PlanDocument,
  TitleBlockDocument,
  ConstructDocument,
  SheetConfiguration,
  GeometryPrimitive,
  SolvedPrimitive,
  SolvedGroup,
  SolvedDetailLayout,
  SolvedPlanLayout,
  SolvedSheetLayout,
  SolvedViewport
} from './types';
import { evaluateExpression } from './expressions';
import { evaluatePrimitive } from './evaluatePrimitive';
import { isShapeVisible } from './visibility';
import { resolveScaleMultiplier } from './scale';
import { resolveConstructGeometry, resolveDocumentParameters } from './constructs';
import { isExpandableType, expandPrimitive } from './expanders';
import { getPaperDimensions } from './paper';
import { computeBoundingBox } from './bounds';
import { validateSolvedPrimitive } from './validateSolved';
import { solvePlanGeometry } from './planSolver';
import { ConstructReferenceSchema } from '@aeckit/dac-schema';

function solveStandardGeometryItems(
  geometry: GeometryPrimitive[],
  resolvedParams: Record<string, any>,
  constructResolver?: (id: string) => ConstructDocument | undefined
): SolvedGroup[] {
  const groups: Record<string, { type: string; shapes: SolvedPrimitive[]; visible: boolean; warnings: import('./types').DiagnosticWarning[] }> = {};
  let autoIndex = 0;

  for (const shape of geometry) {
    const shapeWarnings: import('./types').DiagnosticWarning[] = [];
    if (!shape.componentId) {
      shapeWarnings.push({ message: 'Missing componentId. Interactivity may be unstable.' });
    }

    const shapeVisible = isShapeVisible(shape, resolvedParams);

    if (shape.type === 'ConstructReference') {
      const sRef: any = shape;
      const evaluatedRef = {
        ...sRef,
        ...(sRef.x !== undefined ? { x: evaluateExpression(sRef.x, resolvedParams) } : {}),
        ...(sRef.y !== undefined ? { y: evaluateExpression(sRef.y, resolvedParams) } : {}),
        ...(sRef.rotation !== undefined ? { rotation: evaluateExpression(sRef.rotation, resolvedParams) } : {}),
        ...(sRef.visible !== undefined ? { visible: shapeVisible } : {}),
      };
      const validationResult = ConstructReferenceSchema.safeParse(evaluatedRef);
      if (!validationResult.success) {
        for (const err of validationResult.error.issues) {
          shapeWarnings.push({ message: `${err.path.join('.')}: ${err.message}` });
        }
      }

      if (constructResolver) {
        const constructDoc = constructResolver((shape as any).constructId!);
        if (constructDoc) {
          const resolvedShapes = resolveConstructGeometry(shape, constructDoc, resolvedParams);
          const cid: string = String(shape.componentId || `shape_${autoIndex++}`);
          const ctype: string = 'ConstructReference';
          
          if (!groups[cid]) {
            groups[cid] = { type: ctype, shapes: [], visible: shapeVisible, warnings: shapeWarnings.map(w => ({...w, componentId: cid})) };
          } else {
            groups[cid].visible = groups[cid].visible || shapeVisible;
          }

          for (const childShape of resolvedShapes) {
            try {
              const solved = evaluatePrimitive(childShape, resolvedParams);
              if (!shapeVisible) solved.visible = false;
              groups[cid].shapes.push(solved);
            } catch (err) {
              console.warn('Skipped malformed construct child in solver:', err);
            }
          }
        }
      }
      continue;
    }

    try {
      const cid: string = String(shape.componentId || `shape_${autoIndex++}`);
      const ctype: string = shape.type ? String(shape.type.split('::').pop() || 'Shape') : 'Unknown';

      if (isExpandableType(shape.type)) {
        const { shapes: expandedShapes, warnings: expandWarnings } = expandPrimitive(shape, resolvedParams);
        shapeWarnings.push(...expandWarnings);

        if (!groups[cid]) {
          groups[cid] = { type: ctype, shapes: [], visible: shapeVisible, warnings: [] };
        } else {
          groups[cid].visible = groups[cid].visible || shapeVisible;
        }

        for (const leaf of expandedShapes) {
          if (leaf.type === 'ConstructReference' && constructResolver) {
            const constructDoc = constructResolver((leaf as any).constructId!);
            if (constructDoc) {
              const resolvedChildren = resolveConstructGeometry(leaf, constructDoc, resolvedParams);
              for (const childShape of resolvedChildren) {
                const solvedChild = evaluatePrimitive(childShape, resolvedParams);
                if (!shapeVisible) solvedChild.visible = false;
                groups[cid].shapes.push(solvedChild);
              }
            }
            continue;
          }

          const leafType = leaf.type ? String(leaf.type.split('::').pop() || 'Shape') : 'Unknown';
          const solved = evaluatePrimitive(leaf, resolvedParams);
          if (!shapeVisible) solved.visible = false;
          shapeWarnings.push(...validateSolvedPrimitive(solved, leafType));
          groups[cid].shapes.push(solved);
        }

        groups[cid].warnings.push(...shapeWarnings.map(w => ({ ...w, componentId: cid })));
        continue;
      }

      const solved = evaluatePrimitive(shape, resolvedParams);
      const validationWarnings = validateSolvedPrimitive(solved, ctype);
      shapeWarnings.push(...validationWarnings);

      if (!groups[cid]) {
        groups[cid] = { type: ctype, shapes: [], visible: shapeVisible, warnings: shapeWarnings.map(w => ({...w, componentId: cid})) };
      } else {
        groups[cid].visible = groups[cid].visible || shapeVisible;
      }
      groups[cid].shapes.push(solved);
    } catch (err) {
      console.warn('Skipped malformed shape in solver:', err);
    }
  }

  return Object.entries(groups).map(([cid, group]) => ({
    componentId: cid,
    componentType: group.type,
    shapes: group.shapes,
    ...(group.visible === false ? { visible: false } : {}),
    warnings: group.warnings
  }));
}

/**
 * Solves geometry primitives for a single document into static groups of solved primitives.
 */
export function solveDocumentGeometry(
  doc: DetailDocument | PlanDocument | TitleBlockDocument | ConstructDocument,
  scaleMultiplier: number,
  globalParams: Record<string, any> = {},
  canvasHeight = 18,
  constructResolver?: (id: string) => ConstructDocument | undefined
): SolvedGroup[] {
  if (doc.type === 'CAD::Plan') {
    return solvePlanGeometry(
      doc,
      scaleMultiplier,
      globalParams,
      canvasHeight,
      constructResolver,
      solveStandardGeometryItems
    );
  }

  const resolvedParams = resolveDocumentParameters(doc, globalParams);
  return solveStandardGeometryItems(doc.geometry, resolvedParams, constructResolver);
}

/**
 * Solves a complete Detail document into an IR layout.
 */
export function solveDetailDocument(
  doc: DetailDocument,
  canvasWidth = 24,
  canvasHeight = 18,
  constructResolver?: (id: string) => ConstructDocument | undefined
): SolvedDetailLayout {
  const scaleMultiplier = resolveScaleMultiplier(doc.scale);
  const groups = solveDocumentGeometry(doc, scaleMultiplier, {}, canvasHeight, constructResolver);

  return {
    scaleMultiplier,
    canvasWidth,
    canvasHeight,
    groups
  };
}

/**
 * Solves a complete Plan document into an IR layout with dynamic bounds.
 */
export function solvePlanDocument(
  doc: PlanDocument,
  constructResolver?: (id: string) => ConstructDocument | undefined
): SolvedPlanLayout {
  const scaleMultiplier = resolveScaleMultiplier(doc.scale);
  const groups = solveDocumentGeometry(doc, scaleMultiplier, {}, 0, constructResolver);
  const bounds = computeBoundingBox(groups);
  const paperPad = 2; // 1" margin on each side in paper inches
  const canvasWidth = Math.max(bounds.width * scaleMultiplier + paperPad, 12);
  const canvasHeight = Math.max(bounds.height * scaleMultiplier + paperPad, 9);

  return {
    scaleMultiplier,
    canvasWidth,
    canvasHeight,
    bounds,
    groups,
    warnings: groups.flatMap((g) => g.warnings || []),
  };
}

/**
 * Solves a full Sheet configuration including referenced viewports.
 */
export function solveSheetDocument(
  sheet: SheetConfiguration,
  projectTitleBlockParams: Record<string, any> = {},
  viewportsMap: Map<string, DetailDocument | PlanDocument>,
  titleBlockDoc?: TitleBlockDocument,
  tbOffsetX = 0,
  tbOffsetY = 0,
  paperSize = 'ARCH D',
  constructResolver?: (id: string) => ConstructDocument | undefined
): SolvedSheetLayout {
  const { width: paperWidth, height: paperHeight } = getPaperDimensions(paperSize);

  const finalTitleBlockParams = {
    sheetNumber: sheet.sheetNumber,
    sheetName: sheet.sheetName,
    ...(sheet.titleBlockParameters || {}),
    ...projectTitleBlockParams,
    ...(sheet.overrideParameters || {})
  };

  let titleBlockGroups: SolvedGroup[] | undefined;
  if (titleBlockDoc) {
    titleBlockGroups = solveDocumentGeometry(titleBlockDoc, 1.0, finalTitleBlockParams, paperHeight, constructResolver);
  }

  let sheetGeometryGroups: SolvedGroup[] | undefined;
  if (sheet.geometry && sheet.geometry.length > 0) {
    const dummyDoc: DetailDocument = { type: 'CAD::Detail', version: '1.0', scale: '1:1', geometry: sheet.geometry };
    sheetGeometryGroups = solveDocumentGeometry(dummyDoc, 1.0, finalTitleBlockParams, paperHeight, constructResolver);
  }

  const solvedViewports: SolvedViewport[] = [];
  let autoIndex = 0;

  for (const vp of sheet.viewports) {
    const detailId = typeof vp.detail === 'string' ? vp.detail : 'inline-detail';
    const detailDoc = typeof vp.detail === 'string' ? viewportsMap.get(vp.detail) : vp.detail;
    const vpId = vp.componentId || 'vp_' + autoIndex++;

    if (detailDoc) {
      const vpScaleMultiplier = resolveScaleMultiplier(vp.scale);
      const vpCanvasHeight = 18;
      const resolvedDetailGroups = solveDocumentGeometry(detailDoc, vpScaleMultiplier, finalTitleBlockParams, vpCanvasHeight, constructResolver);

      let displayTitle = vp.title || '';
      if (!displayTitle && typeof vp.detail === 'string') {
        const basename = vp.detail.split('/').pop() || '';
        displayTitle = basename.replace('.json', '').split('-').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      }

      solvedViewports.push({
        viewportId: vpId,
        detailId,
        detailNumber: vp.detailNumber || String(autoIndex),
        displayTitle,
        x: Number(vp.x),
        y: Number(vp.y),
        scaleMultiplier: vpScaleMultiplier,
        width: vp.width,
        height: vp.height,
        cropX: vp.cropX,
        cropY: vp.cropY,
        hideDetailNumber: vp.hideDetailNumber,
        hideTitle: vp.hideTitle,
        hideScale: vp.hideScale,
        titlePosition: vp.titlePosition,
        titleOffsetY: vp.titleOffsetY,
        titleNote: vp.titleNote,
        printBorder: vp.printBorder,
        resolvedDetailGroups
      });
    }
  }

  return {
    sheetNumber: sheet.sheetNumber,
    sheetName: sheet.sheetName,
    paperWidth,
    paperHeight,
    titleBlockGroups,
    titleBlockOffsetX: tbOffsetX,
    titleBlockOffsetY: tbOffsetY,
    sheetGeometryGroups,
    viewports: solvedViewports
  };
}

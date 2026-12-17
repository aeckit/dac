import { computeDoorPlacement, evaluatePlanWalls, resolvePlanParameters } from '@aeckit/dac-json-solver';
import {
  computeConstructLengthEndpointSvg,
  inferConstructLengthAnchoring,
  isExpressionString,
  isNumericParameter,
  toFiniteNumber,
} from './gizmoMath';
import { isDoorGizmoType, isWallGizmoType, supportsEightWayResize } from './gizmoCapabilities';

export interface GizmoBoxState {
  left: number;
  top: number;
  right: number;
  bottom: number;
  isLine?: boolean;
  p1?: { x: number; y: number };
  p2?: { x: number; y: number };
  isWall?: boolean;
  wallP1?: { x: number; y: number };
  wallP2?: { x: number; y: number };
  wallJustification?: string;
  isDoor?: boolean;
  doorCenter?: { x: number; y: number };
  doorStart?: { x: number; y: number };
  doorEnd?: { x: number; y: number };
  isLeader?: boolean;
  pAnchor?: { x: number; y: number };
  pLanding?: { x: number; y: number };
  isDimension?: boolean;
  pDim1?: { x: number; y: number };
  pDim2?: { x: number; y: number };
  pDimOffset?: { x: number; y: number };
  isPolyline?: boolean;
  polyPoints?: { x: number; y: number; index: number }[];
  polyMidpoints?: { x: number; y: number; index: number }[];
  isConstruct?: boolean;
  pConstructLength?: { x: number; y: number; isExpressionDriven?: boolean };
  canResize?: boolean;
}

export interface ComputeGizmoBoxParams {
  ids: string[];
  container: HTMLElement;
  rootSvg: SVGSVGElement;
  selectedShape: any;
  doc: any;
  nestedDocs?: Map<string, any>;
}

/**
 * Computes screen-relative bounding box and handle coordinates for the current selection.
 */
export function computeSelectionGizmoBox({
  ids,
  container,
  rootSvg,
  selectedShape,
  doc,
  nestedDocs,
}: ComputeGizmoBoxParams): GizmoBoxState | null {
  if (ids.length === 0) return null;

  const containerRect = container.getBoundingClientRect();
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

  let isLine = false;
  let p1: { x: number; y: number } | undefined;
  let p2: { x: number; y: number } | undefined;
  let isWall = false;
  let wallP1: { x: number; y: number } | undefined;
  let wallP2: { x: number; y: number } | undefined;
  let wallJustification: string | undefined;
  let isDoor = false;
  let doorCenter: { x: number; y: number } | undefined;
  let doorStart: { x: number; y: number } | undefined;
  let doorEnd: { x: number; y: number } | undefined;
  let isLeader = false;
  let pAnchor: { x: number; y: number } | undefined;
  let pLanding: { x: number; y: number } | undefined;
  let isDimension = false;
  let pDim1: { x: number; y: number } | undefined;
  let pDim2: { x: number; y: number } | undefined;
  let pDimOffset: { x: number; y: number } | undefined;
  let isPolyline = false;
  const polyPoints: { x: number; y: number; index: number }[] = [];
  const polyMidpoints: { x: number; y: number; index: number }[] = [];
  let isConstruct = false;
  let pConstructLength: { x: number; y: number; isExpressionDriven?: boolean } | undefined;
  let canResize = false;

  ids.forEach((id) => {
    const el = rootSvg.querySelector(`[data-component-id="${id}"]`) as SVGGraphicsElement;
    if (!el) return;

    const type = el.getAttribute('data-component-type');
    if (ids.length === 1 && supportsEightWayResize(type)) {
      canResize = true;
    }
    const screenCTM = el.getScreenCTM();

    if (type === 'ConstructReference') {
      isConstruct = true;
      if (ids.length === 1 && screenCTM) {
        const shape = selectedShape;
        const constructId = shape?.constructId;
        const constructDoc = constructId ? nestedDocs?.get(constructId) : undefined;
        const lengthParam = constructDoc?.parameters?.length;
        if (shape && constructDoc && isNumericParameter(lengthParam)) {
          const globalParams = resolvePlanParameters(doc);
          const rawLength =
            shape.parameterOverrides?.length !== undefined
              ? shape.parameterOverrides.length
              : lengthParam.value !== undefined
                ? lengthParam.value
                : lengthParam.default;
          const resolvedLength = toFiniteNumber(
            rawLength,
            globalParams,
            toFiniteNumber(lengthParam.default, globalParams, 0)
          );
          const rawRot =
            shape.rotation !== undefined
              ? shape.rotation
              : shape.parameterOverrides?.rotation;
          const rotDeg = toFiniteNumber(rawRot, globalParams, 0);
          const refX = toFiniteNumber(shape.x, globalParams, 0);
          const refY = toFiniteNumber(shape.y, globalParams, 0);
          const anchoring = inferConstructLengthAnchoring(
            constructDoc,
            resolvedLength,
            globalParams,
            shape.parameterOverrides
          );
          const vbAttr = rootSvg.getAttribute('viewBox');
          const vbHeight =
            (rootSvg as any).viewBox?.baseVal?.height ||
            (vbAttr ? parseFloat(vbAttr.split(/[\s,]+/)[3]) : 0) ||
            18;
          const { svgX, svgY } = computeConstructLengthEndpointSvg({
            refX,
            refY,
            rotDeg,
            localEndX: anchoring.localEndX,
            localEndY: anchoring.localEndY,
            canvasHeight: vbHeight,
          });
          const pt = rootSvg.createSVGPoint();
          pt.x = svgX;
          pt.y = svgY;
          if (typeof pt.matrixTransform === 'function') {
            const mPt = pt.matrixTransform(screenCTM);
            pConstructLength = {
              x: mPt.x - containerRect.left,
              y: mPt.y - containerRect.top,
              isExpressionDriven: isExpressionString(shape.parameterOverrides?.length),
            };
          }
        }
      }
    }

    if (ids.length === 1 && (type === 'Polyline' || type === 'CAD::Shape::Polyline')) {
      isPolyline = true;
      const polyNode = (el.querySelector('polyline:not(.cad-hit-area), polygon:not(.cad-hit-area)') || el.querySelector('polyline, polygon')) as SVGPolylineElement | null;
      if (polyNode) {
        const nodeCTM = polyNode.getScreenCTM() || screenCTM;
        const pointsAttr = polyNode.getAttribute('points');
        if (pointsAttr && nodeCTM) {
          const rawPairs = pointsAttr.trim().split(/\s+/).map((pair) => pair.split(',').map(Number));
          const isClosed = polyNode.tagName.toLowerCase() === 'polygon';
          const screenPts: { x: number; y: number }[] = [];

          rawPairs.forEach((pair, idx) => {
            if (pair.length >= 2 && !isNaN(pair[0]) && !isNaN(pair[1])) {
              const pt = rootSvg.createSVGPoint();
              pt.x = pair[0];
              pt.y = pair[1];
              if (typeof pt.matrixTransform === 'function') {
                const mPt = pt.matrixTransform(nodeCTM);
                const sX = mPt.x - containerRect.left;
                const sY = mPt.y - containerRect.top;
                polyPoints.push({ x: sX, y: sY, index: idx });
                screenPts.push({ x: sX, y: sY });
              }
            }
          });

          const numSegments = isClosed ? screenPts.length : screenPts.length - 1;
          for (let i = 0; i < numSegments; i++) {
            const pA = screenPts[i];
            const pB = screenPts[(i + 1) % screenPts.length];
            if (pA && pB) {
              polyMidpoints.push({
                x: (pA.x + pB.x) / 2,
                y: (pA.y + pB.y) / 2,
                index: i,
              });
            }
          }
        }
      }
    }

    if (ids.length === 1 && isWallGizmoType(type)) {
      isWall = true;
      if (selectedShape && screenCTM) {
        const globalParams = resolvePlanParameters(doc);
        const wx1 = toFiniteNumber(selectedShape.x1, globalParams, 0);
        const wy1 = toFiniteNumber(selectedShape.y1, globalParams, 0);
        const wx2 = toFiniteNumber(selectedShape.x2, globalParams, 0);
        const wy2 = toFiniteNumber(selectedShape.y2, globalParams, 0);
        const canvasHeight = doc?.type === 'CAD::Plan' ? 0 : 18;
        wallJustification = selectedShape.justification || doc?.wallDefaults?.exteriorJustification;

        const pt1 = rootSvg.createSVGPoint(); pt1.x = wx1; pt1.y = canvasHeight - wy1;
        const pt2 = rootSvg.createSVGPoint(); pt2.x = wx2; pt2.y = canvasHeight - wy2;
        if (typeof pt1.matrixTransform === 'function') {
          const mPt1 = pt1.matrixTransform(screenCTM);
          const mPt2 = pt2.matrixTransform(screenCTM);
          wallP1 = { x: mPt1.x - containerRect.left, y: mPt1.y - containerRect.top };
          wallP2 = { x: mPt2.x - containerRect.left, y: mPt2.y - containerRect.top };
        }
      }
    }

    if (ids.length === 1 && isDoorGizmoType(type)) {
      isDoor = true;
      if (selectedShape && screenCTM && Array.isArray(doc?.geometry)) {
        const globalParams = resolvePlanParameters(doc);
        const evaluatedWalls = evaluatePlanWalls(doc.geometry, doc, globalParams);
        const hostWall = evaluatedWalls.find((w) => w.componentId === selectedShape.hostWallId);
        if (hostWall) {
          const placement = computeDoorPlacement(
            selectedShape,
            hostWall,
            doc,
            globalParams,
            (cid) => nestedDocs?.get(cid)
          );
          const canvasHeight = doc?.type === 'CAD::Plan' ? 0 : 18;
          const projectPt = (world: [number, number]) => {
            const pt = rootSvg.createSVGPoint();
            pt.x = world[0];
            pt.y = canvasHeight - world[1];
            if (typeof pt.matrixTransform !== 'function') return undefined;
            const m = pt.matrixTransform(screenCTM);
            return { x: m.x - containerRect.left, y: m.y - containerRect.top };
          };
          doorCenter = projectPt(placement.centerWorld);
          doorStart = projectPt(placement.startWorld);
          doorEnd = projectPt(placement.endWorld);
        }
      }
    }

    if (ids.length === 1 && (type === 'Line' || type === 'CAD::Shape::Line')) {
      isLine = true;
      const lineNode = el.querySelector('line');
      if (lineNode && screenCTM) {
        const pt1 = rootSvg.createSVGPoint(); pt1.x = lineNode.x1.baseVal.value; pt1.y = lineNode.y1.baseVal.value;
        const pt2 = rootSvg.createSVGPoint(); pt2.x = lineNode.x2.baseVal.value; pt2.y = lineNode.y2.baseVal.value;
        if (typeof pt1.matrixTransform === 'function') {
          const mPt1 = pt1.matrixTransform(screenCTM);
          const mPt2 = pt2.matrixTransform(screenCTM);
          p1 = { x: mPt1.x - containerRect.left, y: mPt1.y - containerRect.top };
          p2 = { x: mPt2.x - containerRect.left, y: mPt2.y - containerRect.top };
        }
      }
    }

    if (ids.length === 1 && (type === 'Leader' || type === 'CAD::Annotation::Leader')) {
      isLeader = true;
      const leaderNode = (el.querySelector('.leader-line') || el.querySelector('polyline') || el.querySelector('line')) as SVGGraphicsElement | null;
      if (leaderNode && screenCTM) {
        let x1 = 0, y1 = 0, x2 = 0, y2 = 0;
        const poly = leaderNode as unknown as SVGPolylineElement;
        if (poly.points && poly.points.numberOfItems >= 2) {
          x1 = poly.points.getItem(0).x;
          y1 = poly.points.getItem(0).y;
          x2 = poly.points.getItem(1).x;
          y2 = poly.points.getItem(1).y;
        } else {
          const pointsAttr = leaderNode.getAttribute('points');
          if (pointsAttr) {
            const pts = pointsAttr.trim().split(/\s+/).map((pair) => pair.split(',').map(Number));
            if (pts.length >= 2) {
              x1 = pts[0][0]; y1 = pts[0][1];
              x2 = pts[1][0]; y2 = pts[1][1];
            }
          } else if ('x1' in (leaderNode as any)) {
            const line = leaderNode as unknown as SVGLineElement;
            x1 = line.x1.baseVal.value; y1 = line.y1.baseVal.value;
            x2 = line.x2.baseVal.value; y2 = line.y2.baseVal.value;
          }
        }
        const pt1 = rootSvg.createSVGPoint(); pt1.x = x1; pt1.y = y1;
        const pt2 = rootSvg.createSVGPoint(); pt2.x = x2; pt2.y = y2;
        if (typeof pt1.matrixTransform === 'function') {
          const mPt1 = pt1.matrixTransform(screenCTM);
          const mPt2 = pt2.matrixTransform(screenCTM);
          pAnchor = { x: mPt1.x - containerRect.left, y: mPt1.y - containerRect.top };
          pLanding = { x: mPt2.x - containerRect.left, y: mPt2.y - containerRect.top };
        }
      }
    }

    if (ids.length === 1 && (type === 'Dimension' || type === 'CAD::Annotation::Dimension')) {
      isDimension = true;
      const dimLine = el.querySelector('.dimension-main-line') as SVGLineElement | null;
      if (dimLine && screenCTM) {
        const x1 = parseFloat(dimLine.getAttribute('data-x1') || '0');
        const y1 = parseFloat(dimLine.getAttribute('data-y1') || '0');
        const x2 = parseFloat(dimLine.getAttribute('data-x2') || '0');
        const y2 = parseFloat(dimLine.getAttribute('data-y2') || '0');
        const ox1 = dimLine.x1.baseVal.value;
        const oy1 = dimLine.y1.baseVal.value;
        const ox2 = dimLine.x2.baseVal.value;
        const oy2 = dimLine.y2.baseVal.value;
        const midX = (ox1 + ox2) / 2;
        const midY = (oy1 + oy2) / 2;

        const pt1 = rootSvg.createSVGPoint(); pt1.x = x1; pt1.y = y1;
        const pt2 = rootSvg.createSVGPoint(); pt2.x = x2; pt2.y = y2;
        const ptOffset = rootSvg.createSVGPoint(); ptOffset.x = midX; ptOffset.y = midY;

        if (typeof pt1.matrixTransform === 'function') {
          const mPt1 = pt1.matrixTransform(screenCTM);
          const mPt2 = pt2.matrixTransform(screenCTM);
          const mPtOffset = ptOffset.matrixTransform(screenCTM);
          pDim1 = { x: mPt1.x - containerRect.left, y: mPt1.y - containerRect.top };
          pDim2 = { x: mPt2.x - containerRect.left, y: mPt2.y - containerRect.top };
          pDimOffset = { x: mPtOffset.x - containerRect.left, y: mPtOffset.y - containerRect.top };
        }
      }
    }

    let targetEl = el;
    if (type === 'CAD::Viewport') {
      const boundaryNode = el.querySelector('.viewport-boundary') as SVGGraphicsElement;
      if (boundaryNode) {
        targetEl = boundaryNode;
      }
    }

    let bbox;
    try { bbox = targetEl.getBBox(); } catch { return; }

    const elCTM = targetEl.getScreenCTM();
    if (!elCTM) return;

    const tl = rootSvg.createSVGPoint(); tl.x = bbox.x; tl.y = bbox.y;
    const tr = rootSvg.createSVGPoint(); tr.x = bbox.x + bbox.width; tr.y = bbox.y;
    const bl = rootSvg.createSVGPoint(); bl.x = bbox.x; bl.y = bbox.y + bbox.height;
    const br = rootSvg.createSVGPoint(); br.x = bbox.x + bbox.width; br.y = bbox.y + bbox.height;

    if (typeof tl.matrixTransform === 'function') {
      [tl, tr, bl, br].map((p) => p.matrixTransform(elCTM)).forEach((p) => {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
      });
    }
  });

  if (minX === Infinity) return null;

  return {
    left: minX - containerRect.left,
    top: minY - containerRect.top,
    right: maxX - containerRect.left,
    bottom: maxY - containerRect.top,
    isLine, p1, p2,
    isWall, wallP1, wallP2, wallJustification,
    isDoor, doorCenter, doorStart, doorEnd,
    isLeader, pAnchor, pLanding,
    isDimension, pDim1, pDim2, pDimOffset,
    isPolyline,
    polyPoints,
    polyMidpoints,
    isConstruct,
    pConstructLength,
    canResize,
  };
}

import { createSignal, createTrackedEffect, Show } from 'solid-js';
import { resolveDocumentParameters } from '@aeckit/dac-json-solver';
import { useDac } from '../hooks/useDac';
import { PolylineGrips } from './PolylineGrips';
import {
  computeConstructLengthEndpointSvg,
  computeNextConstructLength,
  inferConstructLengthAnchoring,
  isExpressionString,
  isNumericParameter,
  toFiniteNumber,
} from '../utils/gizmoMath';
import {
  isLinearArrayGizmoType,
  supportsEightWayResize,
  usesCenterCoordinates,
} from '../utils/gizmoCapabilities';

export interface SelectionGizmoProps {
  showActions?: boolean;
  showHandles?: boolean;
  showBounds?: boolean;
}

export function SelectionGizmo(props?: SelectionGizmoProps) {
  const { selectionIds, deleteShape, updateShape, selectedShape, doc, nestedDocs } = useDac();
  const showActions = () => props?.showActions !== false;
  const showHandles = () => props?.showHandles !== false;
  const showBounds = () => props?.showBounds !== false;
  const [box, setBox] = createSignal<{ 
    left: number, 
    top: number, 
    right: number, 
    bottom: number, 
    isLine?: boolean, 
    p1?: {x: number, y: number}, 
    p2?: {x: number, y: number},
    isLeader?: boolean,
    pAnchor?: {x: number, y: number},
    pLanding?: {x: number, y: number},
    isDimension?: boolean,
    pDim1?: {x: number, y: number},
    pDim2?: {x: number, y: number},
    pDimOffset?: {x: number, y: number},
    isPolyline?: boolean,
    polyPoints?: { x: number; y: number; index: number }[],
    polyMidpoints?: { x: number; y: number; index: number }[],
    isConstruct?: boolean,
    pConstructLength?: { x: number; y: number; isExpressionDriven?: boolean },
    canResize?: boolean
  } | null>(null);

  let reqId: number;

  const handleDrag = (e: PointerEvent, mode: string) => {
    e.stopPropagation();
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    
    // Capture initial state
    const shape = selectedShape();
    if (!shape) return;
    const globalParams = resolveDocumentParameters(doc());
    const isCircleShape = shape.type === 'Circle' || shape.type === 'CAD::Shape::Circle';
    const isPolylineShape = shape.type === 'Polyline' || shape.type === 'CAD::Shape::Polyline';
    const isConstructShape = shape.type === 'ConstructReference';
    const initial = { 
      x: toFiniteNumber(shape.x, globalParams, 0),
      y: toFiniteNumber(shape.y, globalParams, 0),
      w: toFiniteNumber(shape.width, globalParams, 0),
      h: toFiniteNumber(shape.height, globalParams, 0),
      x1: toFiniteNumber(shape.x1, globalParams, 0),
      y1: toFiniteNumber(shape.y1, globalParams, 0),
      x2: toFiniteNumber(shape.x2, globalParams, 0),
      y2: toFiniteNumber(shape.y2, globalParams, 0),
      cx: toFiniteNumber(shape.cx, globalParams, 0),
      cy: toFiniteNumber(shape.cy, globalParams, 0),
      r: toFiniteNumber(shape.r, globalParams, 0),
      dx: toFiniteNumber(shape.dx, globalParams, 10),
      dy: toFiniteNumber(shape.dy, globalParams, 10),
      offset: toFiniteNumber(shape.offset, globalParams, 20),
      cropX: shape.cropX, cropY: shape.cropY,
      points: Array.isArray(shape.points) ? JSON.parse(JSON.stringify(shape.points)) : []
    };

    let constructLengthMeta: {
      initialLength: number;
      rotDeg: number;
      scaleFactor: number;
      min?: number;
      max?: number;
      step?: number;
    } | null = null;

    if (mode === 'construct-length' && isConstructShape && shape.constructId) {
      const constructDoc = nestedDocs()?.get(shape.constructId);
      const lengthParam = constructDoc?.parameters?.length;
      if (constructDoc && isNumericParameter(lengthParam)) {
        const rawLength =
          shape.parameterOverrides?.length !== undefined
            ? shape.parameterOverrides.length
            : lengthParam.value !== undefined
              ? lengthParam.value
              : lengthParam.default;
        const initialLength = toFiniteNumber(
          rawLength,
          globalParams,
          toFiniteNumber(lengthParam.default, globalParams, 0)
        );
        const rawRot =
          shape.rotation !== undefined
            ? shape.rotation
            : shape.parameterOverrides?.rotation;
        const rotDeg = toFiniteNumber(rawRot, globalParams, 0);
        const anchoring = inferConstructLengthAnchoring(
          constructDoc,
          initialLength,
          globalParams,
          shape.parameterOverrides
        );
        constructLengthMeta = {
          initialLength,
          rotDeg,
          scaleFactor: anchoring.scaleFactor,
          min: typeof lengthParam.min === 'number' ? lengthParam.min : undefined,
          max: typeof lengthParam.max === 'number' ? lengthParam.max : undefined,
          step: typeof (lengthParam as any).step === 'number' ? (lengthParam as any).step : undefined,
        };
      }
    }

    const container = document.querySelector('[data-canvas-container]') as HTMLElement;
    const rootSvg = container?.querySelector('svg');
    const selectedEl = rootSvg?.querySelector(`[data-component-id="${shape.componentId}"]`);
    const parentEl = (selectedEl?.parentElement as unknown as SVGGraphicsElement) || rootSvg;
    if (!rootSvg || !parentEl) return;

    const ctm = parentEl.getScreenCTM();
    if (!ctm) return;
    const inverse = ctm.inverse();
    let hasMoved = false;

    const onMove = (moveEvt: PointerEvent) => {
      if (!hasMoved) {
        const screenDist = Math.hypot(moveEvt.clientX - startX, moveEvt.clientY - startY);
        if (screenDist <= 2) return;
        hasMoved = true;
      }

      const ptStart = rootSvg.createSVGPoint();
      ptStart.x = startX;
      ptStart.y = startY;
      const svgStart = ptStart.matrixTransform(inverse);

      const ptCurrent = rootSvg.createSVGPoint();
      ptCurrent.x = moveEvt.clientX;
      ptCurrent.y = moveEvt.clientY;
      const svgCurrent = ptCurrent.matrixTransform(inverse);

      const dx = svgCurrent.x - svgStart.x;
      const dy = svgCurrent.y - svgStart.y;

      const isLineShape = shape.type === 'Line' || shape.type === 'CAD::Shape::Line';
      const isDimShape = shape.type === 'Dimension' || shape.type === 'CAD::Annotation::Dimension';

      if (mode === 'move') {
        if (isLineShape || isDimShape) {
          updateShape(shape.componentId, { 
            x1: initial.x1 + dx, 
            y1: initial.y1 - dy,
            x2: initial.x2 + dx,
            y2: initial.y2 - dy 
          }, true);
        } else if (usesCenterCoordinates(shape.type)) {
          updateShape(shape.componentId, { cx: initial.cx + dx, cy: initial.cy - dy }, true);
        } else if (isLinearArrayGizmoType(shape.type)) {
          return;
        } else if (isPolylineShape) {
          const newPoints = initial.points.map((pt: any) => {
            const px = toFiniteNumber(pt[0], globalParams, 0) + dx;
            const py = toFiniteNumber(pt[1], globalParams, 0) - dy;
            return [px, py];
          });
          updateShape(shape.componentId, { points: newPoints }, true);
        } else {
          updateShape(shape.componentId, { x: initial.x + dx, y: initial.y - dy }, true);
        }
      } else if (mode === 'construct-length') {
        if (!constructLengthMeta) return;
        const nextLength = computeNextConstructLength({
          initialLength: constructLengthMeta.initialLength,
          dx,
          dy,
          rotDeg: constructLengthMeta.rotDeg,
          scaleFactor: constructLengthMeta.scaleFactor,
          min: constructLengthMeta.min,
          max: constructLengthMeta.max,
          step: constructLengthMeta.step,
        });
        updateShape(
          shape.componentId,
          {
            parameterOverrides: {
              ...(shape.parameterOverrides || {}),
              length: nextLength,
            },
          },
          true
        );
      } else if (mode === 'line-start') {
        updateShape(shape.componentId, { x1: initial.x1 + dx, y1: initial.y1 - dy }, true);
      } else if (mode === 'line-end') {
        updateShape(shape.componentId, { x2: initial.x2 + dx, y2: initial.y2 - dy }, true);
      } else if (mode === 'dim-start') {
        updateShape(shape.componentId, { x1: initial.x1 + dx, y1: initial.y1 - dy }, true);
      } else if (mode === 'dim-end') {
        updateShape(shape.componentId, { x2: initial.x2 + dx, y2: initial.y2 - dy }, true);
      } else if (mode.startsWith('poly-vertex-')) {
        const vIdx = parseInt(mode.replace('poly-vertex-', ''), 10);
        if (!isNaN(vIdx) && initial.points[vIdx]) {
          const newPoints = initial.points.map((pt: any, i: number) => {
            if (i === vIdx) {
              const px = toFiniteNumber(pt[0], globalParams, 0) + dx;
              const py = toFiniteNumber(pt[1], globalParams, 0) - dy;
              return [Math.round(px * 100) / 100, Math.round(py * 100) / 100];
            }
            return pt;
          });
          updateShape(shape.componentId, { points: newPoints }, true);
        }
      } else if (mode.startsWith('poly-midpoint-')) {
        const segIdx = parseInt(mode.replace('poly-midpoint-', ''), 10);
        if (!isNaN(segIdx) && initial.points[segIdx]) {
          const pA = initial.points[segIdx];
          const nextIdx = (segIdx + 1) % initial.points.length;
          const pB = initial.points[nextIdx];
          const mx = (toFiniteNumber(pA[0], globalParams, 0) + toFiniteNumber(pB[0], globalParams, 0)) / 2;
          const my = (toFiniteNumber(pA[1], globalParams, 0) + toFiniteNumber(pB[1], globalParams, 0)) / 2;
          
          const insertedIdx = segIdx + 1;
          const clonedPts = [...initial.points];
          clonedPts.splice(insertedIdx, 0, [Math.round((mx + dx) * 100) / 100, Math.round((my - dy) * 100) / 100]);
          updateShape(shape.componentId, { points: clonedPts }, true);
        }
      } else if (mode === 'dim-offset') {
        const vX = initial.x2 - initial.x1;
        const vY = initial.y2 - initial.y1;
        const len = Math.hypot(vX, vY);
        if (len > 0.001) {
          const dimLine = selectedEl?.querySelector('.dimension-main-line') as SVGLineElement | null;
          const scale = parseFloat(dimLine?.getAttribute('data-scale') || '1');
          const ux = vX / len;
          const uy = -vY / len;
          const nx = -uy;
          const ny = ux;
          const proj = dx * (-nx) + dy * (-ny);
          const deltaOffset = proj * 72 * scale;
          const newOffset = Math.round(initial.offset + deltaOffset);
          updateShape(shape.componentId, { offset: newOffset }, true);
        }
      } else if (mode === 'leader-anchor') {
        updateShape(shape.componentId, { 
          x: initial.x + dx, 
          y: initial.y - dy,
          dx: initial.dx - dx,
          dy: initial.dy + dy
        }, true);
      } else if (mode === 'leader-landing') {
        updateShape(shape.componentId, { 
          dx: initial.dx + dx, 
          dy: initial.dy - dy 
        }, true);
      } else {
        if (!supportsEightWayResize(shape.type)) return;
        if (isCircleShape) {
          let dr = 0;
          if (mode.includes('e')) dr = dx;
          else if (mode.includes('w')) dr = -dx;
          else if (mode.includes('s')) dr = dy;
          else if (mode.includes('n')) dr = -dy;
          
          let newR = initial.r + dr;
          if (newR < 0.1) newR = 0.1;
          updateShape(shape.componentId, { r: newR }, true);
        } else {
          let newX = initial.x;
          let newY = initial.y;
          let newW = initial.w;
          let newH = initial.h;

          const isViewport = shape.type === 'CAD::Viewport';

          if (mode.includes('w')) {
            newX = initial.x + dx;
            newW = initial.w - dx;
          }
          if (mode.includes('e')) {
            newW = initial.w + dx;
          }
          if (mode.includes('n')) {
            newH = initial.h - dy;
          }
          if (mode.includes('s')) {
            newY = initial.y - dy;
            newH = initial.h + dy;
          }

          const minSize = 0.1;
          if (newW < minSize) {
            if (mode.includes('w')) newX -= (minSize - newW);
            newW = minSize;
          }
          if (newH < minSize) {
            if (mode.includes('s')) newY -= (minSize - newH);
            newH = minSize;
          }

          const updatePayload: any = {};
          if (mode.includes('w')) updatePayload.x = newX;
          if (mode.includes('s')) updatePayload.y = newY;
          if (mode.includes('w') || mode.includes('e')) updatePayload.width = newW;
          if (mode.includes('n') || mode.includes('s')) updatePayload.height = newH;
          
          if (isViewport) {
            let scale = 1;
            const parts = (shape.scale || '1:1').split(':');
            if (parts.length === 2) {
              const n = parseFloat(parts[0]);
              const d = parseFloat(parts[1]);
              if (!isNaN(n) && !isNaN(d) && d !== 0) scale = n / d;
            }
            
            let cropX = initial.cropX || 0;
            let cropY = initial.cropY || 0;
            
            const effDx = newX - initial.x;
            const effDy = initial.y - newY; // Since newY = initial.y - dy
            
            if (mode.includes('w')) cropX += effDx / scale;
            if (mode.includes('s')) cropY -= effDy / scale;
            
            if (mode.includes('w')) updatePayload.cropX = cropX;
            if (mode.includes('s')) updatePayload.cropY = cropY;
          }

          if (Object.keys(updatePayload).length > 0) {
            updateShape(shape.componentId, updatePayload, true);
          }
        }
      }
    };

    const onUp = () => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      if (hasMoved) {
        // Finalize transient state
        updateShape(shape.componentId, {}, false);
      }
    };

    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
  };

  const handleDeleteVertex = (e: MouseEvent, index: number) => {
    e.stopPropagation();
    e.preventDefault();
    const shape = selectedShape();
    if (!shape || !Array.isArray(shape.points) || shape.points.length <= 2) return;
    const newPoints = shape.points.filter((_: any, i: number) => i !== index);
    updateShape(shape.componentId, { points: newPoints }, false);
  };

  const updateBounds = () => {
    const ids = selectionIds();
    if (ids.length === 0) {
      setBox(null);
      reqId = requestAnimationFrame(updateBounds);
      return;
    }

    const container = document.querySelector('[data-canvas-container]') as HTMLElement;
    const rootSvg = container?.querySelector('svg');
    if (!container || !rootSvg) {
      reqId = requestAnimationFrame(updateBounds);
      return;
    }

    const containerRect = container.getBoundingClientRect();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    
    let isLine = false;
    let p1, p2;
    let isLeader = false;
    let pAnchor, pLanding;
    let isDimension = false;
    let pDim1, pDim2, pDimOffset;
    let isPolyline = false;
    let polyPoints: { x: number; y: number; index: number }[] = [];
    let polyMidpoints: { x: number; y: number; index: number }[] = [];
    let isConstruct = false;
    let pConstructLength: { x: number; y: number; isExpressionDriven?: boolean } | undefined;
    let canResize = false;

    ids.forEach(id => {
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
          const shape = selectedShape();
          const constructId = shape?.constructId;
          const constructDoc = constructId ? nestedDocs()?.get(constructId) : undefined;
          const lengthParam = constructDoc?.parameters?.length;
          if (shape && constructDoc && isNumericParameter(lengthParam)) {
            const globalParams = resolveDocumentParameters(doc());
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
            const rawPairs = pointsAttr.trim().split(/\s+/).map(pair => pair.split(',').map(Number));
            const isClosed = polyNode.tagName.toLowerCase() === 'polygon';
            const screenPts: { x: number, y: number }[] = [];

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
                  index: i
                });
              }
            }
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
              const pts = pointsAttr.trim().split(/\s+/).map(pair => pair.split(',').map(Number));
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
      try { bbox = targetEl.getBBox(); } catch(e) { return; }
      
      const elCTM = targetEl.getScreenCTM();
      if (!elCTM) return;

      const tl = rootSvg.createSVGPoint(); tl.x = bbox.x; tl.y = bbox.y;
      const tr = rootSvg.createSVGPoint(); tr.x = bbox.x + bbox.width; tr.y = bbox.y;
      const bl = rootSvg.createSVGPoint(); bl.x = bbox.x; bl.y = bbox.y + bbox.height;
      const br = rootSvg.createSVGPoint(); br.x = bbox.x + bbox.width; br.y = bbox.y + bbox.height;

      if (typeof tl.matrixTransform === 'function') {
        [tl, tr, bl, br].map(p => p.matrixTransform(elCTM)).forEach(p => {
          minX = Math.min(minX, p.x);
          minY = Math.min(minY, p.y);
          maxX = Math.max(maxX, p.x);
          maxY = Math.max(maxY, p.y);
        });
      }
    });

    if (minX !== Infinity) {
      setBox({
        left: minX - containerRect.left,
        top: minY - containerRect.top,
        right: maxX - containerRect.left,
        bottom: maxY - containerRect.top,
        isLine, p1, p2,
        isLeader, pAnchor, pLanding,
        isDimension, pDim1, pDim2, pDimOffset,
        isPolyline,
        polyPoints,
        polyMidpoints,
        isConstruct,
        pConstructLength,
        canResize
      });
    } else {
      setBox(null);
    }

    reqId = requestAnimationFrame(updateBounds);
  };

  createTrackedEffect(() => {
    reqId = requestAnimationFrame(updateBounds);
    return () => {
      cancelAnimationFrame(reqId);
    };
  });

  return (
    <Show when={box()}>
      {(b) => (
        <div data-selection-gizmo="true" style={{ position: 'absolute', "pointer-events": 'none', "z-index": 100, left: 0, top: 0, width: '100%', height: '100%' }}>
          {/* Action Buttons */}
          <Show when={showActions()}>
            <div data-gizmo-actions="true">
              <div style={{ position: 'absolute', left: `${b().right - 24}px`, top: `${b().top - 36}px`, "pointer-events": 'auto' }}>
                <button 
                  data-gizmo-action="delete"
                  onClick={() => {
                    selectionIds().forEach(id => deleteShape(id));
                  }}
                  style={{ background: '#ef4444', color: 'white', border: 'none', "border-radius": '4px', width: '24px', height: '24px', cursor: 'pointer', display: 'flex', "align-items": 'center', "justify-content": 'center' }}
                  title="Delete shape"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path></svg>
                </button>
              </div>
              
              {!isLinearArrayGizmoType(selectedShape()?.type) && (
                <div style={{ position: 'absolute', left: `${b().right - 52}px`, top: `${b().top - 36}px`, "pointer-events": 'auto' }}>
                   <button 
                    data-gizmo-action="move"
                    onPointerDown={(e) => handleDrag(e, 'move')}
                    style={{ background: '#3b82f6', color: 'white', border: 'none', "border-radius": '4px', width: '24px', height: '24px', cursor: 'move', display: 'flex', "align-items": 'center', "justify-content": 'center' }}
                    title="Move shape"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="5 9 2 12 5 15"></polyline><polyline points="9 5 12 2 15 5"></polyline><polyline points="19 9 22 12 19 15"></polyline><polyline points="9 19 12 22 15 19"></polyline><line x1="2" y1="12" x2="22" y2="12"></line><line x1="12" y1="2" x2="12" y2="22"></line></svg>
                  </button>
                </div>
              )}

              {selectedShape()?.type === 'CAD::Viewport' && (
                <div style={{ position: 'absolute', left: `${b().right - 80}px`, top: `${b().top - 36}px`, "pointer-events": 'auto' }}>
                  <button 
                    data-gizmo-action="open-detail"
                    onClick={() => {
                      const shape = selectedShape();
                      if (shape && typeof shape.detail === 'string') {
                        let filename = shape.detail;
                        if (filename.startsWith('../')) filename = filename.substring(3);
                        if (filename !== 'inline-detail') {
                          window.dispatchEvent(new CustomEvent('dac-open-file', { detail: { filename } }));
                        }
                      }
                    }}
                    style={{ background: '#10b981', color: 'white', border: 'none', "border-radius": '4px', width: '24px', height: '24px', cursor: 'pointer', display: 'flex', "align-items": 'center', "justify-content": 'center' }}
                    title="Open Detail"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
                  </button>
                </div>
              )}
            </div>
          </Show>

          {/* Bounding Box Border (only for standard 2D shapes) */}
          <Show when={showBounds() && !b().isLine && !b().isLeader && !b().isDimension}>
            <div
              data-gizmo-bounds="true"
              style={{
                position: 'absolute',
                left: `${b().left}px`,
                top: `${b().top}px`,
                width: `${b().right - b().left}px`,
                height: `${b().bottom - b().top}px`,
                border: '2px solid #3b82f6',
              }}
            />
          </Show>

          <Show when={showHandles()}>
            {/* 8 Resize Handles (only for shapes that support box or radius resizing) */}
            {b().canResize && ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((dir) => {
              let hLeft = 0, hTop = 0;
              const cx = (b().left + b().right) / 2;
              const cy = (b().top + b().bottom) / 2;
              
              if (dir.includes('w')) hLeft = b().left;
              else if (dir.includes('e')) hLeft = b().right;
              else hLeft = cx;

              if (dir.includes('n')) hTop = b().top;
              else if (dir.includes('s')) hTop = b().bottom;
              else hTop = cy;

              return (
                <div 
                  data-gizmo-handle={dir}
                  onPointerDown={(e) => handleDrag(e, dir)}
                  style={{
                    position: 'absolute',
                    left: `${hLeft}px`,
                    top: `${hTop}px`,
                    width: '8px',
                    height: '8px',
                    background: 'white',
                    border: '1px solid #3b82f6',
                    transform: 'translate(-50%, -50%)',
                    "pointer-events": 'auto',
                    cursor: `${dir}-resize`
                  }} 
                />
              );
            })}

            {/* Line Handles */}
            {b().isLine && (
              <>
                {b().p1 && (
                  <div 
                    data-gizmo-handle="line-start"
                    onPointerDown={(e) => handleDrag(e, 'line-start')}
                    title="Line Start"
                    style={{
                      position: 'absolute', left: `${b().p1!.x}px`, top: `${b().p1!.y}px`, width: '8px', height: '8px',
                      background: 'white', border: '1px solid #3b82f6', transform: 'translate(-50%, -50%)',
                      "pointer-events": 'auto', cursor: 'pointer'
                    }} 
                  />
                )}
                {b().p2 && (
                  <div 
                    data-gizmo-handle="line-end"
                    onPointerDown={(e) => handleDrag(e, 'line-end')}
                    title="Line End"
                    style={{
                      position: 'absolute', left: `${b().p2!.x}px`, top: `${b().p2!.y}px`, width: '8px', height: '8px',
                      background: 'white', border: '1px solid #3b82f6', transform: 'translate(-50%, -50%)',
                      "pointer-events": 'auto', cursor: 'pointer'
                    }} 
                  />
                )}
              </>
            )}

            {/* Leader Handles */}
            {b().isLeader && (
              <>
                {b().pAnchor && (
                  <div 
                    data-gizmo-handle="leader-anchor"
                    onPointerDown={(e) => handleDrag(e, 'leader-anchor')}
                    title="Move Arrowhead"
                    style={{
                      position: 'absolute', left: `${b().pAnchor!.x}px`, top: `${b().pAnchor!.y}px`, width: '10px', height: '10px',
                      background: '#3b82f6', border: '1.5px solid white', "border-radius": '50%', transform: 'translate(-50%, -50%)',
                      "box-shadow": '0 2px 4px rgba(0,0,0,0.3)', "pointer-events": 'auto', cursor: 'crosshair'
                    }} 
                  />
                )}
                {b().pLanding && (
                  <div 
                    data-gizmo-handle="leader-landing"
                    onPointerDown={(e) => handleDrag(e, 'leader-landing')}
                    title="Move Note Landing"
                    style={{
                      position: 'absolute', left: `${b().pLanding!.x}px`, top: `${b().pLanding!.y}px`, width: '10px', height: '10px',
                      background: 'white', border: '1.5px solid #3b82f6', "border-radius": '2px', transform: 'translate(-50%, -50%)',
                      "box-shadow": '0 2px 4px rgba(0,0,0,0.3)', "pointer-events": 'auto', cursor: 'move'
                    }} 
                  />
                )}
              </>
            )}

            {/* Dimension Handles */}
            {b().isDimension && (
              <>
                {b().pDim1 && (
                  <div 
                    data-gizmo-handle="dim-start"
                    onPointerDown={(e) => handleDrag(e, 'dim-start')}
                    title="Dimension Start"
                    style={{
                      position: 'absolute', left: `${b().pDim1!.x}px`, top: `${b().pDim1!.y}px`, width: '8px', height: '8px',
                      background: 'white', border: '1.5px solid #06b6d4', transform: 'translate(-50%, -50%)',
                      "pointer-events": 'auto', cursor: 'crosshair', "box-shadow": '0 1px 3px rgba(0,0,0,0.3)'
                    }} 
                  />
                )}
                {b().pDim2 && (
                  <div 
                    data-gizmo-handle="dim-end"
                    onPointerDown={(e) => handleDrag(e, 'dim-end')}
                    title="Dimension End"
                    style={{
                      position: 'absolute', left: `${b().pDim2!.x}px`, top: `${b().pDim2!.y}px`, width: '8px', height: '8px',
                      background: 'white', border: '1.5px solid #06b6d4', transform: 'translate(-50%, -50%)',
                      "pointer-events": 'auto', cursor: 'crosshair', "box-shadow": '0 1px 3px rgba(0,0,0,0.3)'
                    }} 
                  />
                )}
                {b().pDimOffset && (
                  <div 
                    data-gizmo-handle="dim-offset"
                    onPointerDown={(e) => handleDrag(e, 'dim-offset')}
                    title="Drag to Adjust Offset"
                    style={{
                      position: 'absolute', left: `${b().pDimOffset!.x}px`, top: `${b().pDimOffset!.y}px`, width: '10px', height: '10px',
                      background: '#06b6d4', border: '1.5px solid white', transform: 'translate(-50%, -50%) rotate(45deg)',
                      "pointer-events": 'auto', cursor: 'move', "box-shadow": '0 2px 4px rgba(0,0,0,0.3)'
                    }} 
                  />
                )}
              </>
            )}

            {/* Polyline Vertex & Midpoint Handles */}
            {b().isPolyline && b().polyPoints && b().polyPoints!.length > 0 && (
              <PolylineGrips
                points={b().polyPoints!}
                midpoints={b().polyMidpoints || []}
                onDragVertex={(e, idx) => handleDrag(e, `poly-vertex-${idx}`)}
                onDragMidpoint={(e, idx) => handleDrag(e, `poly-midpoint-${idx}`)}
                onDeleteVertex={handleDeleteVertex}
              />
            )}

            {/* ConstructReference Length Handle */}
            {b().isConstruct && b().pConstructLength && (
              <div
                data-gizmo-handle="construct-length"
                data-expression-driven={b().pConstructLength!.isExpressionDriven ? 'true' : undefined}
                onPointerDown={(e) => handleDrag(e, 'construct-length')}
                title={
                  b().pConstructLength!.isExpressionDriven
                    ? 'Drag to override expression-driven length'
                    : 'Drag to adjust length'
                }
                style={{
                  position: 'absolute',
                  left: `${b().pConstructLength!.x}px`,
                  top: `${b().pConstructLength!.y}px`,
                  width: '10px',
                  height: '10px',
                  background: b().pConstructLength!.isExpressionDriven ? '#f59e0b' : '#10b981',
                  border: '1.5px solid white',
                  "border-radius": '50%',
                  transform: 'translate(-50%, -50%)',
                  "pointer-events": 'auto',
                  cursor: 'ew-resize',
                  "box-shadow": '0 2px 4px rgba(0,0,0,0.3)',
                }}
              />
            )}
          </Show>
        </div>
      )}
    </Show>
  );
}

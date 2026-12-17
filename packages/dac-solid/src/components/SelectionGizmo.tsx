import { createSignal, createTrackedEffect, Show } from 'solid-js';
import { resolvePlanParameters } from '@aeckit/dac-json-solver';
import { useDac } from '../hooks/useDac';
import { PolylineGrips } from './PolylineGrips';
import { WallGrips } from './WallGrips';
import { DoorGrips } from './DoorGrips';
import {
  inferConstructLengthAnchoring,
  isNumericParameter,
  toFiniteNumber,
} from '../utils/gizmoMath';
import { isLinearArrayGizmoType } from '../utils/gizmoCapabilities';
import { computeSelectionGizmoBox, type GizmoBoxState } from '../utils/gizmoBounds';
import { applyGizmoDragDelta, type ConstructLengthMeta } from '../utils/gizmoDrag';

export interface SelectionGizmoProps {
  showActions?: boolean;
  showHandles?: boolean;
  showBounds?: boolean;
}

export function SelectionGizmo(props?: SelectionGizmoProps) {
  const { selectionIds, deleteShape, updateShape, selectedShape, doc, nestedDocs, builder } = useDac();
  const showActions = () => props?.showActions !== false;
  const showHandles = () => props?.showHandles !== false;
  const showBounds = () => props?.showBounds !== false;
  const [box, setBox] = createSignal<GizmoBoxState | null>(null);

  let reqId: number;

  const handleDrag = (e: PointerEvent, mode: string) => {
    e.stopPropagation();
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;

    const shape = selectedShape();
    if (!shape) return;
    const globalParams = resolvePlanParameters(doc());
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
      offset: toFiniteNumber(shape.offset, globalParams, shape.type === 'CAD::Plan::Door' || shape.type === 'Door' ? 0 : 20),
      position: toFiniteNumber(shape.position, globalParams, 0),
      cropX: shape.cropX,
      cropY: shape.cropY,
      points: Array.isArray(shape.points) ? JSON.parse(JSON.stringify(shape.points)) : [],
    };

    let constructLengthMeta: ConstructLengthMeta | null = null;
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

      applyGizmoDragDelta({
        mode,
        shape,
        initial,
        dx: svgCurrent.x - svgStart.x,
        dy: svgCurrent.y - svgStart.y,
        globalParams,
        selectedEl,
        constructLengthMeta,
        doc: doc(),
        shiftKey: moveEvt.shiftKey,
        altKey: moveEvt.altKey,
        moveWallEndpoint: (id, end, x, y, opts) => builder().plan.moveWallEndpoint(id, end, x, y, opts),
        moveDoorAlongWall: (id, nextOffset, opts) => builder().plan.moveDoorAlongWall(id, nextOffset, opts),
        updateShape,
      });
    };

    const onUp = () => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      if (hasMoved) {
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
    const container = document.querySelector('[data-canvas-container]') as HTMLElement | null;
    const rootSvg = container?.querySelector('svg') as SVGSVGElement | null;

    if (ids.length === 0 || !container || !rootSvg) {
      if (ids.length === 0) setBox(null);
      reqId = requestAnimationFrame(updateBounds);
      return;
    }

    setBox(
      computeSelectionGizmoBox({
        ids,
        container,
        rootSvg,
        selectedShape: selectedShape(),
        doc: doc(),
        nestedDocs: nestedDocs(),
      })
    );
    reqId = requestAnimationFrame(updateBounds);
  };

  createTrackedEffect(() => {
    reqId = requestAnimationFrame(updateBounds);
    return () => cancelAnimationFrame(reqId);
  });

  return (
    <Show when={box()}>
      {(b) => (
        <div data-selection-gizmo="true" style={{ position: 'absolute', "pointer-events": 'none', "z-index": 100, left: 0, top: 0, width: '100%', height: '100%' }}>
          <Show when={showActions()}>
            <div data-gizmo-actions="true">
              <div style={{ position: 'absolute', left: `${b().right - 24}px`, top: `${b().top - 36}px`, "pointer-events": 'auto' }}>
                <button
                  data-gizmo-action="delete"
                  onClick={() => selectionIds().forEach((id) => deleteShape(id))}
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

          <Show when={showBounds() && !b().isLine && !b().isLeader && !b().isDimension && !b().isWall && !b().isDoor}>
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
            {b().canResize && ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((dir) => {
              const cx = (b().left + b().right) / 2;
              const cy = (b().top + b().bottom) / 2;
              const hLeft = dir.includes('w') ? b().left : dir.includes('e') ? b().right : cx;
              const hTop = dir.includes('n') ? b().top : dir.includes('s') ? b().bottom : cy;
              return (
                <div
                  data-gizmo-handle={dir}
                  onPointerDown={(e) => handleDrag(e, dir)}
                  style={{
                    position: 'absolute', left: `${hLeft}px`, top: `${hTop}px`,
                    width: '8px', height: '8px', background: 'white', border: '1px solid #3b82f6',
                    transform: 'translate(-50%, -50%)', "pointer-events": 'auto', cursor: `${dir}-resize`,
                  }}
                />
              );
            })}

            {b().isWall && b().wallP1 && b().wallP2 && (
              <WallGrips
                p1={b().wallP1!}
                p2={b().wallP2!}
                justification={b().wallJustification}
                onDragStart={(e) => handleDrag(e, 'wall-start')}
                onDragEnd={(e) => handleDrag(e, 'wall-end')}
              />
            )}

            {b().isDoor && b().doorCenter && b().doorStart && b().doorEnd && (
              <DoorGrips
                center={b().doorCenter!}
                start={b().doorStart!}
                end={b().doorEnd!}
                onDragSlide={(e) => handleDrag(e, 'door-slide')}
                onDragWidthStart={(e) => handleDrag(e, 'door-width-start')}
                onDragWidthEnd={(e) => handleDrag(e, 'door-width-end')}
                onFlipSwing={() => {
                  const s = selectedShape();
                  if (s) builder().plan.flipDoorSwing(s.componentId);
                }}
                onFlipHinge={() => {
                  const s = selectedShape();
                  if (s) builder().plan.flipDoorHinge(s.componentId);
                }}
              />
            )}

            {b().isLine && (
              <>
                {b().p1 && (
                  <div
                    data-gizmo-handle="line-start"
                    onPointerDown={(e) => handleDrag(e, 'line-start')}
                    title="Line Start"
                    style={{ position: 'absolute', left: `${b().p1!.x}px`, top: `${b().p1!.y}px`, width: '8px', height: '8px', background: 'white', border: '1px solid #3b82f6', transform: 'translate(-50%, -50%)', "pointer-events": 'auto', cursor: 'pointer' }}
                  />
                )}
                {b().p2 && (
                  <div
                    data-gizmo-handle="line-end"
                    onPointerDown={(e) => handleDrag(e, 'line-end')}
                    title="Line End"
                    style={{ position: 'absolute', left: `${b().p2!.x}px`, top: `${b().p2!.y}px`, width: '8px', height: '8px', background: 'white', border: '1px solid #3b82f6', transform: 'translate(-50%, -50%)', "pointer-events": 'auto', cursor: 'pointer' }}
                  />
                )}
              </>
            )}

            {b().isLeader && (
              <>
                {b().pAnchor && (
                  <div
                    data-gizmo-handle="leader-anchor"
                    onPointerDown={(e) => handleDrag(e, 'leader-anchor')}
                    title="Move Arrowhead"
                    style={{ position: 'absolute', left: `${b().pAnchor!.x}px`, top: `${b().pAnchor!.y}px`, width: '10px', height: '10px', background: '#3b82f6', border: '1.5px solid white', "border-radius": '50%', transform: 'translate(-50%, -50%)', "box-shadow": '0 2px 4px rgba(0,0,0,0.3)', "pointer-events": 'auto', cursor: 'crosshair' }}
                  />
                )}
                {b().pLanding && (
                  <div
                    data-gizmo-handle="leader-landing"
                    onPointerDown={(e) => handleDrag(e, 'leader-landing')}
                    title="Move Note Landing"
                    style={{ position: 'absolute', left: `${b().pLanding!.x}px`, top: `${b().pLanding!.y}px`, width: '10px', height: '10px', background: 'white', border: '1.5px solid #3b82f6', "border-radius": '2px', transform: 'translate(-50%, -50%)', "box-shadow": '0 2px 4px rgba(0,0,0,0.3)', "pointer-events": 'auto', cursor: 'move' }}
                  />
                )}
              </>
            )}

            {b().isDimension && (
              <>
                {b().pDim1 && (
                  <div
                    data-gizmo-handle="dim-start"
                    onPointerDown={(e) => handleDrag(e, 'dim-start')}
                    title="Dimension Start"
                    style={{ position: 'absolute', left: `${b().pDim1!.x}px`, top: `${b().pDim1!.y}px`, width: '8px', height: '8px', background: 'white', border: '1.5px solid #06b6d4', transform: 'translate(-50%, -50%)', "pointer-events": 'auto', cursor: 'crosshair', "box-shadow": '0 1px 3px rgba(0,0,0,0.3)' }}
                  />
                )}
                {b().pDim2 && (
                  <div
                    data-gizmo-handle="dim-end"
                    onPointerDown={(e) => handleDrag(e, 'dim-end')}
                    title="Dimension End"
                    style={{ position: 'absolute', left: `${b().pDim2!.x}px`, top: `${b().pDim2!.y}px`, width: '8px', height: '8px', background: 'white', border: '1.5px solid #06b6d4', transform: 'translate(-50%, -50%)', "pointer-events": 'auto', cursor: 'crosshair', "box-shadow": '0 1px 3px rgba(0,0,0,0.3)' }}
                  />
                )}
                {b().pDimOffset && (
                  <div
                    data-gizmo-handle="dim-offset"
                    onPointerDown={(e) => handleDrag(e, 'dim-offset')}
                    title="Drag to Adjust Offset"
                    style={{ position: 'absolute', left: `${b().pDimOffset!.x}px`, top: `${b().pDimOffset!.y}px`, width: '10px', height: '10px', background: '#06b6d4', border: '1.5px solid white', transform: 'translate(-50%, -50%) rotate(45deg)', "pointer-events": 'auto', cursor: 'move', "box-shadow": '0 2px 4px rgba(0,0,0,0.3)' }}
                  />
                )}
              </>
            )}

            {b().isPolyline && b().polyPoints && b().polyPoints!.length > 0 && (
              <PolylineGrips
                points={b().polyPoints!}
                midpoints={b().polyMidpoints || []}
                onDragVertex={(e, idx) => handleDrag(e, `poly-vertex-${idx}`)}
                onDragMidpoint={(e, idx) => handleDrag(e, `poly-midpoint-${idx}`)}
                onDeleteVertex={handleDeleteVertex}
              />
            )}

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
                  position: 'absolute', left: `${b().pConstructLength!.x}px`, top: `${b().pConstructLength!.y}px`,
                  width: '10px', height: '10px',
                  background: b().pConstructLength!.isExpressionDriven ? '#f59e0b' : '#10b981',
                  border: '1.5px solid white', "border-radius": '50%', transform: 'translate(-50%, -50%)',
                  "pointer-events": 'auto', cursor: 'ew-resize', "box-shadow": '0 2px 4px rgba(0,0,0,0.3)',
                }}
              />
            )}
          </Show>
        </div>
      )}
    </Show>
  );
}

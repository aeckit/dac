import { createSignal, createTrackedEffect, createMemo, onSettled, untrack, Show } from 'solid-js';
import { useDac } from '../hooks/useDac';
import { renderDetail, renderPlan, renderSheet } from '@aeckit/dac-renderer-svg';
import { SelectionGizmo } from './SelectionGizmo';

export interface DacCanvasProps {
  autoFit?: boolean;
  showGizmo?: boolean;
  showGizmoActions?: boolean;
  showGizmoHandles?: boolean;
  showGizmoBounds?: boolean;
}

export function DacCanvas(props?: DacCanvasProps) {
  const { doc, effectiveDoc, nestedDocs, selectionIds, setSelectionIds, zoom, setZoom, pan, setPan, activeSheetId, canvasTheme, triggerFitView, fitView, setSolverWarnings, isPlaying, setIsPlaying } = useDac();
  let containerRef!: HTMLDivElement;
  let contentRef!: HTMLDivElement;

  createTrackedEffect(() => {
    if (props?.autoFit) {
      const _ = doc();
      setTimeout(() => fitView(), 50);
      setTimeout(() => fitView(), 200);
    }
  });

  createTrackedEffect(() => {
    // Dependency on triggerFitView so it runs when triggered
    const trigger = triggerFitView();
    if (trigger > 0) {
      untrack(() => {
      if (!containerRef) return;
      const interactives = Array.from(containerRef.querySelectorAll('.interactive-component')) as Element[];
      if (interactives.length === 0) {
        setZoom(1);
        setPan({ x: 0, y: 0 });
        return;
      }

      const containerRect = containerRef.getBoundingClientRect();
      const currentPan = pan();
      const currentZoom = zoom();

      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      let hasValidBBox = false;

      interactives.forEach(el => {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return;
        hasValidBBox = true;

        const leftUnscaled = (rect.left - containerRect.left - currentPan.x) / currentZoom;
        const topUnscaled = (rect.top - containerRect.top - currentPan.y) / currentZoom;
        const rightUnscaled = (rect.right - containerRect.left - currentPan.x) / currentZoom;
        const bottomUnscaled = (rect.bottom - containerRect.top - currentPan.y) / currentZoom;

        if (leftUnscaled < minX) minX = leftUnscaled;
        if (topUnscaled < minY) minY = topUnscaled;
        if (rightUnscaled > maxX) maxX = rightUnscaled;
        if (bottomUnscaled > maxY) maxY = bottomUnscaled;
      });

      const targetW = maxX - minX;
      const targetH = maxY - minY;

      if (!hasValidBBox || targetW <= 0 || targetH <= 0) {
        setZoom(1);
        setPan({ x: 0, y: 0 });
        return;
      }

      const padding = 0.1; // 10% padding on each side
      const availW = containerRect.width * (1 - padding * 2);
      const availH = containerRect.height * (1 - padding * 2);

      let newZoom = Math.min(availW / targetW, availH / targetH);
      newZoom = Math.max(0.01, Math.min(10.0, newZoom)); // Keep within limits

      const centerX = minX + targetW / 2;
      const centerY = minY + targetH / 2;

      const newPanX = containerRect.width / 2 - centerX * newZoom;
      const newPanY = containerRect.height / 2 - centerY * newZoom;

      setZoom(newZoom);
      setPan({ x: newPanX, y: newPanY });
      });
    }
  });

  const renderedResult = createMemo(() => {
    const document = effectiveDoc();
    if (!document) return { svg: '', warnings: [] as any[] };
    const constructResolver = (id: string) => nestedDocs()?.get(id);

    try {
      if (document.type === 'CAD::Project') {
        const sheetId = activeSheetId();
        if (sheetId) {
          const sheetRef = document.sheets?.find((s: any) => s.sheetNumber === sheetId || s.id === sheetId) || sheetId;
          const sheet = typeof sheetRef === 'object' ? sheetRef : nestedDocs()?.get(sheetRef as string);
          if (sheet) {
             const viewportsMap = new Map();
             if (sheet.viewports) {
                sheet.viewports.forEach((vp: any) => {
                  const detailDoc = nestedDocs()?.get(vp.detail);
                  if (detailDoc) viewportsMap.set(vp.detail, detailDoc);
                });
             }
             const titleBlockDoc = sheet.titleBlockRef ? nestedDocs()?.get(sheet.titleBlockRef) : (document.defaultTitleBlockRef ? nestedDocs()?.get(document.defaultTitleBlockRef) : undefined);
             const paperSize = sheet.paperSize || document.defaultPaperSize || 'ARCH D';
             return renderSheet(sheet, document.titleBlockParameters, viewportsMap, titleBlockDoc, 0, 0, paperSize, constructResolver, canvasTheme());
          }
        }
        return { svg: '<svg><text x="50" y="50" fill="white">Select a sheet to view</text></svg>', warnings: [] as any[] };
      } else if (document.type === 'CAD::SheetConfiguration') {
        const viewportsMap = new Map();
        if (document.viewports) {
          document.viewports.forEach((vp: any) => {
            const detailDoc = nestedDocs()?.get(vp.detail);
            if (detailDoc) viewportsMap.set(vp.detail, detailDoc);
          });
        }
        const titleBlockDoc = document.titleBlockRef ? nestedDocs()?.get(document.titleBlockRef) : undefined;
        const paperSize = document.paperSize || 'ARCH D';
        return renderSheet(document, undefined, viewportsMap, titleBlockDoc, 0, 0, paperSize, constructResolver, canvasTheme());
      } else if (document.type === 'CAD::Plan') {
        return renderPlan(document as any, constructResolver, canvasTheme());
      } else {
        return renderDetail(document as any, 24, 18, constructResolver, canvasTheme());
      }
    } catch (e: any) {
      console.error('Render error:', e);
      return {
        svg: `<svg><text x="50" y="50" fill="red">Render Error: ${e.message}</text></svg>`,
        warnings: [{ message: `Render Error: ${e.message}` }]
      };
    }
  });

  const svgContent = () => renderedResult().svg;

  createTrackedEffect(() => {
    const warnings = renderedResult().warnings;
    if (setSolverWarnings) {
      setSolverWarnings(warnings || []);
    }
  });

  onSettled(() => {
    if (!containerRef) return;

    const handleContextMenu = (e: MouseEvent) => e.preventDefault();
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();

      const rect = containerRef.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const worldX = (mouseX - pan().x) / zoom();
      const worldY = (mouseY - pan().y) / zoom();

      const zoomSpeed = 0.0012;
      const factor = 1 - e.deltaY * zoomSpeed;
      const newZoom = Math.max(0.01, Math.min(10.0, zoom() * factor));
      setZoom(newZoom);

      setPan({
        x: mouseX - worldX * newZoom,
        y: mouseY - worldY * newZoom
      });
    };

    containerRef.addEventListener('contextmenu', handleContextMenu);
    containerRef.addEventListener('wheel', handleWheel, { passive: false });

    return () => {
      containerRef?.removeEventListener('contextmenu', handleContextMenu);
      containerRef?.removeEventListener('wheel', handleWheel);
    };
  });

  const handlePointerDown = (e: PointerEvent) => {
    // 1. PANNING (Middle or Right Click)
    if (e.button === 1 || e.button === 2) {
      const startX = e.clientX - pan().x;
      const startY = e.clientY - pan().y;
      containerRef.style.cursor = 'grabbing';

      const onPointerMove = (moveEvt: PointerEvent) => {
        setPan({
          x: moveEvt.clientX - startX,
          y: moveEvt.clientY - startY
        });
      };

      const onPointerUp = () => {
        document.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('pointerup', onPointerUp);
        containerRef.style.cursor = 'crosshair';
      };

      document.addEventListener('pointermove', onPointerMove);
      document.addEventListener('pointerup', onPointerUp);
      return;
    }

    // 2. SELECTION (Left Click)
    if (e.button === 0) {
      if (isPlaying()) {
        setIsPlaying(false);
      }
      const initialTarget = e.target as SVGElement;
      if (initialTarget.closest('[data-selection-gizmo]')) return;
      
      const startMouseX = e.clientX;
      const startMouseY = e.clientY;
      let isSelecting = false;
      let selectionBox: SVGRectElement | null = null;
      const rootSvg = contentRef.querySelector('svg');

      const onPointerMove = (moveEvt: PointerEvent) => {
        const dx = moveEvt.clientX - startMouseX;
        const dy = moveEvt.clientY - startMouseY;
        if (!isSelecting && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) {
          isSelecting = true;
          if (rootSvg) {
            selectionBox = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            selectionBox.setAttribute('stroke-width', '1');
            selectionBox.setAttribute('vector-effect', 'non-scaling-stroke');
            rootSvg.appendChild(selectionBox);
          }
        }

        if (isSelecting && selectionBox && rootSvg) {
          const ctm = rootSvg.getScreenCTM();
          if (ctm) {
            const inverse = ctm.inverse();
            const ptStart = rootSvg.createSVGPoint();
            ptStart.x = startMouseX;
            ptStart.y = startMouseY;
            const svgStart = ptStart.matrixTransform(inverse);

            const ptCurrent = rootSvg.createSVGPoint();
            ptCurrent.x = moveEvt.clientX;
            ptCurrent.y = moveEvt.clientY;
            const svgCurrent = ptCurrent.matrixTransform(inverse);

            const x = Math.min(svgStart.x, svgCurrent.x);
            const y = Math.min(svgStart.y, svgCurrent.y);
            const w = Math.abs(svgCurrent.x - svgStart.x);
            const h = Math.abs(svgCurrent.y - svgStart.y);

            selectionBox.setAttribute('x', String(x));
            selectionBox.setAttribute('y', String(y));
            selectionBox.setAttribute('width', String(w));
            selectionBox.setAttribute('height', String(h));
            
            const isLeftToRight = moveEvt.clientX >= startMouseX;
            if (isLeftToRight) {
              selectionBox.setAttribute('fill', 'rgba(59, 130, 246, 0.2)');
              selectionBox.setAttribute('stroke', 'rgba(59, 130, 246, 0.8)');
              selectionBox.removeAttribute('stroke-dasharray');
            } else {
              selectionBox.setAttribute('fill', 'rgba(34, 197, 94, 0.2)');
              selectionBox.setAttribute('stroke', 'rgba(34, 197, 94, 0.8)');
              selectionBox.setAttribute('stroke-dasharray', '4,4');
            }
          }
        }
      };

      const onPointerUp = (upEvt: PointerEvent) => {
        document.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('pointerup', onPointerUp);

        if (isSelecting) {
          if (selectionBox) {
            const boxRect = selectionBox.getBoundingClientRect();
            selectionBox.remove();
            
            const newSelection = new Set<string>();
            if (upEvt.shiftKey || upEvt.metaKey) {
              selectionIds().forEach((id: string) => newSelection.add(id));
            }

            const interactives = contentRef.querySelectorAll('.interactive-component');
            const isLeftToRight = upEvt.clientX >= startMouseX;
            
            interactives.forEach(group => {
              const groupRect = group.getBoundingClientRect();
              
              let isSelected = false;
              if (isLeftToRight) {
                isSelected = (
                  groupRect.left >= boxRect.left &&
                  groupRect.right <= boxRect.right &&
                  groupRect.top >= boxRect.top &&
                  groupRect.bottom <= boxRect.bottom
                );
              } else {
                isSelected = !(
                  groupRect.right < boxRect.left || 
                  groupRect.left > boxRect.right || 
                  groupRect.bottom < boxRect.top || 
                  groupRect.top > boxRect.bottom
                );
              }
              
              if (isSelected) {
                const cid = group.getAttribute('data-component-id');
                const cType = group.getAttribute('data-component-type');
                if (cid) {
                  const isProject = doc()?.type === 'CAD::Project';
                  if (isProject && cType === 'CAD::Viewport') {
                    // Block viewport selection in Project view
                  } else {
                    if (upEvt.shiftKey || upEvt.metaKey) {
                      if (newSelection.has(cid)) newSelection.delete(cid);
                      else newSelection.add(cid);
                    } else {
                      newSelection.add(cid);
                    }
                  }
                }
              }
            });
            
            setSelectionIds(Array.from(newSelection));
          }
        } else {
          // Just a click
          const interactiveGroup = initialTarget.closest('.interactive-component') as SVGGElement | null;
          
          if (interactiveGroup) {
            const cid = interactiveGroup.getAttribute('data-component-id');
            const cType = interactiveGroup.getAttribute('data-component-type');
            if (cid) {
              const isProject = doc()?.type === 'CAD::Project';
              if (isProject && cType === 'CAD::Viewport') {
                // Block viewport selection in Project view
                setSelectionIds([]);
              } else {
                if (upEvt.shiftKey || upEvt.metaKey) {
                  const current = new Set(selectionIds());
                  if (current.has(cid)) current.delete(cid);
                  else current.add(cid);
                  setSelectionIds(Array.from(current));
                } else {
                  setSelectionIds([cid]);
                }
              }
            }
          } else {
            setSelectionIds([]);
          }
        }
      };

      document.addEventListener('pointermove', onPointerMove);
      document.addEventListener('pointerup', onPointerUp);
    }
  };

  return (
    <div 
      ref={containerRef}
      data-canvas-container="true"
      style={{ width: '100%', height: '100%', overflow: 'hidden', "background-color": 'var(--app-bg-canvas, #0f172a)', position: 'relative', cursor: 'crosshair' }}
      onPointerDown={handlePointerDown}
    >
      <div 
        ref={contentRef}
        style={{ 
          "transform-origin": "0 0",
          transform: `translate(${pan().x}px, ${pan().y}px) scale(${zoom()})`,
          width: '100%',
          height: '100%'
        }}
        innerHTML={svgContent()}
      />
      <style>
        {`
          .interactive-component .viewport-boundary {
            stroke: var(--app-border, #94a3b8) !important;
            stroke-dasharray: 4,4 !important;
            stroke-width: 1px !important;
            vector-effect: non-scaling-stroke !important;
          }
        `}
      </style>
      <Show when={props?.showGizmo !== false}>
        <SelectionGizmo
          showActions={props?.showGizmoActions}
          showHandles={props?.showGizmoHandles}
          showBounds={props?.showGizmoBounds}
        />
      </Show>
    </div>
  );
}

export interface DoorGripsProps {
  center: { x: number; y: number };
  start: { x: number; y: number };
  end: { x: number; y: number };
  onDragSlide: (e: PointerEvent) => void;
  onDragWidthStart: (e: PointerEvent) => void;
  onDragWidthEnd: (e: PointerEvent) => void;
  onFlipSwing: () => void;
  onFlipHinge: () => void;
}

/**
 * Renders interactive grips for a selected CAD::Plan::Door:
 * - Center handle to slide the door along its host wall
 * - Start/End jamb handles to resize door width (snaps to standard widths)
 * - Quick Flip Swing & Flip Hinge buttons
 */
export function DoorGrips(props: DoorGripsProps) {
  return (
    <>
      <svg
        data-door-opening-line="true"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: '100%',
          height: '100%',
          overflow: 'visible',
          "pointer-events": 'none',
        }}
      >
        <line
          x1={props.start.x}
          y1={props.start.y}
          x2={props.end.x}
          y2={props.end.y}
          stroke="#f59e0b"
          stroke-width="1.5"
          stroke-dasharray="4 3"
        />
      </svg>

      <div
        data-gizmo-handle="door-width-start"
        onPointerDown={(e) => props.onDragWidthStart(e)}
        title="Resize door width (snaps to standard widths, Hold Shift for free)"
        style={{
          position: 'absolute',
          left: `${props.start.x}px`,
          top: `${props.start.y}px`,
          width: '8px',
          height: '8px',
          background: 'white',
          border: '2px solid #f59e0b',
          transform: 'translate(-50%, -50%)',
          "pointer-events": 'auto',
          cursor: 'ew-resize',
          "box-shadow": '0 1px 3px rgba(0,0,0,0.35)',
          "z-index": 12,
        }}
      />

      <div
        data-gizmo-handle="door-width-end"
        onPointerDown={(e) => props.onDragWidthEnd(e)}
        title="Resize door width (snaps to standard widths, Hold Shift for free)"
        style={{
          position: 'absolute',
          left: `${props.end.x}px`,
          top: `${props.end.y}px`,
          width: '8px',
          height: '8px',
          background: 'white',
          border: '2px solid #f59e0b',
          transform: 'translate(-50%, -50%)',
          "pointer-events": 'auto',
          cursor: 'ew-resize',
          "box-shadow": '0 1px 3px rgba(0,0,0,0.35)',
          "z-index": 12,
        }}
      />

      <div
        data-gizmo-handle="door-slide"
        onPointerDown={(e) => props.onDragSlide(e)}
        title="Slide door along host wall (snaps to midpoint & grids, Hold Shift for free)"
        style={{
          position: 'absolute',
          left: `${props.center.x}px`,
          top: `${props.center.y}px`,
          width: '12px',
          height: '12px',
          background: '#f59e0b',
          border: '2px solid white',
          "border-radius": '50%',
          transform: 'translate(-50%, -50%)',
          "pointer-events": 'auto',
          cursor: 'grab',
          "box-shadow": '0 1px 4px rgba(0,0,0,0.35)',
          "z-index": 13,
        }}
      />

      <div
        style={{
          position: 'absolute',
          left: `${props.center.x}px`,
          top: `${props.center.y - 28}px`,
          transform: 'translate(-50%, -100%)',
          display: 'flex',
          gap: '4px',
          "pointer-events": 'auto',
          "z-index": 14,
        }}
      >
        <button
          data-gizmo-action="door-flip-swing"
          onClick={(e) => {
            e.stopPropagation();
            props.onFlipSwing();
          }}
          title="Flip door swing side (inward / outward)"
          style={{
            background: '#0f172a',
            color: '#f8fafc',
            border: '1px solid #f59e0b',
            "border-radius": '4px',
            padding: '2px 6px',
            "font-size": '10px',
            "font-weight": '600',
            cursor: 'pointer',
            "white-space": 'nowrap',
          }}
        >
          Flip Swing
        </button>
        <button
          data-gizmo-action="door-flip-hinge"
          onClick={(e) => {
            e.stopPropagation();
            props.onFlipHinge();
          }}
          title="Flip door hinge side (start / end)"
          style={{
            background: '#0f172a',
            color: '#f8fafc',
            border: '1px solid #38bdf8',
            "border-radius": '4px',
            padding: '2px 6px',
            "font-size": '10px',
            "font-weight": '600',
            cursor: 'pointer',
            "white-space": 'nowrap',
          }}
        >
          Flip Hinge
        </button>
      </div>
    </>
  );
}

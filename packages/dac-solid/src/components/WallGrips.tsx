export interface WallGripsProps {
  p1: { x: number; y: number };
  p2: { x: number; y: number };
  justification?: string;
  onDragStart: (e: PointerEvent) => void;
  onDragEnd: (e: PointerEvent) => void;
}

/**
 * Renders 2-point start/end wall endpoint grips plus a dashed reference-line indicator
 * showing where the wall justifies against grids (e.g. exteriorFace).
 */
export function WallGrips(props: WallGripsProps) {
  return (
    <>
      <svg
        data-wall-justification-line={props.justification || 'default'}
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
          x1={props.p1.x}
          y1={props.p1.y}
          x2={props.p2.x}
          y2={props.p2.y}
          stroke="#06b6d4"
          stroke-width="1.5"
          stroke-dasharray="5 3"
        />
      </svg>

      <div
        data-gizmo-handle="wall-start"
        onPointerDown={(e) => props.onDragStart(e)}
        title="Wall Start (drag to snap to grids/corners, Hold Shift for ortho, Alt to detach corner)"
        style={{
          position: 'absolute',
          left: `${props.p1.x}px`,
          top: `${props.p1.y}px`,
          width: '10px',
          height: '10px',
          background: 'white',
          border: '2px solid #06b6d4',
          "border-radius": '50%',
          transform: 'translate(-50%, -50%)',
          "pointer-events": 'auto',
          cursor: 'crosshair',
          "box-shadow": '0 1px 4px rgba(0,0,0,0.35)',
          "z-index": 12,
        }}
      />

      <div
        data-gizmo-handle="wall-end"
        onPointerDown={(e) => props.onDragEnd(e)}
        title="Wall End (drag to snap to grids/corners, Hold Shift for ortho, Alt to detach corner)"
        style={{
          position: 'absolute',
          left: `${props.p2.x}px`,
          top: `${props.p2.y}px`,
          width: '10px',
          height: '10px',
          background: '#06b6d4',
          border: '2px solid white',
          "border-radius": '50%',
          transform: 'translate(-50%, -50%)',
          "pointer-events": 'auto',
          cursor: 'crosshair',
          "box-shadow": '0 1px 4px rgba(0,0,0,0.35)',
          "z-index": 12,
        }}
      />
    </>
  );
}

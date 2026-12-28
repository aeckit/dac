import type { DiagnosticWarning, GeometryPrimitive, SolvedGroup, SolvedPrimitive } from './types';
import type { BoundingBox } from './bounds';
import { evaluateExpression, evaluateStringTemplate } from './expressions';
import { isShapeVisible } from './visibility';

export function isGridType(type?: string): boolean {
  return type === 'CAD::Plan::Grid' || type === 'Grid';
}

export interface EvaluatedGrid {
  componentId: string;
  label: string;
  orientation: 'vertical' | 'horizontal' | 'angled';
  position?: number;
  start?: number;
  end?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  bubbles: 'both' | 'start' | 'end' | 'none';
  bubbleRadius?: number;
  overhang: number;
  color: string;
  strokeWidth: number;
  strokeDasharray: string;
  visible: boolean;
  warnings: DiagnosticWarning[];
}

export interface ExtractedGridsResult {
  grids: EvaluatedGrid[];
  gridsMap: Record<string, number>;
}

function toOptionalNumber(val: unknown, params: Record<string, any>): number | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  const evaluated = Number(evaluateExpression(val, params));
  return isNaN(evaluated) ? undefined : evaluated;
}

/**
 * Pass 1: Extract and evaluate CAD::Plan::Grid primitives so their positions can be
 * injected as `{grids.<label>}` tokens for walls and other plan geometry.
 */
export function extractPlanGrids(
  geometry: GeometryPrimitive[],
  params: Record<string, any>
): ExtractedGridsResult {
  const grids: EvaluatedGrid[] = [];
  const gridsMap: Record<string, number> = {};
  const seenLabels = new Set<string>();
  let autoIndex = 0;

  for (const shape of geometry) {
    if (!isGridType(shape.type)) continue;
    const s: any = shape;

    const visible = isShapeVisible(s, params);

    const warnings: DiagnosticWarning[] = [];
    const cid = String(s.componentId || `grid_${autoIndex++}`);
    if (!s.componentId) {
      warnings.push({ componentId: cid, message: 'Missing componentId. Interactivity may be unstable.' });
    }

    const label = evaluateStringTemplate(s.label ?? '', params) || String(autoIndex);
    if (seenLabels.has(label)) {
      warnings.push({ componentId: cid, message: `Duplicate grid label "${label}".` });
    }
    seenLabels.add(label);

    const orientation: 'vertical' | 'horizontal' | 'angled' =
      s.orientation === 'horizontal' || s.orientation === 'angled' ? s.orientation : 'vertical';

    const position = toOptionalNumber(s.position, params);
    const start = toOptionalNumber(s.start, params);
    const end = toOptionalNumber(s.end, params);
    const x1 = toOptionalNumber(s.x1, params);
    const y1 = toOptionalNumber(s.y1, params);
    const x2 = toOptionalNumber(s.x2, params);
    const y2 = toOptionalNumber(s.y2, params);

    if (orientation !== 'angled') {
      if (position === undefined) {
        warnings.push({ componentId: cid, message: `Grid "${label}" is missing a numeric position.` });
      } else if (gridsMap[label] === undefined) {
        gridsMap[label] = position;
      }
    }

    const overhang = toOptionalNumber(s.overhang, params) ?? 24;
    const bubbleRadius = toOptionalNumber(s.bubbleRadius, params);
    const rawColor = s.color !== undefined ? evaluateStringTemplate(s.color, params) : '';
    const color = rawColor === 'auto' ? '' : rawColor;
    const strokeWidth = toOptionalNumber(s.strokeWidth, params) ?? 0.75;
    const strokeDasharray =
      s.strokeDasharray !== undefined
        ? evaluateStringTemplate(s.strokeDasharray, params)
        : '6 3 1 3';
    const bubbles: 'both' | 'start' | 'end' | 'none' =
      s.bubbles === 'start' || s.bubbles === 'end' || s.bubbles === 'none' ? s.bubbles : 'both';

    grids.push({
      componentId: cid,
      label,
      orientation,
      position,
      start,
      end,
      x1,
      y1,
      x2,
      y2,
      bubbles,
      bubbleRadius,
      overhang,
      color,
      strokeWidth,
      strokeDasharray,
      visible,
      warnings,
    });
  }

  return { grids, gridsMap };
}

/**
 * Pass 3: Expand evaluated grids into centerline Line + end bubble Circle/Text primitives,
 * auto-spanning the plan's non-grid bounding box whenever `start`/`end` are omitted.
 */
export function expandPlanGrids(
  grids: EvaluatedGrid[],
  contentBounds: BoundingBox,
  scaleMultiplier: number
): SolvedGroup[] {
  const safeScale = scaleMultiplier > 0 ? scaleMultiplier : 1 / 48;
  const defaultBubbleR = 0.1875 / safeScale; // 3/16" radius on paper
  const minX = contentBounds.hasGeometry ? contentBounds.minX : 0;
  const maxX = contentBounds.hasGeometry ? contentBounds.maxX : 120;
  const minY = contentBounds.hasGeometry ? contentBounds.minY : 0;
  const maxY = contentBounds.hasGeometry ? contentBounds.maxY : 120;

  return grids.map((grid) => {
    let x1 = 0;
    let y1 = 0;
    let x2 = 0;
    let y2 = 0;

    if (grid.orientation === 'vertical') {
      const pos = grid.position ?? 0;
      x1 = pos;
      x2 = pos;
      y1 = grid.start ?? (minY - grid.overhang);
      y2 = grid.end ?? (maxY + grid.overhang);
    } else if (grid.orientation === 'horizontal') {
      const pos = grid.position ?? 0;
      y1 = pos;
      y2 = pos;
      x1 = grid.start ?? (minX - grid.overhang);
      x2 = grid.end ?? (maxX + grid.overhang);
    } else {
      x1 = grid.x1 ?? 0;
      y1 = grid.y1 ?? 0;
      x2 = grid.x2 ?? 120;
      y2 = grid.y2 ?? 0;
    }

    const shapes: SolvedPrimitive[] = [
      {
        type: 'CAD::Shape::Line',
        componentId: `${grid.componentId}_line`,
        x1,
        y1,
        x2,
        y2,
        color: grid.color || '#64748b',
        strokeWidth: grid.strokeWidth,
        strokeDasharray: grid.strokeDasharray,
      },
    ];

    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const ux = len > 1e-6 ? dx / len : 0;
    const uy = len > 1e-6 ? dy / len : 1;
    const r = grid.bubbleRadius ?? defaultBubbleR;

    const addBubble = (cx: number, cy: number, suffix: string) => {
      shapes.push(
        {
          type: 'CAD::Shape::Circle',
          componentId: `${grid.componentId}_bubble_${suffix}`,
          cx,
          cy,
          r,
          fill: 'none',
          color: grid.color || '#64748b',
          strokeWidth: Math.max(grid.strokeWidth, 1),
        },
        {
          type: 'CAD::Annotation::Text',
          componentId: `${grid.componentId}_label_${suffix}`,
          x: cx,
          y: cy,
          text: grid.label,
          textAnchor: 'middle',
          dominantBaseline: 'central',
          fontSize: 10,
          color: grid.color || '#64748b',
        }
      );
    };

    if (grid.bubbles === 'both' || grid.bubbles === 'start') {
      addBubble(x1 - ux * r, y1 - uy * r, 'start');
    }
    if (grid.bubbles === 'both' || grid.bubbles === 'end') {
      addBubble(x2 + ux * r, y2 + uy * r, 'end');
    }

    if (!grid.visible) {
      for (const s of shapes) {
        s.visible = false;
      }
    }

    return {
      componentId: grid.componentId,
      componentType: 'Grid',
      shapes,
      ...(grid.visible === false ? { visible: false } : {}),
      warnings: grid.warnings,
    };
  });
}

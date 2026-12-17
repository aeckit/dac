import { JsonBuilder } from '../JsonBuilder';
import type { GridOptions, WallDefaults, WallOptions } from '../types';

function nextGridLabel(geometry: any[], orientation: 'vertical' | 'horizontal' | 'angled'): string {
  const existingLabels = new Set(
    (geometry || [])
      .filter((g) => g?.type === 'CAD::Plan::Grid' || g?.type === 'Grid')
      .map((g) => String(g.label ?? ''))
  );

  if (orientation === 'horizontal') {
    let n = 1;
    while (existingLabels.has(String(n))) n++;
    return String(n);
  }

  let code = 65; // 'A'
  while (existingLabels.has(String.fromCharCode(code)) && code < 90) code++;
  return String.fromCharCode(code);
}

export class PlanOperations {
  constructor(private engine: JsonBuilder) {}

  public addWall(options?: WallOptions): any {
    const targetDoc = this.engine.getTargetDocument();
    const existingWalls = (targetDoc.geometry || []).filter(
      (g: any) => g?.type === 'CAD::Plan::Wall' || g?.type === 'Wall'
    ).length;
    const yOffset = existingWalls * 24;

    const wall: any = {
      type: 'CAD::Plan::Wall',
      componentId: this.engine.generateId('wall'),
      x1: 0,
      y1: yOffset,
      x2: 120,
      y2: yOffset,
      role: 'interior',
      thickness: 5.5,
      color: 'auto',
      strokeWidth: 2,
      ...options,
    };
    return this.engine.addShapeToTarget(wall);
  }

  public addGrid(options?: GridOptions): any {
    const targetDoc = this.engine.getTargetDocument();
    const orientation = options?.orientation ?? 'vertical';
    const sameAxisCount = (targetDoc.geometry || []).filter(
      (g: any) =>
        (g?.type === 'CAD::Plan::Grid' || g?.type === 'Grid') &&
        (g.orientation ?? 'vertical') === orientation
    ).length;

    const grid: any = {
      type: 'CAD::Plan::Grid',
      componentId: this.engine.generateId('grid'),
      label: options?.label ?? nextGridLabel(targetDoc.geometry || [], orientation),
      orientation,
      ...(orientation !== 'angled' ? { position: sameAxisCount * 120 } : { x1: 0, y1: 0, x2: 120, y2: 120 }),
      bubbles: 'both',
      ...options,
    };
    return this.engine.addShapeToTarget(grid);
  }

  public updateWallDefaults(patch: Partial<WallDefaults>): void {
    const targetDoc = this.engine.getTargetDocument();
    targetDoc.wallDefaults = {
      ...(targetDoc.wallDefaults || {}),
      ...patch,
    };
    this.engine.notifyChanged();
  }
}

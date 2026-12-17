import { JsonBuilder } from '../JsonBuilder';
import type { GridOptions, WallDefaults, WallOptions, WallType } from '../types';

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

  public upsertWallType(name: string, wallType: WallType): void {
    const targetDoc = this.engine.getTargetDocument();
    targetDoc.wallTypes = {
      ...(targetDoc.wallTypes || {}),
      [name]: wallType,
    };
    this.engine.notifyChanged();
  }

  public moveWallEndpoint(
    id: string,
    end: 'start' | 'end',
    nextX: number,
    nextY: number,
    options?: { moveConnectedCorners?: boolean; tolerance?: number; isTransient?: boolean }
  ): void {
    const targetDoc = this.engine.getTargetDocument();
    if (!Array.isArray(targetDoc.geometry)) {
      throw new Error(`Wall ${id} not found`);
    }

    let autoIndex = 0;
    const wallIndex = targetDoc.geometry.findIndex((g: any) => {
      const sid = g.componentId || `shape_${autoIndex++}`;
      return sid === id;
    });
    if (wallIndex === -1) {
      throw new Error(`Wall ${id} not found`);
    }

    const wall = targetDoc.geometry[wallIndex];
    const oldX = end === 'start' ? wall.x1 : wall.x2;
    const oldY = end === 'start' ? wall.y1 : wall.y2;

    const updatedWall =
      end === 'start'
        ? { ...wall, x1: nextX, y1: nextY }
        : { ...wall, x2: nextX, y2: nextY };
    targetDoc.geometry[wallIndex] = updatedWall;

    const moveConnected = options?.moveConnectedCorners ?? true;
    const tol = options?.tolerance ?? 1e-3;
    if (moveConnected && typeof oldX === 'number' && typeof oldY === 'number') {
      for (let i = 0; i < targetDoc.geometry.length; i++) {
        if (i === wallIndex) continue;
        const other = targetDoc.geometry[i];
        if (other?.type !== 'CAD::Plan::Wall' && other?.type !== 'Wall') continue;

        let changed = false;
        const nextOther = { ...other };
        if (
          typeof other.x1 === 'number' &&
          typeof other.y1 === 'number' &&
          Math.hypot(other.x1 - oldX, other.y1 - oldY) <= tol
        ) {
          nextOther.x1 = nextX;
          nextOther.y1 = nextY;
          changed = true;
        }
        if (
          typeof other.x2 === 'number' &&
          typeof other.y2 === 'number' &&
          Math.hypot(other.x2 - oldX, other.y2 - oldY) <= tol
        ) {
          nextOther.x2 = nextX;
          nextOther.y2 = nextY;
          changed = true;
        }
        if (changed) {
          targetDoc.geometry[i] = nextOther;
        }
      }
    }

    this.engine.notifyChanged(Boolean(options?.isTransient));
  }
}

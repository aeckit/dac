import { JsonBuilder } from '../JsonBuilder';

type CollectionKey = 'geometry' | 'viewports' | 'titleblocks';

const COLLECTION_PREFIXES: Array<{ key: CollectionKey; prefix: string }> = [
  { key: 'geometry', prefix: 'shape_' },
  { key: 'viewports', prefix: 'vp_' },
  { key: 'titleblocks', prefix: 'tb_' },
];

function findComponentIndex(items: any[], prefix: string, id: string): number {
  let autoIndex = 0;
  return items.findIndex((item: any) => {
    const sid = item.componentId || `${prefix}${autoIndex++}`;
    return sid === id;
  });
}

function filterOutComponent(items: any[], prefix: string, id: string): any[] {
  let autoIndex = 0;
  return items.filter((item: any) => {
    const sid = item.componentId || `${prefix}${autoIndex++}`;
    return sid !== id;
  });
}

export class ComponentOperations {
  constructor(private engine: JsonBuilder) {}

  private getSearchDocs(): any[] {
    return [this.engine.getTargetDocument(), ...this.engine.getNestedDocs().values()];
  }

  public updateComponent(id: string, properties: Partial<any>, isTransient: boolean = false): void {
    for (const doc of this.getSearchDocs()) {
      for (const { key, prefix } of COLLECTION_PREFIXES) {
        if (!Array.isArray(doc?.[key])) continue;
        const idx = findComponentIndex(doc[key], prefix, id);
        if (idx !== -1) {
          doc[key][idx] = { ...doc[key][idx], ...properties };
          this.engine.notifyChanged(isTransient);
          return;
        }
      }
    }

    throw new Error(`Component ${id} not found`);
  }

  public replaceComponentWithShapes(id: string, newShapes: any[]): void {
    for (const doc of this.getSearchDocs()) {
      if (!Array.isArray(doc?.geometry)) continue;
      const idx = findComponentIndex(doc.geometry, 'shape_', id);
      if (idx !== -1) {
        doc.geometry.splice(idx, 1, ...newShapes);
        this.engine.notifyChanged();
        return;
      }
    }

    throw new Error(`Component ${id} not found for replacement`);
  }

  public deleteComponent(id: string): void {
    for (const doc of this.getSearchDocs()) {
      for (const { key, prefix } of COLLECTION_PREFIXES) {
        if (Array.isArray(doc?.[key])) {
          doc[key] = filterOutComponent(doc[key], prefix, id);
        }
      }
    }

    this.engine.notifyChanged();
  }
}

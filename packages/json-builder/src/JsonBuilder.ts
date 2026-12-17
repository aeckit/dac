import { VisualizerDocument, RectangleOptions, LineOptions, TextOptions, ImageOptions, ViewportOptions, LeaderOptions, DimensionOptions, PolylineOptions, WallOptions, GridOptions, DoorOptions, ArcOptions } from './types';
import { ShapeOperations } from './operations/ShapeOperations';
import { ViewportOperations } from './operations/ViewportOperations';
import { ComponentOperations } from './operations/ComponentOperations';
import { PlanOperations } from './operations/PlanOperations';
import { GeometryPrimitiveSchema, generateId } from '@aeckit/dac-schema';

const XY_ORIGIN_TYPES = new Set([
  'Rectangle',
  'CAD::Shape::Rectangle',
  'Text',
  'CAD::Annotation::Text',
  'Leader',
  'CAD::Annotation::Leader',
  'Image',
  'CAD::Shape::Image',
  'CAD::Annotation::Image',
  'ConstructReference',
]);

const CENTER_ORIGIN_TYPES = new Set([
  'Circle',
  'CAD::Shape::Circle',
  'Arc',
  'CAD::Shape::Arc',
  'Polygon',
  'CAD::Shape::Polygon',
  'ArcText',
  'CAD::Annotation::ArcText',
]);

const DIMENSION_TYPES = new Set([
  'Dimension',
  'CAD::Annotation::Dimension',
]);

function applyDefaultCoordinates(shape: any, defaultOffset: number): void {
  if (XY_ORIGIN_TYPES.has(shape.type)) {
    if (shape.x === undefined) shape.x = defaultOffset;
    if (shape.y === undefined) shape.y = defaultOffset;
  } else if (CENTER_ORIGIN_TYPES.has(shape.type)) {
    if (shape.cx === undefined) shape.cx = defaultOffset;
    if (shape.cy === undefined) shape.cy = defaultOffset;
  } else if (DIMENSION_TYPES.has(shape.type)) {
    if (shape.x1 === undefined) shape.x1 = defaultOffset;
    if (shape.y1 === undefined) shape.y1 = defaultOffset;
    if (shape.x2 === undefined) shape.x2 = defaultOffset + 4;
    if (shape.y2 === undefined) shape.y2 = defaultOffset;
  }
}

export class JsonBuilder extends EventTarget {
  private document: any = null;
  private nestedDocs: Map<string, any> = new Map();
  private activeSheetId: string | null = null;

  public readonly shapes: ShapeOperations;
  public readonly viewports: ViewportOperations;
  public readonly components: ComponentOperations;
  public readonly plan: PlanOperations;

  constructor() {
    super();
    this.shapes = new ShapeOperations(this);
    this.viewports = new ViewportOperations(this);
    this.components = new ComponentOperations(this);
    this.plan = new PlanOperations(this);
  }

  public setDocument(doc: VisualizerDocument, nestedDocs?: Map<string, any>, suppressEvent: boolean = false) {
    this.document = JSON.parse(JSON.stringify(doc));
    if (nestedDocs) {
      this.nestedDocs = new Map();
      nestedDocs.forEach((val, key) => {
        this.nestedDocs.set(key, JSON.parse(JSON.stringify(val)));
      });
    }
    if (!suppressEvent) {
      this.notifyChanged();
    }
  }

  public getDocument(): VisualizerDocument | null {
    return this.document;
  }

  public getNestedDocs(): Map<string, any> {
    return this.nestedDocs;
  }

  public setActiveSheetId(sheetId: string | null) {
    this.activeSheetId = sheetId;
  }

  public generateId(prefix: string): string {
    return generateId(prefix);
  }

  public getTargetDocument(): any {
    if (!this.document) throw new Error("No document loaded");
    
    if (this.document.type === 'CAD::Project') {
      if (!this.activeSheetId) throw new Error("No active sheet selected in project");
      
      const sheetRef = this.document.sheets?.[this.activeSheetId] || this.document.sheets?.find((s: any) => s.id === this.activeSheetId) || this.activeSheetId;
      const sheet = this.nestedDocs.get(sheetRef as string) || (typeof sheetRef === 'object' ? sheetRef : null);
      
      if (!sheet) throw new Error("Active sheet not found");
      return sheet;
    }
    
    if (
      this.document.type !== 'CAD::Detail' &&
      this.document.type !== 'CAD::Plan' &&
      this.document.type !== 'CAD::TitleBlock' &&
      this.document.type !== 'CAD::SheetConfiguration' &&
      this.document.type !== 'CAD::Construct'
    ) {
      throw new Error(`Cannot add shape to document of type ${this.document.type}`);
    }

    return this.document;
  }

  public addShapeToTarget(shape: any): any {
    const targetDoc = this.getTargetDocument();
    if (!targetDoc.geometry) {
      targetDoc.geometry = [];
    }
    
    const defaultOffset = targetDoc.geometry.length * 0.5;
    applyDefaultCoordinates(shape, defaultOffset);
    
    // Parse through schema to strip invalid fields and inject defaults
    const parsedShape = GeometryPrimitiveSchema.parse(shape);
    
    targetDoc.geometry.push(parsedShape);
    this.notifyChanged();
    return parsedShape;
  }

  // Delegated backwards-compatible aliases
  public addRectangle(options?: RectangleOptions): any { return this.shapes.addRectangle(options); }
  public addLine(options?: LineOptions): any { return this.shapes.addLine(options); }
  public addCircle(options?: any): any { return this.shapes.addCircle(options); }
  public addArc(options?: ArcOptions): any { return this.shapes.addArc(options); }
  public addText(options?: TextOptions): any { return this.shapes.addText(options); }
  public addLeader(options?: LeaderOptions): any { return this.shapes.addLeader(options); }
  public addDimension(options?: DimensionOptions): any { return this.shapes.addDimension(options); }
  public addImage(options?: ImageOptions): any { return this.shapes.addImage(options); }
  public addPolyline(points: [number, number][], options?: PolylineOptions): any { return this.shapes.addPolyline(points, options); }
  public addWall(options?: WallOptions): any { return this.plan.addWall(options); }
  public addGrid(options?: GridOptions): any { return this.plan.addGrid(options); }
  public addDoor(options?: DoorOptions): any { return this.plan.addDoor(options); }
  public addViewport(options?: ViewportOptions): any { return this.viewports.addViewport(options); }
  public updateComponent(id: string, properties: Partial<any>, isTransient = false): void { return this.components.updateComponent(id, properties, isTransient); }
  public deleteComponent(id: string): void { return this.components.deleteComponent(id); }
  public replaceComponentWithShapes(id: string, newShapes: any[]): void { return this.components.replaceComponentWithShapes(id, newShapes); }

  public mutateDocument(mutator: (doc: any) => void): void {
    if (this.document) {
      mutator(this.document);
      this.notifyChanged();
    }
  }

  public mutateActiveSheet(mutator: (sheet: any) => void): void {
    try {
      const sheet = this.getTargetDocument();
      if (sheet) {
        mutator(sheet);
        this.notifyChanged();
      }
    } catch (e) {
      console.warn('mutateActiveSheet failed:', e);
    }
  }

  public notifyChanged(isTransient: boolean = false) {
    this.dispatchEvent(new CustomEvent('document_changed', { 
      detail: { 
        document: this.document, 
        nestedDocs: this.nestedDocs.size > 0 ? this.nestedDocs : undefined,
        isTransient 
      } 
    }));
  }
}

// Alias for seamless backward compatibility during Strangler Fig migration
export const DacEngine = JsonBuilder;

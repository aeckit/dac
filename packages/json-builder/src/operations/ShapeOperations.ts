import { JsonBuilder } from '../JsonBuilder';
import { RectangleOptions, LineOptions, TextOptions, ImageOptions, CircleOptions, ArcOptions, LeaderOptions, DimensionOptions, PolylineOptions } from '../types';

export class ShapeOperations {
  constructor(private engine: JsonBuilder) {}

  public addRectangle(options?: RectangleOptions): any {
    const shape = {
      type: 'CAD::Shape::Rectangle',
      componentId: this.engine.generateId('rect'),
      color: 'auto',
      strokeWidth: 1,
      strokeDasharray: 'none',
      fill: 'transparent',
      hatch: '',
      ...options
    };
    return this.engine.addShapeToTarget(shape);
  }

  public addLine(options?: LineOptions): any {
    const shape: any = {
      type: 'CAD::Shape::Line',
      componentId: this.engine.generateId('line'),
      color: 'auto',
      strokeWidth: 1,
      strokeDasharray: 'none',
      ...options
    };
    return this.engine.addShapeToTarget(shape);
  }

  public addCircle(options?: CircleOptions): any {
    const shape: any = {
      type: 'CAD::Shape::Circle',
      componentId: this.engine.generateId('circle'),
      color: 'auto',
      strokeWidth: 1,
      strokeDasharray: 'none',
      fill: 'transparent',
      ...options
    };
    return this.engine.addShapeToTarget(shape);
  }

  public addArc(options?: ArcOptions): any {
    const shape: any = {
      type: 'CAD::Shape::Arc',
      componentId: this.engine.generateId('arc'),
      r: 5,
      startAngle: 0,
      endAngle: 90,
      sweepDirection: 'ccw',
      color: 'auto',
      strokeWidth: 1,
      strokeDasharray: 'none',
      ...options
    };
    return this.engine.addShapeToTarget(shape);
  }

  public addText(options?: TextOptions): any {
    const shape = {
      type: 'CAD::Annotation::Text',
      componentId: this.engine.generateId('text'),
      color: 'auto',
      fontSize: 12,
      ...options
    };
    return this.engine.addShapeToTarget(shape);
  }

  public addLeader(options?: LeaderOptions): any {
    const shape = {
      type: 'CAD::Annotation::Leader',
      componentId: this.engine.generateId('leader'),
      x: 0,
      y: 0,
      dx: 0.75,
      dy: 0.5,
      shoulderLength: 0.25,
      strokeWidth: 1.5,
      strokeDasharray: 'none',
      color: 'auto',
      fontSize: 11,
      text: 'Note',
      ...options
    };
    return this.engine.addShapeToTarget(shape);
  }

  public addDimension(options?: DimensionOptions): any {
    const shape = {
      type: 'CAD::Annotation::Dimension',
      componentId: this.engine.generateId('dim'),
      x1: 0,
      y1: 0,
      x2: 4,
      y2: 0,
      offset: 20,
      color: 'auto',
      ...options
    };
    return this.engine.addShapeToTarget(shape);
  }

  public addImage(options?: ImageOptions): any {
    const shape = {
      type: 'CAD::Shape::Image',
      componentId: this.engine.generateId('img'),
      ...options
    };
    return this.engine.addShapeToTarget(shape);
  }

  public addPolyline(points: [number, number][], options?: PolylineOptions): any {
    const shape = {
      type: 'CAD::Shape::Polyline',
      componentId: this.engine.generateId('polyline'),
      points,
      closed: false,
      color: 'auto',
      strokeWidth: 1,
      strokeDasharray: 'none',
      ...options
    };
    return this.engine.addShapeToTarget(shape);
  }
}

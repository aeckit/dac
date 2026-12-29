import { z } from 'zod';
import {
  BaseShapeSchema,
  NumOrExprSchema,
  TextAnchorSchema,
  DominantBaselineSchema,
  ArcTextDirectionSchema,
  type BaseShape,
} from './baseShape';
import {
  GridSchema,
  WallSchema,
  DoorSchema,
  type GridPrimitive,
  type WallPrimitive,
  type DoorPrimitive,
} from './planPrimitives';

export const RectangleSchema = BaseShapeSchema.extend({
  type: z.union([z.literal('CAD::Shape::Rectangle'), z.literal('Rectangle')]),
  x: z.number().default(0),
  y: z.number().default(0),
  width: z.number().default(10),
  height: z.number().default(10),
  fill: z.string().optional(),
  hatch: z.string().optional(),
  hatchScale: NumOrExprSchema.optional(),
}).strict();

export const LineSchema = BaseShapeSchema.extend({
  type: z.union([z.literal('CAD::Shape::Line'), z.literal('Line')]),
  x1: z.number().default(0),
  y1: z.number().default(0),
  x2: z.number().default(10),
  y2: z.number().default(10),
}).strict();

export const CircleSchema = BaseShapeSchema.extend({
  type: z.union([z.literal('CAD::Shape::Circle'), z.literal('Circle')]),
  cx: z.number().default(0),
  cy: z.number().default(0),
  r: z.number().default(5),
  fill: z.string().optional(),
}).strict();

export const ArcSweepDirectionSchema = z.enum(['ccw', 'cw']);
export type ArcSweepDirection = z.infer<typeof ArcSweepDirectionSchema>;

export const ArcSchema = BaseShapeSchema.extend({
  type: z.union([z.literal('CAD::Shape::Arc'), z.literal('Arc')]),
  cx: NumOrExprSchema.default(0),
  cy: NumOrExprSchema.default(0),
  r: NumOrExprSchema.default(5),
  startAngle: NumOrExprSchema.default(0),
  endAngle: NumOrExprSchema.default(90),
  sweepDirection: ArcSweepDirectionSchema.default('ccw').optional(),
  fill: z.string().optional(),
}).strict();

export const PolygonSchema = BaseShapeSchema.extend({
  type: z.union([z.literal('CAD::Shape::Polygon'), z.literal('Polygon')]),
  cx: NumOrExprSchema.optional(),
  cy: NumOrExprSchema.optional(),
  r: NumOrExprSchema,
  sides: NumOrExprSchema.optional(),
  innerRadius: NumOrExprSchema.optional(),
  fill: z.string().optional(),
  hatch: z.string().optional(),
  hatchScale: NumOrExprSchema.optional(),
  cornerRadius: NumOrExprSchema.optional(),
}).strict();

export const TextSchema = BaseShapeSchema.extend({
  type: z.union([z.literal('CAD::Annotation::Text'), z.literal('Text')]),
  x: z.number().default(0),
  y: z.number().default(0),
  text: z.string().default('Text'),
  fontSize: NumOrExprSchema.optional(),
  textAnchor: TextAnchorSchema.optional(),
  dominantBaseline: DominantBaselineSchema.optional(),
  fontFamily: z.string().optional(),
  fontWeight: NumOrExprSchema.optional(),
  letterSpacing: NumOrExprSchema.optional(),
}).strict();

export const ArcTextSchema = BaseShapeSchema.extend({
  type: z.union([z.literal('CAD::Annotation::ArcText'), z.literal('ArcText')]),
  cx: NumOrExprSchema.optional(),
  cy: NumOrExprSchema.optional(),
  r: NumOrExprSchema,
  text: z.string().default(''),
  centerAngle: NumOrExprSchema.optional(),
  spanAngle: NumOrExprSchema.optional(),
  direction: ArcTextDirectionSchema.optional(),
  fontSize: NumOrExprSchema.optional(),
  dominantBaseline: DominantBaselineSchema.optional(),
  fontFamily: z.string().optional(),
  fontWeight: NumOrExprSchema.optional(),
  letterSpacing: NumOrExprSchema.optional(),
  textLength: NumOrExprSchema.optional(),
}).strict();

export const DimensionSchema = BaseShapeSchema.extend({
  type: z.union([z.literal('CAD::Annotation::Dimension'), z.literal('Dimension')]),
  x1: z.number().default(0),
  y1: z.number().default(0),
  x2: z.number().default(10),
  y2: z.number().default(0),
  offset: NumOrExprSchema.default(20),
  text: z.string().optional(),
  textOverride: z.string().optional(),
  prefix: z.string().optional(),
  suffix: z.string().optional(),
  secondaryText: z.string().optional(),
  textPosition: z.union([z.literal('above'), z.literal('below')]).default('above').optional(),
  format: z.union([z.literal('decimal'), z.literal('architectural')]).optional(),
  fontSize: NumOrExprSchema.default(11).optional(),
}).strict();

export const LeaderSchema = BaseShapeSchema.extend({
  type: z.union([z.literal('CAD::Annotation::Leader'), z.literal('Leader')]),
  x: z.number().default(0),
  y: z.number().default(0),
  dx: z.number().default(0.75),
  dy: z.number().default(0.5),
  shoulderLength: z.number().default(0.25).optional(),
  strokeWidth: NumOrExprSchema.default(1).optional(),
  strokeDasharray: z.string().default('none').optional(),
  color: z.string().default('auto').optional(),
  fontSize: NumOrExprSchema.default(11).optional(),
  text: z.string().default('Note'),
}).strict();

export const ImageSchema = BaseShapeSchema.extend({
  type: z.union([z.literal('CAD::Shape::Image'), z.literal('Image')]),
  x: z.number().default(0),
  y: z.number().default(0),
  width: z.number().default(10),
  height: z.number().default(10),
  href: z.string().optional(),
  cropX: z.number().optional(),
  cropY: z.number().optional(),
  imgWidth: z.number().optional(),
  imgHeight: z.number().optional(),
  lockAspectRatio: z.boolean().optional(),
}).strict();

export const PolylineSchema = BaseShapeSchema.extend({
  type: z.union([z.literal('CAD::Shape::Polyline'), z.literal('Polyline')]),
  points: z.array(z.tuple([NumOrExprSchema, NumOrExprSchema])).min(2),
  closed: z.boolean().default(false).optional(),
  cornerRadius: NumOrExprSchema.optional(),
  fill: z.string().optional(),
  hatch: z.string().optional(),
  hatchScale: NumOrExprSchema.optional(),
}).strict();

export const ConstructReferenceSchema = BaseShapeSchema.extend({
  type: z.literal('ConstructReference'),
  x: NumOrExprSchema.default(0),
  y: NumOrExprSchema.default(0),
  constructId: z.string().optional(),
  parameterOverrides: z.record(z.any()).optional(),
}).strict();

const AnyOtherSchema = z.object({
  type: z.string(),
}).passthrough();

export type ArcPrimitive = z.infer<typeof ArcSchema>;
export type PolylinePrimitive = z.infer<typeof PolylineSchema>;
export type PolygonPrimitive = z.infer<typeof PolygonSchema>;
export type ArcTextPrimitive = z.infer<typeof ArcTextSchema>;

export interface LinearArrayPrimitive extends BaseShape {
  type: 'CAD::Array::Linear' | 'LinearArray';
  count: number | string;
  dx?: number | string;
  dy?: number | string;
  items: GeometryPrimitive[];
}

export interface PolarArrayPrimitive extends BaseShape {
  type: 'CAD::Array::Polar' | 'PolarArray';
  cx?: number | string;
  cy?: number | string;
  count: number | string;
  startAngle?: number | string;
  sweepAngle?: number | string;
  includeEnd?: boolean;
  rotateItems?: boolean;
  items: GeometryPrimitive[];
}

export type GeometryPrimitive =
  | z.infer<typeof RectangleSchema>
  | z.infer<typeof LineSchema>
  | z.infer<typeof CircleSchema>
  | ArcPrimitive
  | PolygonPrimitive
  | PolylinePrimitive
  | GridPrimitive
  | WallPrimitive
  | DoorPrimitive
  | z.infer<typeof TextSchema>
  | ArcTextPrimitive
  | z.infer<typeof DimensionSchema>
  | z.infer<typeof LeaderSchema>
  | z.infer<typeof ImageSchema>
  | z.infer<typeof ConstructReferenceSchema>
  | LinearArrayPrimitive
  | PolarArrayPrimitive
  | z.infer<typeof AnyOtherSchema>;

export const LinearArraySchema: z.ZodType<LinearArrayPrimitive> = BaseShapeSchema.extend({
  type: z.union([z.literal('CAD::Array::Linear'), z.literal('LinearArray')]),
  count: NumOrExprSchema,
  dx: NumOrExprSchema.optional(),
  dy: NumOrExprSchema.optional(),
  items: z.array(z.lazy(() => GeometryPrimitiveSchema)).min(1),
}).strict();

export const PolarArraySchema: z.ZodType<PolarArrayPrimitive> = BaseShapeSchema.extend({
  type: z.union([z.literal('CAD::Array::Polar'), z.literal('PolarArray')]),
  cx: NumOrExprSchema.optional(),
  cy: NumOrExprSchema.optional(),
  count: NumOrExprSchema,
  startAngle: NumOrExprSchema.optional(),
  sweepAngle: NumOrExprSchema.optional(),
  includeEnd: z.boolean().optional(),
  rotateItems: z.boolean().optional(),
  items: z.array(z.lazy(() => GeometryPrimitiveSchema)).min(1),
}).strict();

export const GeometryPrimitiveSchema: z.ZodType<GeometryPrimitive> = z.union([
  RectangleSchema,
  LineSchema,
  CircleSchema,
  ArcSchema,
  PolygonSchema,
  PolylineSchema,
  GridSchema,
  WallSchema,
  DoorSchema,
  TextSchema,
  ArcTextSchema,
  DimensionSchema,
  LeaderSchema,
  ImageSchema,
  ConstructReferenceSchema,
  LinearArraySchema,
  PolarArraySchema,
  AnyOtherSchema, // Fallback for unsupported types to prevent schema crash on load
]);

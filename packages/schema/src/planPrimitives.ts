import { z } from 'zod';
import { BaseShapeSchema, NumOrExprSchema } from './baseShape';

export const WallJustificationSchema = z.enum([
  'exteriorFace',
  'coreExterior',
  'interiorFace',
  'coreInterior',
  'center',
  'coreCenter',
  'left',
  'right',
]);
export type WallJustification = z.infer<typeof WallJustificationSchema>;

export const WallRoleSchema = z.enum(['exterior', 'interior']);
export type WallRole = z.infer<typeof WallRoleSchema>;

export const WallExteriorSideSchema = z.enum(['auto', 'left', 'right']);
export type WallExteriorSide = z.infer<typeof WallExteriorSideSchema>;

export const GridOrientationSchema = z.enum(['vertical', 'horizontal', 'angled']);
export type GridOrientation = z.infer<typeof GridOrientationSchema>;

export const GridBubblesSchema = z.enum(['both', 'start', 'end', 'none']);
export type GridBubbles = z.infer<typeof GridBubblesSchema>;

export const GridSchema = BaseShapeSchema.extend({
  type: z.union([z.literal('CAD::Plan::Grid'), z.literal('Grid')]),
  label: z.string().default('A'),
  orientation: GridOrientationSchema.default('vertical'),
  position: NumOrExprSchema.optional(),
  start: NumOrExprSchema.optional(),
  end: NumOrExprSchema.optional(),
  x1: NumOrExprSchema.optional(),
  y1: NumOrExprSchema.optional(),
  x2: NumOrExprSchema.optional(),
  y2: NumOrExprSchema.optional(),
  bubbles: GridBubblesSchema.default('both'),
  bubbleRadius: NumOrExprSchema.optional(),
  overhang: NumOrExprSchema.optional(),
}).strict();
export type GridPrimitive = z.infer<typeof GridSchema>;

export const WallSchema = BaseShapeSchema.extend({
  type: z.union([z.literal('CAD::Plan::Wall'), z.literal('Wall')]),
  x1: NumOrExprSchema.default(0),
  y1: NumOrExprSchema.default(0),
  x2: NumOrExprSchema.default(120),
  y2: NumOrExprSchema.default(0),
  role: WallRoleSchema.default('interior'),
  wallType: z.string().optional(),
  thickness: NumOrExprSchema.optional(),
  justification: WallJustificationSchema.optional(),
  exteriorSide: WallExteriorSideSchema.optional(),
  justificationOffset: NumOrExprSchema.optional(),
  fill: z.string().optional(),
  hatch: z.string().optional(),
}).strict();
export type WallPrimitive = z.infer<typeof WallSchema>;

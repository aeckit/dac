import { z } from 'zod';

export const NumOrExprSchema = z.union([z.number(), z.string()]);

export const BoolOrExprSchema = z.union([z.boolean(), z.string(), z.number()]);

export const TextAnchorSchema = z.enum(['start', 'middle', 'end']);

export const DominantBaselineSchema = z.enum([
  'auto',
  'central',
  'middle',
  'hanging',
  'alphabetic',
]);

export const ArcTextDirectionSchema = z.enum(['cw', 'ccw']);

export const BaseShapeSchema = z.object({
  componentId: z.string().optional(),
  visible: BoolOrExprSchema.optional(),
  color: z.string().optional(),
  strokeWidth: NumOrExprSchema.optional(),
  strokeDasharray: z.string().optional(),
  rotation: NumOrExprSchema.optional(),
}).strict();

export type BaseShape = z.infer<typeof BaseShapeSchema>;

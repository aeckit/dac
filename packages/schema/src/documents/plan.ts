import { z } from 'zod';
import { NumOrExprSchema } from '../baseShape';
import { ParameterDefinitionSchema } from '../parameters';
import { GeometryPrimitiveSchema } from '../primitives';
import { DocumentMetadataSchema } from '../metadata';
import {
  WallExteriorSideSchema,
  WallJustificationSchema,
  WallRoleSchema,
} from '../planPrimitives';

export const WallDefaultsSchema = z.object({
  exteriorJustification: WallJustificationSchema.default('exteriorFace'),
  interiorJustification: WallJustificationSchema.default('center'),
  exteriorSide: WallExteriorSideSchema.default('auto'),
  defaultThickness: NumOrExprSchema.default(5.5),
}).strict();
export type WallDefaults = z.infer<typeof WallDefaultsSchema>;

export const WallLayerRoleSchema = z.enum([
  'finishExterior',
  'sheathing',
  'core',
  'air',
  'finishInterior',
]);
export type WallLayerRole = z.infer<typeof WallLayerRoleSchema>;

export const WallLayerSchema = z.object({
  name: z.string(),
  role: WallLayerRoleSchema,
  thickness: NumOrExprSchema,
  fill: z.string().optional(),
  hatch: z.string().optional(),
  strokeWidth: NumOrExprSchema.optional(),
}).strict();
export type WallLayer = z.infer<typeof WallLayerSchema>;

export const WallTypeSchema = z.object({
  label: z.string().optional(),
  defaultRole: WallRoleSchema.default('interior'),
  justification: WallJustificationSchema.optional(),
  layers: z.array(WallLayerSchema).min(1),
}).strict();
export type WallType = z.infer<typeof WallTypeSchema>;

export const PlanDocumentSchema = z.object({
  type: z.literal('CAD::Plan'),
  version: z.string(),
  scale: z.string().default('1/4"=1\'-0"'),
  metadata: DocumentMetadataSchema.optional(),
  parameters: z.record(ParameterDefinitionSchema).optional(),
  wallDefaults: WallDefaultsSchema.optional(),
  wallTypes: z.record(WallTypeSchema).optional(),
  geometry: z.array(GeometryPrimitiveSchema),
}).passthrough();
export type PlanDocument = z.infer<typeof PlanDocumentSchema>;

import { z } from 'zod';
import { DetailDocumentSchema, type DetailDocument } from './detail';
import { PlanDocumentSchema, type PlanDocument } from './plan';
import { ProjectDocumentSchema, type ProjectDocument } from './project';
import { SheetConfigurationSchema, type SheetConfiguration } from './sheet';
import { TitleBlockDocumentSchema, type TitleBlockDocument } from './titleBlock';
import { ConstructDocumentSchema, type ConstructDocument } from './construct';

export * from './detail';
export * from './plan';
export * from './project';
export * from './sheet';
export * from './titleBlock';
export * from './construct';

export type VisualizerDocument =
  | DetailDocument
  | PlanDocument
  | ProjectDocument
  | SheetConfiguration
  | TitleBlockDocument
  | ConstructDocument;

export const VisualizerDocumentSchema: z.ZodType<VisualizerDocument, z.ZodTypeDef, unknown> = z.union([
  DetailDocumentSchema,
  PlanDocumentSchema,
  ProjectDocumentSchema,
  SheetConfigurationSchema,
  TitleBlockDocumentSchema,
  ConstructDocumentSchema,
]);

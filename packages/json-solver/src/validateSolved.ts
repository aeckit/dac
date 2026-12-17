import type { SolvedPrimitive, DiagnosticWarning } from './types';
import {
  RectangleSchema,
  LineSchema,
  CircleSchema,
  ArcSchema,
  PolylineSchema,
  TextSchema,
  ArcTextSchema,
  DimensionSchema,
  LeaderSchema,
  ImageSchema,
} from '@aeckit/dac-schema';

/**
 * Validates a solved leaf primitive against its corresponding Zod schema.
 */
export function validateSolvedPrimitive(
  solved: SolvedPrimitive,
  ctype: string
): DiagnosticWarning[] {
  let validationResult: any = { success: true };
  switch (ctype) {
    case 'Rectangle': validationResult = RectangleSchema.safeParse(solved); break;
    case 'Line': validationResult = LineSchema.safeParse(solved); break;
    case 'Circle': validationResult = CircleSchema.safeParse(solved); break;
    case 'Arc': validationResult = ArcSchema.safeParse(solved); break;
    case 'Polyline': validationResult = PolylineSchema.safeParse(solved); break;
    case 'Text': validationResult = TextSchema.safeParse(solved); break;
    case 'ArcText': validationResult = ArcTextSchema.safeParse(solved); break;
    case 'Dimension': validationResult = DimensionSchema.safeParse(solved); break;
    case 'Leader': validationResult = LeaderSchema.safeParse(solved); break;
    case 'Image': validationResult = ImageSchema.safeParse(solved); break;
  }
  if (!validationResult.success) {
    return validationResult.error.issues.map((err: any) => ({
      message: `${err.path.join('.')}: ${err.message}`,
    }));
  }
  return [];
}

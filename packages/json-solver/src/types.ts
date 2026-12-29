import type {
  GeometryPrimitive,
  PolylinePrimitive,
  GridPrimitive,
  WallPrimitive,
  WallDefaults,
  WallType,
  WallJustification,
  DetailDocument,
  PlanDocument,
  ConstructDocument,
  TitleBlockDocument,
  SheetConfiguration,
  ProjectDocument,
  Viewport,
  VisualizerDocument,
  ParameterDefinition
} from '@aeckit/dac-schema';
import type { BoundingBox } from './bounds';

export type {
  GeometryPrimitive,
  PolylinePrimitive,
  GridPrimitive,
  WallPrimitive,
  WallDefaults,
  WallType,
  WallJustification,
  DetailDocument,
  PlanDocument,
  ConstructDocument,
  TitleBlockDocument,
  SheetConfiguration,
  ProjectDocument,
  Viewport,
  VisualizerDocument,
  ParameterDefinition,
  BoundingBox
};

export interface SolvedPolyline {
  type: 'CAD::Shape::Polyline' | 'Polyline' | string;
  componentId?: string;
  componentType?: string;
  points: [number, number][];
  closed?: boolean;
  cornerRadius?: number;
  fill?: string;
  hatch?: string;
  hatchScale?: number;
  color?: string;
  strokeWidth?: number | string;
  strokeDasharray?: string;
  rotation?: number | string;
  visible?: boolean;
  [key: string]: any;
}

export interface BaseSolvedPrimitive {
  type: string;
  x?: number;
  y?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  cx?: number;
  cy?: number;
  r?: number;
  dx?: number;
  dy?: number;
  shoulderLength?: number;
  width?: number;
  height?: number;
  points?: [number, number][];
  closed?: boolean;
  cornerRadius?: number;
  text?: string;
  textOverride?: string;
  prefix?: string;
  suffix?: string;
  secondaryText?: string;
  textPosition?: 'above' | 'below';
  format?: string;
  fontSize?: number | string;
  color?: string;
  fill?: string;
  strokeWidth?: number | string;
  strokeDasharray?: string;
  cropX?: number;
  cropY?: number;
  imgWidth?: number;
  imgHeight?: number;
  hatch?: string;
  hatchScale?: number;
  offset?: number | string;
  href?: string;
  lockAspectRatio?: boolean;
  componentId?: string;
  componentType?: string;
  visible?: boolean;
  rotation?: number | string;
  [key: string]: any;
}

export type SolvedPrimitive = BaseSolvedPrimitive | SolvedPolyline;

export interface DiagnosticWarning {
  componentId?: string;
  message: string;
}

export interface SolvedGroup {
  componentId: string;
  componentType: string;
  shapes: SolvedPrimitive[];
  visible?: boolean;
  warnings?: DiagnosticWarning[];
}

export interface SolvedDetailLayout {
  scaleMultiplier: number;
  canvasWidth: number;
  canvasHeight: number;
  groups: SolvedGroup[];
  warnings?: DiagnosticWarning[];
}

export interface SolvedPlanLayout {
  scaleMultiplier: number;
  canvasWidth: number;
  canvasHeight: number;
  bounds: BoundingBox;
  groups: SolvedGroup[];
  warnings?: DiagnosticWarning[];
}

export interface SolvedViewport {
  viewportId: string;
  detailId: string;
  detailNumber: string;
  displayTitle: string;
  x: number;
  y: number;
  scaleMultiplier: number;
  width?: number;
  height?: number;
  cropX?: number;
  cropY?: number;
  hideDetailNumber?: boolean;
  hideTitle?: boolean;
  hideScale?: boolean;
  titlePosition?: 'top' | 'bottom';
  titleOffsetY?: number;
  titleNote?: string;
  printBorder?: boolean;
  resolvedDetailGroups: SolvedGroup[];
}

export interface SolvedSheetLayout {
  sheetNumber: string;
  sheetName: string;
  paperWidth: number;
  paperHeight: number;
  titleBlockGroups?: SolvedGroup[];
  titleBlockOffsetX: number;
  titleBlockOffsetY: number;
  sheetGeometryGroups?: SolvedGroup[];
  viewports: SolvedViewport[];
  warnings?: DiagnosticWarning[];
}

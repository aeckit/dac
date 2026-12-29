import type {
  DetailDocument,
  PlanDocument,
  ProjectDocument,
  SheetConfiguration,
  TitleBlockDocument,
  ConstructDocument,
  VisualizerDocument,
  GeometryPrimitive,
  Viewport,
  WallDefaults,
  WallExteriorSide,
  WallJustification,
  WallRole,
  WallType,
  DoorAnchor,
  DoorHingeSide,
  DoorOffsetFrom,
  DoorStyle,
  DoorSwingSide,
  DoorType,
  GridOrientation,
  GridBubbles
} from '@aeckit/dac-schema';

export type {
  DetailDocument,
  PlanDocument,
  ProjectDocument,
  SheetConfiguration,
  TitleBlockDocument,
  ConstructDocument,
  VisualizerDocument,
  GeometryPrimitive,
  Viewport,
  WallDefaults,
  WallExteriorSide,
  WallJustification,
  WallRole,
  WallType,
  DoorAnchor,
  DoorHingeSide,
  DoorOffsetFrom,
  DoorStyle,
  DoorSwingSide,
  DoorType,
  GridOrientation,
  GridBubbles
};

export interface ShapeOptions {
  x?: number;
  y?: number;
  fill?: string;
  [key: string]: any;
}

export interface RectangleOptions extends ShapeOptions {
  width?: number;
  height?: number;
  hatch?: string;
  hatchScale?: number | string;
}

export interface LineOptions extends ShapeOptions {
  x2?: number;
  y2?: number;
}

export interface TextOptions extends ShapeOptions {
  text?: string;
  fontSize?: number;
}

export interface LeaderOptions extends ShapeOptions {
  dx?: number;
  dy?: number;
  shoulderLength?: number;
  strokeWidth?: number | string;
  strokeDasharray?: string;
  color?: string;
  text?: string;
  fontSize?: number | string;
}

export interface DimensionOptions extends ShapeOptions {
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  offset?: number | string;
  text?: string;
  textOverride?: string;
  prefix?: string;
  suffix?: string;
  secondaryText?: string;
  textPosition?: 'above' | 'below';
  format?: 'decimal' | 'architectural';
  fontSize?: number | string;
  color?: string;
  strokeWidth?: number | string;
  strokeDasharray?: string;
}

export interface CircleOptions extends ShapeOptions {
  cx?: number;
  cy?: number;
  r?: number;
}

export interface ArcOptions extends ShapeOptions {
  cx?: number | string;
  cy?: number | string;
  r?: number | string;
  startAngle?: number | string;
  endAngle?: number | string;
  sweepDirection?: 'ccw' | 'cw';
  color?: string;
  strokeWidth?: number | string;
  strokeDasharray?: string;
}

export interface PolylineOptions extends ShapeOptions {
  closed?: boolean;
  cornerRadius?: number | string;
  strokeWidth?: number | string;
  strokeDasharray?: string;
  color?: string;
  rotation?: number | string;
  visible?: any;
  hatch?: string;
  hatchScale?: number | string;
}

export interface ImageOptions extends ShapeOptions {
  url?: string;
  width?: number;
  height?: number;
}

export interface ViewportOptions extends ShapeOptions {
  width?: number;
  height?: number;
  printBorder?: boolean;
}

export interface WallOptions {
  componentId?: string;
  x1?: number | string;
  y1?: number | string;
  x2?: number | string;
  y2?: number | string;
  role?: WallRole;
  wallType?: string;
  thickness?: number | string;
  justification?: WallJustification;
  exteriorSide?: WallExteriorSide;
  justificationOffset?: number | string;
  color?: string;
  strokeWidth?: number | string;
  strokeDasharray?: string;
  fill?: string;
  hatch?: string;
  hatchScale?: number | string;
  visible?: any;
}

export interface GridOptions {
  componentId?: string;
  label?: string;
  orientation?: GridOrientation;
  position?: number | string;
  start?: number | string;
  end?: number | string;
  x1?: number | string;
  y1?: number | string;
  x2?: number | string;
  y2?: number | string;
  bubbles?: GridBubbles;
  bubbleRadius?: number | string;
  overhang?: number | string;
  color?: string;
  strokeWidth?: number | string;
  strokeDasharray?: string;
  visible?: any;
}

export interface DoorOptions {
  componentId?: string;
  hostWallId?: string;
  doorType?: string;
  constructId?: string;
  parameterOverrides?: Record<string, any>;
  offset?: number | string;
  offsetFrom?: DoorOffsetFrom;
  anchor?: DoorAnchor;
  width?: number | string;
  doorStyle?: DoorStyle;
  swingSide?: DoorSwingSide;
  hingeSide?: DoorHingeSide;
  swingAngle?: number | string;
  leafThickness?: number | string;
  frameWidth?: number | string;
  showThreshold?: boolean;
  tag?: string;
  swingDasharray?: string;
  color?: string;
  strokeWidth?: number | string;
  strokeDasharray?: string;
  visible?: any;
}

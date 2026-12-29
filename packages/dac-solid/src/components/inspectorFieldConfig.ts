export interface EnumFieldOption {
  value: string;
  label: string;
}

export const BOOLEAN_FIELD_DEFAULTS: Record<string, boolean> = {
  visible: true,
  closed: false,
  showThreshold: false,
  lockAspectRatio: false,
  includeEnd: false,
  rotateItems: true,
  hideTitle: false,
  hideScale: false,
  hideDetailNumber: false,
  printBorder: false,
};

export const SHAPE_DEFAULT_FIELDS: Record<string, string[]> = {
  Rectangle: ['x', 'y', 'width', 'height', 'fill', 'hatch', 'hatchScale', 'color', 'strokeWidth', 'strokeDasharray', 'rotation'],
  Polygon: ['cx', 'cy', 'r', 'sides', 'innerRadius', 'cornerRadius', 'fill', 'hatch', 'hatchScale', 'color', 'strokeWidth', 'strokeDasharray', 'rotation'],
  Dimension: [
    'x1', 'y1', 'x2', 'y2', 'offset', 'prefix', 'suffix',
    'textOverride', 'secondaryText', 'textPosition', 'fontSize', 'color',
  ],
  Leader: ['x', 'y', 'dx', 'dy', 'shoulderLength', 'text', 'fontSize', 'color'],
  Polyline: ['points', 'closed', 'cornerRadius', 'fill', 'hatch', 'hatchScale', 'color', 'strokeWidth', 'strokeDasharray', 'rotation'],
  Wall: [
    'x1', 'y1', 'x2', 'y2', 'role', 'wallType', 'thickness',
    'justification', 'exteriorSide', 'justificationOffset', 'fill', 'hatch', 'hatchScale', 'color', 'strokeWidth',
  ],
  Grid: ['label', 'orientation', 'position', 'start', 'end', 'bubbles', 'overhang', 'color'],
  Door: [
    'hostWallId', 'doorType', 'width', 'doorStyle', 'offset', 'offsetFrom', 'anchor',
    'swingSide', 'hingeSide', 'swingAngle', 'leafThickness', 'frameWidth',
    'showThreshold', 'tag', 'constructId', 'color', 'strokeWidth',
  ],
  Arc: ['cx', 'cy', 'r', 'startAngle', 'endAngle', 'sweepDirection', 'color', 'strokeWidth', 'strokeDasharray'],
  Image: ['x', 'y', 'width', 'height', 'href', 'lockAspectRatio', 'rotation'],
  PolarArray: ['cx', 'cy', 'count', 'startAngle', 'sweepAngle', 'includeEnd', 'rotateItems'],
};

export const WALL_JUSTIFICATION_OPTIONS: EnumFieldOption[] = [
  { value: 'exteriorFace', label: 'Exterior Face' },
  { value: 'coreExterior', label: 'Core Exterior' },
  { value: 'center', label: 'Center' },
  { value: 'coreCenter', label: 'Core Center' },
  { value: 'coreInterior', label: 'Core Interior' },
  { value: 'interiorFace', label: 'Interior Face' },
  { value: 'left', label: 'Left Face' },
  { value: 'right', label: 'Right Face' },
];

export const ENUM_FIELD_OPTIONS: Record<string, { defaultValue: string; allowUnset?: boolean; options: EnumFieldOption[] }> = {
  textPosition: {
    defaultValue: 'above',
    options: [
      { value: 'above', label: 'Above' },
      { value: 'below', label: 'Below' },
    ],
  },
  hatch: {
    defaultValue: '',
    options: [
      { value: '', label: 'None' },
      { value: 'WallCut', label: 'Wall Cut (Diagonal)' },
      { value: 'TimberCross', label: 'TimberCross' },
      { value: 'Concrete', label: 'Concrete' },
      { value: 'Masonry', label: 'Masonry' },
      { value: 'BattInsulation', label: 'Batt Insulation' },
      { value: 'Earth', label: 'Earth' },
      { value: 'Gravel', label: 'Gravel (Crushed)' },
    ],
  },
  role: {
    defaultValue: 'interior',
    options: [
      { value: 'exterior', label: 'Exterior' },
      { value: 'interior', label: 'Interior' },
    ],
  },
  justification: {
    defaultValue: '',
    allowUnset: true,
    options: [
      { value: '', label: 'Inherit (Plan / Wall Type)' },
      ...WALL_JUSTIFICATION_OPTIONS,
    ],
  },
  exteriorSide: {
    defaultValue: '',
    allowUnset: true,
    options: [
      { value: '', label: 'Inherit (Plan Default)' },
      { value: 'auto', label: 'Auto (Loop Outward)' },
      { value: 'left', label: 'Left of P1→P2' },
      { value: 'right', label: 'Right of P1→P2' },
    ],
  },
  orientation: {
    defaultValue: 'vertical',
    options: [
      { value: 'vertical', label: 'Vertical' },
      { value: 'horizontal', label: 'Horizontal' },
      { value: 'angled', label: 'Angled' },
    ],
  },
  bubbles: {
    defaultValue: 'both',
    options: [
      { value: 'both', label: 'Both Ends' },
      { value: 'start', label: 'Start Only' },
      { value: 'end', label: 'End Only' },
      { value: 'none', label: 'None' },
    ],
  },
  doorStyle: {
    defaultValue: '',
    allowUnset: true,
    options: [
      { value: '', label: 'Inherit (Door Type / Single)' },
      { value: 'single', label: 'Single Swing' },
      { value: 'double', label: 'Double Swing' },
      { value: 'sliding', label: 'Sliding / Bypass' },
      { value: 'pocket', label: 'Pocket' },
      { value: 'casedOpening', label: 'Cased Opening' },
    ],
  },
  swingSide: {
    defaultValue: 'inward',
    options: [
      { value: 'inward', label: 'Inward' },
      { value: 'outward', label: 'Outward' },
      { value: 'left', label: 'Left of Wall' },
      { value: 'right', label: 'Right of Wall' },
    ],
  },
  hingeSide: {
    defaultValue: 'start',
    options: [
      { value: 'start', label: 'Wall Start Side' },
      { value: 'end', label: 'Wall End Side' },
    ],
  },
  offsetFrom: {
    defaultValue: 'center',
    options: [
      { value: 'center', label: 'Wall Center' },
      { value: 'start', label: 'Wall Start' },
      { value: 'end', label: 'Wall End' },
    ],
  },
  anchor: {
    defaultValue: 'center',
    options: [
      { value: 'center', label: 'Door Center' },
      { value: 'start', label: 'Start Jamb' },
      { value: 'end', label: 'End Jamb' },
    ],
  },
  sweepDirection: {
    defaultValue: 'ccw',
    options: [
      { value: 'ccw', label: 'Counter-Clockwise (CCW)' },
      { value: 'cw', label: 'Clockwise (CW)' },
    ],
  },
};

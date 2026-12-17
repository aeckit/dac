export interface EnumFieldOption {
  value: string;
  label: string;
}

export const SHAPE_DEFAULT_FIELDS: Record<string, string[]> = {
  Dimension: [
    'x1', 'y1', 'x2', 'y2', 'offset', 'prefix', 'suffix',
    'textOverride', 'secondaryText', 'textPosition', 'fontSize', 'color',
  ],
  Leader: ['x', 'y', 'dx', 'dy', 'shoulderLength', 'text', 'fontSize', 'color'],
  Polyline: ['points', 'closed', 'cornerRadius', 'fill', 'hatch', 'color', 'strokeWidth', 'strokeDasharray', 'rotation'],
  Wall: [
    'x1', 'y1', 'x2', 'y2', 'role', 'wallType', 'thickness',
    'justification', 'exteriorSide', 'justificationOffset', 'fill', 'hatch', 'color', 'strokeWidth',
  ],
  Grid: ['label', 'orientation', 'position', 'start', 'end', 'bubbles', 'overhang', 'color'],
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
};

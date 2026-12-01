import { describe, it, expect } from 'vitest';
import { solveDocumentGeometry } from '../index';
import type { DetailDocument } from '../types';

describe('@aeckit/dac-json-solver ArcText & Text typography', () => {
  it('solves ArcText expressions, defaults, and preserves string literals', () => {
    const doc: DetailDocument = {
      type: 'CAD::Detail',
      version: '1.0',
      scale: '1:1',
      parameters: {
        diameter: { type: 'number', default: 1.75 },
        name: { type: 'string', default: 'JOHN M. DOE' },
        licenseNumber: { type: 'string', default: '12-345' },
      },
      geometry: [
        {
          type: 'CAD::Annotation::ArcText',
          componentId: 'inner_name',
          r: '{parameters.diameter} * 0.26',
          text: '{parameters.name}',
          fontSize: 11,
          letterSpacing: '0.04em',
        },
        {
          type: 'CAD::Annotation::Text',
          componentId: 'license_id',
          x: 0,
          y: 0,
          text: '{parameters.licenseNumber}',
          textAnchor: 'middle',
          dominantBaseline: 'central',
          fontFamily: 'Arial Narrow, sans-serif',
          fontWeight: 700,
        },
      ],
    };

    const groups = solveDocumentGeometry(doc, 1.0);
    const arcGroup = groups.find(g => g.componentId === 'inner_name')!;
    expect(arcGroup.warnings).toHaveLength(0);
    const arc = arcGroup.shapes[0] as any;
    expect(arc.cx).toBe(0);
    expect(arc.cy).toBe(0);
    expect(arc.r).toBeCloseTo(0.455);
    expect(arc.centerAngle).toBe(90);
    expect(arc.spanAngle).toBe(180);
    expect(arc.direction).toBe('cw');
    expect(arc.dominantBaseline).toBe('central');
    expect(arc.text).toBe('JOHN M. DOE');

    const textGroup = groups.find(g => g.componentId === 'license_id')!;
    expect(textGroup.warnings).toHaveLength(0);
    const txt = textGroup.shapes[0] as any;
    expect(txt.text).toBe('12-345');
    expect(txt.textAnchor).toBe('middle');
    expect(txt.dominantBaseline).toBe('central');
    expect(txt.fontFamily).toBe('Arial Narrow, sans-serif');
    expect(txt.fontWeight).toBe(700);
  });
});

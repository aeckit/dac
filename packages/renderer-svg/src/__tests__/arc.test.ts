import { describe, it, expect } from 'vitest';
import { drawArc } from '../arc';
import { renderDetail } from '../renderer';

describe('drawArc renderer', () => {
  it('renders a 90-degree CCW Cartesian arc with SVG sweep-flag=0 and flipped Y', () => {
    const svg = drawArc(
      {
        type: 'CAD::Shape::Arc',
        componentId: 'arc_1',
        cx: 0,
        cy: 0,
        r: 36,
        startAngle: 0,
        endAngle: 90,
        sweepDirection: 'ccw',
      } as any,
      1 / 48,
      0
    );

    expect(svg).toContain('class="cad-hit-area"');
    expect(svg).toContain('M 36 0 A 36 36 0 0 0 ');
    expect(svg).toContain('-36');
  });

  it('sets largeArcFlag=1 and sweepFlag=1 for >180 deg CW arcs', () => {
    const svg = drawArc(
      {
        type: 'CAD::Shape::Arc',
        componentId: 'arc_cw',
        cx: 10,
        cy: 10,
        r: 20,
        startAngle: 0,
        endAngle: 90,
        sweepDirection: 'cw',
      } as any,
      1,
      20
    );

    expect(svg).toContain('A 20 20 0 1 1 ');
  });

  it('integrates with renderDetail via L1_REGISTRY', () => {
    const { svg, warnings } = renderDetail({
      type: 'CAD::Detail',
      version: '1.0',
      scale: '1:1',
      geometry: [
        {
          type: 'Arc',
          componentId: 'door_swing',
          cx: 2,
          cy: 2,
          r: 4,
          startAngle: 0,
          endAngle: 90,
        },
      ],
    } as any);

    expect(warnings).toEqual([]);
    expect(svg).toContain('data-component-id="door_swing"');
    expect(svg).toContain('<path d="M ');
  });
});

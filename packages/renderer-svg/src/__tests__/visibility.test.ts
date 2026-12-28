import { describe, it, expect } from 'vitest';
import type { ConstructDocument, DetailDocument } from '@aeckit/dac-json-solver';
import {
  PaperTheme,
  BlueprintTheme,
  renderDocument,
  prepareStandaloneSvg,
  parseSvgViewBox,
} from '../index';

describe('@aeckit/dac-renderer-svg hidden geometry rendering', () => {
  const sampleDoc: DetailDocument = {
    type: 'CAD::Detail',
    version: '1.0',
    scale: '1:1',
    geometry: [
      {
        type: 'CAD::Shape::Rectangle',
        componentId: 'vis_rect',
        x: 0,
        y: 0,
        width: 4,
        height: 4,
      },
      {
        type: 'CAD::Shape::Rectangle',
        componentId: 'hid_rect',
        x: 50,
        y: 0,
        width: 4,
        height: 4,
        visible: false,
      },
    ],
  };

  it('renders hidden geometries in light purple with dashed lines and @media print hide rule in interactive mode', () => {
    const { svg } = renderDocument(sampleDoc, {
      theme: PaperTheme,
      isInteractive: true,
    });

    expect(svg).toContain('data-component-id="vis_rect"');
    expect(svg).toContain('data-component-id="hid_rect"');
    expect(svg).toContain('class="interactive-component pointer-cursor cad-hidden-geometry"');
    expect(svg).toContain('data-visible="false"');
    expect(svg).toContain('--cad-hidden-stroke: #a78bfa;');
    expect(svg).toContain('--cad-hidden-dash: 0.1 0.06;');
    expect(svg).toContain('@media print');
    expect(svg).toContain('display: none !important;');
  });

  it('omits hidden geometries and excludes them from fitted viewBox in non-interactive / print renders', () => {
    const interactiveFit = renderDocument(sampleDoc, {
      theme: PaperTheme,
      isInteractive: true,
      fit: true,
    });
    const printFit = renderDocument(sampleDoc, {
      theme: PaperTheme,
      isInteractive: false,
      fit: true,
    });

    expect(printFit.svg).toContain('data-component-id="vis_rect"');
    expect(printFit.svg).not.toContain('data-component-id="hid_rect"');
    expect(printFit.svg).not.toContain('data-visible="false"');

    const interactiveVb = parseSvgViewBox(interactiveFit.svg)!;
    const printVb = parseSvgViewBox(printFit.svg)!;
    expect(interactiveVb.width).toBeGreaterThan(50);
    expect(printVb.width).toBeLessThan(10);
  });

  it('omits hidden geometries in catalog thumbnails and inlines all CSS variables for standalone SVG', () => {
    const thumb = renderDocument(sampleDoc, {
      theme: PaperTheme,
      thumbnail: true,
    });

    expect(thumb.svg).toContain('data-component-id="vis_rect"');
    expect(thumb.svg).not.toContain('data-component-id="hid_rect"');

    const standalone = prepareStandaloneSvg(thumb.svg, BlueprintTheme, { width: 800 });
    expect(standalone.svg).not.toContain('var(--cad-');
    expect(standalone.svg).toContain('#c4b5fd');
  });

  it('wraps individual hidden children inside visible ConstructReferences in interactive mode and omits them when printing', () => {
    const constructDoc: ConstructDocument = {
      type: 'CAD::Construct',
      version: '1.0',
      geometry: [
        { type: 'CAD::Shape::Circle', componentId: 'inner_vis', cx: 0, cy: 0, r: 1 },
        { type: 'CAD::Shape::Circle', componentId: 'inner_hid', cx: 5, cy: 0, r: 1, visible: false },
      ],
    };

    const doc: DetailDocument = {
      type: 'CAD::Detail',
      version: '1.0',
      scale: '1:1',
      geometry: [
        {
          type: 'ConstructReference',
          componentId: 'ref_1',
          constructId: 'part',
          x: 0,
          y: 0,
        },
      ],
    };

    const resolver = (id: string) => (id === 'part' ? constructDoc : undefined);
    const interactive = renderDocument(doc, { constructResolver: resolver, isInteractive: true });
    const printOnly = renderDocument(doc, { constructResolver: resolver, isInteractive: false });

    expect(interactive.svg).toContain('<g class="cad-hidden-geometry" data-visible="false"');
    expect(interactive.svg).toContain('cx="0"');
    expect(interactive.svg).toContain('cx="5"');

    expect(printOnly.svg).not.toContain('cad-hidden-geometry" data-visible="false"');
    expect(printOnly.svg).toContain('cx="0"');
    expect(printOnly.svg).not.toContain('cx="5"');
  });

  it('highlights hovered and selected geometries via color without overriding stroke-width or vector-effect', () => {
    const { svg } = renderDocument(sampleDoc, { theme: PaperTheme, isInteractive: true });

    expect(svg).toContain('.interactive-component:hover rect:not(.cad-hit-area):not([stroke="none"])');
    expect(svg).toContain('.selected-highlight rect:not(.cad-hit-area):not([stroke="none"])');
    expect(svg).not.toContain('vector-effect: non-scaling-stroke');
    expect(svg).not.toContain('stroke-width: 2px !important');
    expect(svg).not.toContain('stroke-width: 2.5px !important');
  });
});

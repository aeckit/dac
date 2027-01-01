/**
 * Pure, storage-agnostic Drawing-as-Code composition & workspace-resolution utilities.
 * Shared across @aeckit/dac-cli, VS Code, and aeckit/studio plugins.
 */

import {
  generateId,
  type DetailDocument,
  type ProjectDocument,
  type SheetConfiguration,
  type Viewport,
} from '@aeckit/dac-schema';

export interface PaperDimensionsInches {
  width: number;
  height: number;
}

export const PAPER_SIZES_INCHES: Record<string, PaperDimensionsInches> = {
  'ARCH E': { width: 48, height: 36 },
  'ARCH D': { width: 36, height: 24 },
  'ARCH C': { width: 24, height: 18 },
  'ANSI D': { width: 34, height: 22 },
  'ANSI C': { width: 22, height: 17 },
  'ANSI B': { width: 17, height: 11 },
  '11x17': { width: 17, height: 11 },
  'ANSI A': { width: 11, height: 8.5 },
  '8.5x11': { width: 11, height: 8.5 },
};

export function getPaperSizeInches(paperSize?: string): PaperDimensionsInches {
  if (!paperSize) return PAPER_SIZES_INCHES['ARCH D'];
  const upper = paperSize.trim().toUpperCase();
  return (
    PAPER_SIZES_INCHES[upper] ??
    PAPER_SIZES_INCHES[paperSize.trim()] ??
    PAPER_SIZES_INCHES['ARCH D']
  );
}

export function isDacDocument(doc: unknown): doc is Record<string, any> & { type: string } {
  return (
    Boolean(doc) &&
    typeof doc === 'object' &&
    !Array.isArray(doc) &&
    typeof (doc as Record<string, unknown>).type === 'string' &&
    ((doc as Record<string, string>).type.startsWith('CAD::'))
  );
}

export interface CreateDetailInput {
  name: string;
  scale?: string;
  description?: string;
}

export function createDetailDocument(input: CreateDetailInput): DetailDocument & Record<string, any> {
  return {
    type: 'CAD::Detail',
    version: '1.0',
    metadata: {
      title: input.name,
      description: input.description || '',
      tags: [],
      notes: [],
    },
    scale: input.scale || '1"=1\'-0"',
    parameters: {},
    geometry: [],
  };
}

export interface CreateSheetInput {
  sheetNumber: string;
  sheetName: string;
  paperSize?: string;
  titleBlockRef?: string;
  titleBlockParameters?: Record<string, any>;
}

export function createSheetDocument(input: CreateSheetInput): SheetConfiguration & Record<string, any> {
  const sheet: Record<string, any> = {
    type: 'CAD::SheetConfiguration',
    sheetNumber: input.sheetNumber,
    sheetName: input.sheetName,
    paperSize: input.paperSize || 'ARCH D',
    viewports: [],
    geometry: [],
  };
  if (input.titleBlockRef) {
    sheet.titleBlockRef = input.titleBlockRef;
  }
  if (input.titleBlockParameters && Object.keys(input.titleBlockParameters).length > 0) {
    sheet.titleBlockParameters = { ...input.titleBlockParameters };
  }
  return sheet as SheetConfiguration & Record<string, any>;
}

export interface CreateProjectInput {
  projectName: string;
  defaultPaperSize?: string;
  defaultTitleBlockRef?: string;
  sheets?: string[];
  parameters?: Record<string, any>;
}

export function createProjectDocument(input: CreateProjectInput): ProjectDocument & Record<string, any> {
  const project: Record<string, any> = {
    type: 'CAD::Project',
    projectName: input.projectName,
    defaultPaperSize: input.defaultPaperSize || 'ARCH D',
    sheets: input.sheets ? [...input.sheets] : [],
  };
  if (input.defaultTitleBlockRef) {
    project.defaultTitleBlockRef = input.defaultTitleBlockRef;
  }
  if (input.parameters && Object.keys(input.parameters).length > 0) {
    project.parameters = { ...input.parameters };
  }
  return project as ProjectDocument & Record<string, any>;
}

export interface ComposeViewportInput {
  detail: string;
  scale?: string;
  detailNumber?: string;
  title?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  paperSize?: string;
}

/**
 * Computes the next non-overlapping grid slot on a sheet (in sheet inches),
 * keeping right-side clearance for standard architectural titleblocks.
 */
export function computeNextViewportPlacement(
  sheet: SheetConfiguration & Record<string, any>,
  vpWidth: number,
  vpHeight: number,
  paperSizeOverride?: string
): { x: number; y: number } {
  const paper = getPaperSizeInches(paperSizeOverride || sheet.paperSize);
  const marginLeft = 1.5;
  const marginTop = 1.5;
  const titleBlockReserveRight = paper.width >= 24 ? 4.5 : 2.0;
  const gapX = 1.25;
  const gapY = 1.5;

  const usableWidth = Math.max(vpWidth, paper.width - marginLeft - titleBlockReserveRight);
  const cols = Math.max(1, Math.floor((usableWidth + gapX) / (vpWidth + gapX)));
  const index = Array.isArray(sheet.viewports) ? sheet.viewports.length : 0;
  const col = index % cols;
  const row = Math.floor(index / cols);

  const x = Number((marginLeft + col * (vpWidth + gapX)).toFixed(2));
  const y = Number((marginTop + row * (vpHeight + gapY)).toFixed(2));
  return { x, y };
}

export function addViewportToSheet(
  sheet: SheetConfiguration & Record<string, any>,
  input: ComposeViewportInput
): { sheet: SheetConfiguration & Record<string, any>; viewport: Viewport } {
  if (sheet.type !== 'CAD::SheetConfiguration') {
    throw new Error(`Expected CAD::SheetConfiguration, got '${sheet.type}'.`);
  }

  const nextSheet: SheetConfiguration & Record<string, any> = JSON.parse(JSON.stringify(sheet));
  if (!Array.isArray(nextSheet.viewports)) {
    nextSheet.viewports = [];
  }

  const width = input.width ?? 8;
  const height = input.height ?? 6;
  const placement =
    input.x !== undefined && input.y !== undefined
      ? { x: input.x, y: input.y }
      : computeNextViewportPlacement(nextSheet, width, height, input.paperSize);

  const viewport: Viewport = {
    type: 'CAD::Viewport',
    componentId: generateId('viewport'),
    detail: input.detail,
    detailNumber: input.detailNumber ?? String(nextSheet.viewports.length + 1),
    x: input.x ?? placement.x,
    y: input.y ?? placement.y,
    width,
    height,
    scale: input.scale || '1/2"=1\'-0"',
    ...(input.title ? { title: input.title } : {}),
  } as Viewport;

  nextSheet.viewports.push(viewport);
  return { sheet: nextSheet, viewport };
}

export function removeViewportFromSheet(
  sheet: SheetConfiguration & Record<string, any>,
  componentIdOrIndex: string | number
): SheetConfiguration & Record<string, any> {
  const nextSheet: SheetConfiguration & Record<string, any> = JSON.parse(JSON.stringify(sheet));
  if (!Array.isArray(nextSheet.viewports)) return nextSheet;

  if (typeof componentIdOrIndex === 'number') {
    nextSheet.viewports = nextSheet.viewports.filter((_, idx) => idx !== componentIdOrIndex);
  } else {
    nextSheet.viewports = nextSheet.viewports.filter(
      (vp) => vp.componentId !== componentIdOrIndex
    );
  }
  return nextSheet;
}

export function addSheetToProject(
  project: ProjectDocument & Record<string, any>,
  sheetRef: string
): ProjectDocument & Record<string, any> {
  if (project.type !== 'CAD::Project') {
    throw new Error(`Expected CAD::Project, got '${project.type}'.`);
  }
  const nextProject: ProjectDocument & Record<string, any> = JSON.parse(JSON.stringify(project));
  if (!Array.isArray(nextProject.sheets)) {
    nextProject.sheets = [];
  }
  const exists = nextProject.sheets.some((entry) => entry === sheetRef);
  if (!exists) {
    nextProject.sheets.push(sheetRef);
  }
  return nextProject;
}

/** Pure POSIX relative path calculator (works in both Browser and Node). */
export function computeRelativePosixPath(fromFile: string, toFile: string): string {
  const normFrom = fromFile.replace(/\\/g, '/').replace(/^\/+/, '');
  const normTo = toFile.replace(/\\/g, '/').replace(/^\/+/, '');

  const fromParts = normFrom.split('/').slice(0, -1);
  const toParts = normTo.split('/');

  let common = 0;
  while (
    common < fromParts.length &&
    common < toParts.length - 1 &&
    fromParts[common] === toParts[common]
  ) {
    common++;
  }

  const up = fromParts.slice(common).map(() => '..');
  const down = toParts.slice(common);
  const rel = [...up, ...down].join('/');
  return rel.startsWith('.') ? rel : `./${rel}`;
}

/**
 * Indexes a workspace map of `workspaceRelPath -> parsedDoc` into all keys
 * (`./rel`, `rel`, workspace path, basename) relative to `entryFilePath`.
 * Storage-agnostic: works identically in browsers, Studio, VS Code, and CLI.
 */
export function buildNestedDocsIndex(
  entryFilePath: string,
  docsByWorkspacePath: Map<string, any> | Record<string, any>
): Map<string, any> {
  const entries =
    docsByWorkspacePath instanceof Map
      ? Array.from(docsByWorkspacePath.entries())
      : Object.entries(docsByWorkspacePath);

  const nestedDocs = new Map<string, any>();

  // Sort closer paths first so bare-filename collisions resolve to nearest sibling
  const scored = entries.map(([wsPath, doc]) => {
    const rel = computeRelativePosixPath(entryFilePath, wsPath);
    const depth = rel.split('/').length;
    return { wsPath: wsPath.replace(/\\/g, '/').replace(/^\/+/, ''), rel, depth, doc };
  });
  scored.sort((a, b) => a.depth - b.depth || a.wsPath.localeCompare(b.wsPath));

  for (const item of scored) {
    if (!item.doc || typeof item.doc !== 'object') continue;
    const relWithoutDot = item.rel.startsWith('./') ? item.rel.slice(2) : item.rel;
    const baseName = item.wsPath.split('/').pop() || item.wsPath;

    if (!nestedDocs.has(item.rel)) nestedDocs.set(item.rel, item.doc);
    if (!nestedDocs.has(relWithoutDot)) nestedDocs.set(relWithoutDot, item.doc);
    if (!nestedDocs.has(item.wsPath)) nestedDocs.set(item.wsPath, item.doc);
    if (!nestedDocs.has(`./${item.wsPath}`)) nestedDocs.set(`./${item.wsPath}`, item.doc);
    if (!nestedDocs.has(baseName)) nestedDocs.set(baseName, item.doc);
  }

  return nestedDocs;
}

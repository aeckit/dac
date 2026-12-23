import fs from 'fs';
import path from 'path';
import type { ConstructDocument } from '@aeckit/dac-json-solver';

const EXCLUDED_DIRS = new Set(['node_modules', '.git', 'dist', '.next', '.turbo']);

function toPosix(filePath: string): string {
  return filePath.split(path.sep).join('/');
}

function tryReadJsonObject(filePath: string): Record<string, any> | null {
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // Ignore non-JSON or malformed sibling files during workspace indexing
  }
  return null;
}

function isLikelyDacDocument(doc: Record<string, any>): boolean {
  return (
    (typeof doc.type === 'string' && doc.type.startsWith('CAD::')) ||
    Array.isArray(doc.geometry) ||
    Array.isArray(doc.viewports) ||
    Array.isArray(doc.sheets)
  );
}

function collectJsonFiles(rootDir: string): string[] {
  const results: string[] = [];
  const visitedDirs = new Set<string>();

  function walk(dir: string) {
    let realDir: string;
    try {
      realDir = fs.realpathSync(dir);
    } catch {
      return;
    }
    if (visitedDirs.has(realDir)) return;
    visitedDirs.add(realDir);

    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (EXCLUDED_DIRS.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && entry.name.endsWith('.json')) {
        results.push(fullPath);
      }
    }
  }

  walk(rootDir);
  return results;
}

export interface WorkspaceDocsContext {
  nestedDocs: Map<string, any>;
  constructResolver: (id: string) => ConstructDocument | undefined;
}

/**
 * Loads sibling/workspace DaC JSON files so sheets, projects, title blocks,
 * and ConstructReference shapes resolve their external dependencies headlessly.
 */
export function loadWorkspaceDocs(entryFilePath: string, workspaceDir?: string): WorkspaceDocsContext {
  const resolvedEntry = path.resolve(entryFilePath);
  const entryDir = path.dirname(resolvedEntry);
  const scanRoot = workspaceDir ? path.resolve(workspaceDir) : entryDir;

  const nestedDocs = new Map<string, any>();

  if (fs.existsSync(scanRoot) && fs.statSync(scanRoot).isDirectory()) {
    const jsonFiles = collectJsonFiles(scanRoot);
    // Prefer files closer to the entry directory when resolving bare filenames
    jsonFiles.sort((a, b) => {
      const relA = path.relative(entryDir, a);
      const relB = path.relative(entryDir, b);
      const depthA = relA.split(path.sep).length;
      const depthB = relB.split(path.sep).length;
      if (depthA !== depthB) return depthA - depthB;
      return a.localeCompare(b);
    });

    for (const filePath of jsonFiles) {
      const parsed = tryReadJsonObject(filePath);
      if (!parsed || !isLikelyDacDocument(parsed)) continue;

      const relFromEntry = toPosix(path.relative(entryDir, filePath));
      const relFromRoot = toPosix(path.relative(scanRoot, filePath));
      const baseName = path.basename(filePath);

      if (!nestedDocs.has(relFromEntry)) nestedDocs.set(relFromEntry, parsed);
      if (!nestedDocs.has(`./${relFromEntry}`)) nestedDocs.set(`./${relFromEntry}`, parsed);
      if (!nestedDocs.has(relFromRoot)) nestedDocs.set(relFromRoot, parsed);
      if (!nestedDocs.has(baseName)) nestedDocs.set(baseName, parsed);
    }
  }

  const constructResolver = (id: string): ConstructDocument | undefined => {
    if (!id) return undefined;
    const normalized = id.replace(/\\/g, '/');

    const directHit = nestedDocs.get(normalized) ?? nestedDocs.get(id);
    if (directHit) return directHit as ConstructDocument;

    // Check explicit path relative to entry directory (supports ../constructs/foo.json)
    const directFile = path.resolve(entryDir, id);
    if (fs.existsSync(directFile) && fs.statSync(directFile).isFile()) {
      const parsed = tryReadJsonObject(directFile);
      if (parsed) {
        nestedDocs.set(id, parsed);
        return parsed as ConstructDocument;
      }
    }

    // Check constructs/ subfolder under entryDir or scanRoot
    for (const base of [entryDir, scanRoot]) {
      const candidate = path.resolve(base, 'constructs', id);
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        const parsed = tryReadJsonObject(candidate);
        if (parsed) {
          nestedDocs.set(id, parsed);
          return parsed as ConstructDocument;
        }
      }
    }

    const baseHit = nestedDocs.get(path.posix.basename(normalized));
    return baseHit as ConstructDocument | undefined;
  };

  return { nestedDocs, constructResolver };
}

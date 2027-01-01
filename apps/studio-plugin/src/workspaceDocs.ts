import { buildNestedDocsIndex, isDacDocument } from '@aeckit/dac-json-builder';
import type { StudioHost } from './hostTypes';

export interface WorkspaceDacEntry {
  path: string;
  type: string;
  title: string;
  doc: Record<string, any>;
}

export function extractDacTitle(doc: Record<string, any>, fallbackPath: string): string {
  if (doc.sheetNumber && doc.sheetName) {
    return `${doc.sheetNumber} — ${doc.sheetName}`;
  }
  const candidate =
    doc.projectName ||
    doc.metadata?.title ||
    doc.metadata?.name ||
    doc.title ||
    doc.name;
  if (typeof candidate === 'string' && candidate.trim()) {
    return candidate.trim();
  }
  return fallbackPath.split('/').pop() || fallbackPath;
}

/**
 * Scans workspace JSON files via `host.listFiles()` / `host.readFile()` and
 * returns all parsed `CAD::*` documents plus a workspace-path map.
 */
export async function scanWorkspaceDacDocuments(host: StudioHost): Promise<{
  entries: WorkspaceDacEntry[];
  docsByPath: Map<string, any>;
}> {
  const allFiles = await host.listFiles(false);
  const jsonPaths = allFiles.filter((p) => p.toLowerCase().endsWith('.json'));

  const entries: WorkspaceDacEntry[] = [];
  const docsByPath = new Map<string, any>();

  await Promise.all(
    jsonPaths.map(async (relPath) => {
      try {
        const file = await host.readFile(relPath);
        if (file.isBinary) return;
        const trimmed = file.content.trimStart();
        if (!trimmed.startsWith('{')) return;
        const parsed = JSON.parse(trimmed);
        if (!isDacDocument(parsed)) return;
        docsByPath.set(relPath, parsed);
        entries.push({
          path: relPath,
          type: parsed.type,
          title: extractDacTitle(parsed, relPath),
          doc: parsed,
        });
      } catch {
        // Skip non-DaC or malformed JSON files
      }
    })
  );

  entries.sort((a, b) => a.type.localeCompare(b.type) || a.path.localeCompare(b.path));
  return { entries, docsByPath };
}

export async function loadNestedDocsForEntry(
  host: StudioHost,
  entryFilePath: string
): Promise<Map<string, any>> {
  const { docsByPath } = await scanWorkspaceDacDocuments(host);
  return buildNestedDocsIndex(entryFilePath, docsByPath);
}

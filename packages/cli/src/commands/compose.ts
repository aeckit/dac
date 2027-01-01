import type { CAC } from 'cac';
import fs from 'fs';
import path from 'path';
import picocolors from 'picocolors';
import {
  addSheetToProject,
  addViewportToSheet,
  createDetailDocument,
  createProjectDocument,
  createSheetDocument,
  isDacDocument,
} from '@aeckit/dac-json-builder';

const EXCLUDED_DIRS = new Set(['node_modules', '.git', '.venv', 'dist', '.next', '.turbo']);

function toPosix(p: string): string {
  return p.split(path.sep).join('/');
}

function scanDacFiles(rootDir: string): Array<{ path: string; type: string; title: string }> {
  const results: Array<{ path: string; type: string; title: string }> = [];
  const visited = new Set<string>();

  function walk(dir: string) {
    let realDir: string;
    try {
      realDir = fs.realpathSync(dir);
    } catch {
      return;
    }
    if (visited.has(realDir)) return;
    visited.add(realDir);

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
        try {
          const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
          if (isDacDocument(parsed)) {
            const title =
              parsed.sheetNumber && parsed.sheetName
                ? `${parsed.sheetNumber} — ${parsed.sheetName}`
                : parsed.projectName ||
                  parsed.metadata?.title ||
                  parsed.metadata?.name ||
                  parsed.name ||
                  entry.name;
            results.push({
              path: toPosix(path.relative(rootDir, fullPath)),
              type: parsed.type,
              title: String(title),
            });
          }
        } catch {
          // ignore non-DaC or invalid JSON
        }
      }
    }
  }

  walk(rootDir);
  results.sort((a, b) => a.type.localeCompare(b.type) || a.path.localeCompare(b.path));
  return results;
}

function writeJsonFile(filePath: string, data: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf-8');
}

function emitResult(payload: Record<string, unknown>, humanMsg: string, asJson?: boolean): void {
  if (asJson) {
    console.log(JSON.stringify(payload, null, 2));
  } else {
    console.log(picocolors.green(humanMsg));
  }
}

function fail(message: string, asJson?: boolean): never {
  if (asJson) {
    console.log(JSON.stringify({ status: 'error', error: message }, null, 2));
  } else {
    console.error(picocolors.red(`Error: ${message}`));
  }
  process.exit(1);
}

export function registerComposeCommands(cli: CAC): void {
  cli
    .command('list [dir]', 'List all Drawing-as-Code (CAD::*) JSON documents in a directory')
    .option('--json', 'Output results in JSON format')
    .action((dir: string | undefined, options: { json?: boolean }) => {
      const scanRoot = path.resolve(process.cwd(), dir || '.');
      if (!fs.existsSync(scanRoot) || !fs.statSync(scanRoot).isDirectory()) {
        fail(`Directory not found: ${scanRoot}`, options.json);
      }
      const documents = scanDacFiles(scanRoot);
      if (options.json) {
        console.log(JSON.stringify({ root: scanRoot, count: documents.length, documents }, null, 2));
        return;
      }
      if (documents.length === 0) {
        console.log('No DaC (CAD::*) documents found.');
        return;
      }
      console.log(`Found ${documents.length} DaC document(s):`);
      for (const doc of documents) {
        console.log(`  [${doc.type}] ${doc.path} (${doc.title})`);
      }
    });

  cli
    .command('detail-create <file>', 'Create a starter CAD::Detail document')
    .option('--name <name>', 'Detail name')
    .option('--scale <scale>', 'Drawing scale (e.g. 1"=1\'-0")')
    .option('--description <desc>', 'Optional description')
    .option('--json', 'Output results in JSON format')
    .action(
      (
        file: string,
        options: { name?: string; scale?: string; description?: string; json?: boolean }
      ) => {
        const target = path.resolve(process.cwd(), file);
        const detail = createDetailDocument({
          name: options.name || path.parse(file).name,
          scale: options.scale,
          description: options.description,
        });
        writeJsonFile(target, detail);
        emitResult(
          { status: 'created', file: toPosix(path.relative(process.cwd(), target)), type: detail.type },
          `Created detail: ${file}`,
          options.json
        );
      }
    );

  cli
    .command('sheet-create <file>', 'Create a CAD::SheetConfiguration document')
    .option('--number <num>', 'Sheet number (e.g. S1.1)')
    .option('--name <name>', 'Sheet title (e.g. FOUNDATION PLAN)')
    .option('--paper <size>', 'Paper size (default: ARCH D)')
    .option('--titleblock <ref>', 'Relative path to CAD::TitleBlock JSON')
    .option('--json', 'Output results in JSON format')
    .action(
      (
        file: string,
        options: {
          number?: string;
          name?: string;
          paper?: string;
          titleblock?: string;
          json?: boolean;
        }
      ) => {
        const target = path.resolve(process.cwd(), file);
        const sheet = createSheetDocument({
          sheetNumber: options.number || 'S1.1',
          sheetName: options.name || path.parse(file).name.toUpperCase(),
          paperSize: options.paper || 'ARCH D',
          titleBlockRef: options.titleblock,
        });
        writeJsonFile(target, sheet);
        emitResult(
          {
            status: 'created',
            file: toPosix(path.relative(process.cwd(), target)),
            type: sheet.type,
            sheetNumber: sheet.sheetNumber,
            sheetName: sheet.sheetName,
          },
          `Created sheet ${sheet.sheetNumber} (${sheet.sheetName}) -> ${file}`,
          options.json
        );
      }
    );

  cli
    .command('sheet-add-viewport <sheetFile>', 'Add a detail or plan viewport onto a sheet')
    .option('--detail <ref>', 'Relative path to CAD::Detail or CAD::Plan JSON (required)')
    .option('--scale <scale>', 'Viewport scale (default: 1/2"=1\'-0")')
    .option('--number <num>', 'Detail callout number')
    .option('--title <title>', 'Optional viewport title override')
    .option('--x <x>', 'Sheet X coordinate in inches (omit for auto-grid layout)')
    .option('--y <y>', 'Sheet Y coordinate in inches (omit for auto-grid layout)')
    .option('--width <w>', 'Viewport width in inches (default: 8)')
    .option('--height <h>', 'Viewport height in inches (default: 6)')
    .option('--json', 'Output results in JSON format')
    .action(
      (
        sheetFile: string,
        options: {
          detail?: string;
          scale?: string;
          number?: string;
          title?: string;
          x?: string | number;
          y?: string | number;
          width?: string | number;
          height?: string | number;
          json?: boolean;
        }
      ) => {
        if (!options.detail) {
          fail('Must provide --detail <ref> to add a viewport.', options.json);
        }
        const target = path.resolve(process.cwd(), sheetFile);
        if (!fs.existsSync(target)) {
          fail(`Sheet file not found: ${sheetFile}`, options.json);
        }
        let doc: any;
        try {
          doc = JSON.parse(fs.readFileSync(target, 'utf-8'));
        } catch (err: any) {
          fail(`Invalid JSON in ${sheetFile}: ${err.message}`, options.json);
        }

        try {
          const { sheet, viewport } = addViewportToSheet(doc, {
            detail: options.detail,
            scale: options.scale,
            detailNumber: options.number ? String(options.number) : undefined,
            title: options.title,
            x: options.x !== undefined ? Number(options.x) : undefined,
            y: options.y !== undefined ? Number(options.y) : undefined,
            width: options.width !== undefined ? Number(options.width) : undefined,
            height: options.height !== undefined ? Number(options.height) : undefined,
          });
          writeJsonFile(target, sheet);
          emitResult(
            {
              status: 'updated',
              file: toPosix(path.relative(process.cwd(), target)),
              viewport,
              viewportCount: sheet.viewports.length,
            },
            `Added viewport #${viewport.detailNumber} (${options.detail}) at (${viewport.x}, ${viewport.y}) -> ${sheetFile}`,
            options.json
          );
        } catch (err: any) {
          fail(err.message || String(err), options.json);
        }
      }
    );

  cli
    .command('project-create <file>', 'Create a CAD::Project drawing set index')
    .option('--name <name>', 'Project name')
    .option('--paper <size>', 'Default paper size (default: ARCH D)')
    .option('--titleblock <ref>', 'Default relative path to CAD::TitleBlock JSON')
    .option('--json', 'Output results in JSON format')
    .action(
      (
        file: string,
        options: { name?: string; paper?: string; titleblock?: string; json?: boolean }
      ) => {
        const target = path.resolve(process.cwd(), file);
        const project = createProjectDocument({
          projectName: options.name || path.parse(file).name,
          defaultPaperSize: options.paper || 'ARCH D',
          defaultTitleBlockRef: options.titleblock,
        });
        writeJsonFile(target, project);
        emitResult(
          {
            status: 'created',
            file: toPosix(path.relative(process.cwd(), target)),
            type: project.type,
            projectName: project.projectName,
          },
          `Created drawing project '${project.projectName}' -> ${file}`,
          options.json
        );
      }
    );

  cli
    .command('project-add-sheet <projectFile>', 'Add a sheet reference to a CAD::Project')
    .option('--sheet <ref>', 'Relative path to CAD::SheetConfiguration JSON (required)')
    .option('--json', 'Output results in JSON format')
    .action((projectFile: string, options: { sheet?: string; json?: boolean }) => {
      if (!options.sheet) {
        fail('Must provide --sheet <ref> to add to project.', options.json);
      }
      const target = path.resolve(process.cwd(), projectFile);
      if (!fs.existsSync(target)) {
        fail(`Project file not found: ${projectFile}`, options.json);
      }
      let doc: any;
      try {
        doc = JSON.parse(fs.readFileSync(target, 'utf-8'));
      } catch (err: any) {
        fail(`Invalid JSON in ${projectFile}: ${err.message}`, options.json);
      }
      try {
        const updated = addSheetToProject(doc, options.sheet);
        writeJsonFile(target, updated);
        emitResult(
          {
            status: 'updated',
            file: toPosix(path.relative(process.cwd(), target)),
            sheets: updated.sheets,
          },
          `Added sheet '${options.sheet}' -> ${projectFile}`,
          options.json
        );
      } catch (err: any) {
        fail(err.message || String(err), options.json);
      }
    });
}

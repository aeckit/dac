import { For, Show, createMemo, createSignal, onCleanup } from 'solid-js';
import {
  addSheetToProject,
  addViewportToSheet,
  computeRelativePosixPath,
  createDetailDocument,
  createProjectDocument,
  createSheetDocument,
} from '@aeckit/dac-json-builder';
import type { StudioHost } from './hostTypes';
import { scanWorkspaceDacDocuments, type WorkspaceDacEntry } from './workspaceDocs';

const CATEGORY_ORDER: Array<{ type: string; label: string }> = [
  { type: 'CAD::Project', label: 'Drawing Sets (Projects)' },
  { type: 'CAD::SheetConfiguration', label: 'Sheets' },
  { type: 'CAD::Plan', label: 'Plans' },
  { type: 'CAD::Detail', label: 'Details' },
  { type: 'CAD::Construct', label: 'Constructs' },
  { type: 'CAD::TitleBlock', label: 'Titleblocks' },
];

type CreateKind = 'none' | 'sheet' | 'detail' | 'project' | 'viewport';

export function DrawingsPanel(props: { host: StudioHost }) {
  const [entries, setEntries] = createSignal<WorkspaceDacEntry[]>([]);
  const [loading, setLoading] = createSignal(true);
  const [mode, setMode] = createSignal<CreateKind>('none');
  const [status, setStatus] = createSignal<string | null>(null);
  const [error, setError] = createSignal<string | null>(null);

  // New Sheet form
  const [sheetPath, setSheetPath] = createSignal('drawings/sheets/S1.1.json');
  const [sheetNumber, setSheetNumber] = createSignal('S1.1');
  const [sheetName, setSheetName] = createSignal('STRUCTURAL DETAILS');
  const [sheetPaper, setSheetPaper] = createSignal('ARCH D');
  const [sheetTitleBlock, setSheetTitleBlock] = createSignal('');

  // New Detail form
  const [detailPath, setDetailPath] = createSignal('standards/details/new-detail.json');
  const [detailName, setDetailName] = createSignal('Typical Detail');
  const [detailScale, setDetailScale] = createSignal('1"=1\'-0"');

  // New Project form
  const [projectPath, setProjectPath] = createSignal('drawings/project-set.json');
  const [projectName, setProjectName] = createSignal('Structural Drawing Set');

  // Compose Viewport form
  const [targetSheetPath, setTargetSheetPath] = createSignal('');
  const [sourceDetailPath, setSourceDetailPath] = createSignal('');
  const [vpScale, setVpScale] = createSignal('1/2"=1\'-0"');
  const [vpTitle, setVpTitle] = createSignal('');

  const refresh = async () => {
    try {
      const res = await scanWorkspaceDacDocuments(props.host);
      setEntries(res.entries);

      const sheets = res.entries.filter((e) => e.type === 'CAD::SheetConfiguration');
      const placeables = res.entries.filter(
        (e) => e.type === 'CAD::Detail' || e.type === 'CAD::Plan'
      );
      if (!targetSheetPath() && sheets.length > 0) {
        setTargetSheetPath(sheets[0].path);
      }
      if (!sourceDetailPath() && placeables.length > 0) {
        setSourceDetailPath(placeables[0].path);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  void refresh();
  const unwatch = props.host.watch('**/*.json', () => {
    void refresh();
  });
  onCleanup(unwatch);

  const grouped = createMemo(() => {
    const list = entries();
    return CATEGORY_ORDER.map((cat) => ({
      ...cat,
      items: list.filter((e) => e.type === cat.type),
    })).filter((g) => g.items.length > 0);
  });

  const sheets = createMemo(() =>
    entries().filter((e) => e.type === 'CAD::SheetConfiguration')
  );
  const placeables = createMemo(() =>
    entries().filter((e) => e.type === 'CAD::Detail' || e.type === 'CAD::Plan')
  );
  const titleblocks = createMemo(() =>
    entries().filter((e) => e.type === 'CAD::TitleBlock')
  );
  const projects = createMemo(() =>
    entries().filter((e) => e.type === 'CAD::Project')
  );

  const handleCreateSheet = async (e: Event) => {
    e.preventDefault();
    setError(null);
    setStatus(null);
    const outPath = sheetPath().trim();
    if (!outPath) return;
    try {
      const tbRef = sheetTitleBlock().trim()
        ? computeRelativePosixPath(outPath, sheetTitleBlock().trim())
        : undefined;
      const doc = createSheetDocument({
        sheetNumber: sheetNumber().trim() || 'S1.1',
        sheetName: sheetName().trim() || 'UNTITLED SHEET',
        paperSize: sheetPaper(),
        titleBlockRef: tbRef,
      });
      await props.host.writeFile(outPath, JSON.stringify(doc, null, 2) + '\n');
      setStatus(`Created sheet ${doc.sheetNumber}`);
      setMode('none');
      setTargetSheetPath(outPath);
      props.host.openFile(outPath);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCreateDetail = async (e: Event) => {
    e.preventDefault();
    setError(null);
    setStatus(null);
    const outPath = detailPath().trim();
    if (!outPath) return;
    try {
      const doc = createDetailDocument({
        name: detailName().trim() || 'Untitled Detail',
        scale: detailScale().trim() || '1"=1\'-0"',
      });
      await props.host.writeFile(outPath, JSON.stringify(doc, null, 2) + '\n');
      setStatus(`Created detail ${detailName()}`);
      setMode('none');
      setSourceDetailPath(outPath);
      props.host.openFile(outPath);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCreateProject = async (e: Event) => {
    e.preventDefault();
    setError(null);
    setStatus(null);
    const outPath = projectPath().trim();
    if (!outPath) return;
    try {
      let doc = createProjectDocument({
        projectName: projectName().trim() || 'Drawing Set',
        defaultPaperSize: 'ARCH D',
      });
      for (const sh of sheets()) {
        doc = addSheetToProject(doc, computeRelativePosixPath(outPath, sh.path));
      }
      await props.host.writeFile(outPath, JSON.stringify(doc, null, 2) + '\n');
      setStatus(`Created project set (${doc.sheets.length} sheet(s))`);
      setMode('none');
      props.host.openFile(outPath);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleAddViewport = async (e: Event) => {
    e.preventDefault();
    setError(null);
    setStatus(null);
    const sPath = targetSheetPath().trim();
    const dPath = sourceDetailPath().trim();
    if (!sPath || !dPath) {
      setError('Select both a target Sheet and a Detail or Plan.');
      return;
    }
    try {
      const file = await props.host.readFile(sPath);
      const sheetDoc = JSON.parse(file.content);
      const relDetail = computeRelativePosixPath(sPath, dPath);
      const { sheet, viewport } = addViewportToSheet(sheetDoc, {
        detail: relDetail,
        scale: vpScale().trim() || '1/2"=1\'-0"',
        title: vpTitle().trim() || undefined,
      });
      await props.host.writeFile(sPath, JSON.stringify(sheet, null, 2) + '\n', file.mtime);
      setStatus(`Placed #${viewport.detailNumber} on ${sPath.split('/').pop()}`);
      setVpTitle('');
      setMode('none');
      props.host.openFile(sPath);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const askGeminiToCompose = () => {
    void props.host.sendToChat(
      'Inspect the DaC drawings in this workspace and help me compose or update a CAD::SheetConfiguration with well-organized detail viewports.'
    );
  };

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        height: '100%',
        background: 'var(--bg)',
        color: 'var(--ink)',
        'font-family': 'var(--font-body)',
      }}
    >
      {/* Action Toolbar */}
      <div class="panel-subbar" style={{ 'flex-wrap': 'wrap', gap: '4px' }}>
        <div style={{ display: 'flex', gap: '4px', 'flex-wrap': 'wrap' }}>
          <button
            class={`btn ${mode() === 'sheet' ? 'btn-primary' : ''}`}
            onClick={() => setMode((m) => (m === 'sheet' ? 'none' : 'sheet'))}
          >
            + Sheet
          </button>
          <button
            class={`btn ${mode() === 'detail' ? 'btn-primary' : ''}`}
            onClick={() => setMode((m) => (m === 'detail' ? 'none' : 'detail'))}
          >
            + Detail
          </button>
          <button
            class={`btn ${mode() === 'viewport' ? 'btn-primary' : ''}`}
            disabled={sheets().length === 0 || placeables().length === 0}
            title="Place a Detail or Plan viewport onto an existing Sheet"
            onClick={() => setMode((m) => (m === 'viewport' ? 'none' : 'viewport'))}
          >
            + Viewport
          </button>
          <button
            class={`btn ${mode() === 'project' ? 'btn-primary' : ''}`}
            title="Create a multi-sheet CAD::Project index"
            onClick={() => setMode((m) => (m === 'project' ? 'none' : 'project'))}
          >
            + Set
          </button>
        </div>
      </div>

      {/* Inline Creation / Composition Forms */}
      <Show when={mode() === 'sheet'}>
        <form class="decl-fields" style={{ margin: '8px' }} onSubmit={(e) => void handleCreateSheet(e)}>
          <div class="decl-section-title">New Sheet (CAD::SheetConfiguration)</div>
          <label class="decl-field">
            <span class="decl-field-label">File Path</span>
            <input
              class="inline-input"
              value={sheetPath()}
              onInput={(e) => setSheetPath(e.currentTarget.value)}
            />
          </label>
          <div style={{ display: 'grid', 'grid-template-columns': '90px 1fr', gap: '6px' }}>
            <label class="decl-field">
              <span class="decl-field-label">Number</span>
              <input
                class="inline-input"
                value={sheetNumber()}
                onInput={(e) => setSheetNumber(e.currentTarget.value)}
              />
            </label>
            <label class="decl-field">
              <span class="decl-field-label">Title</span>
              <input
                class="inline-input"
                value={sheetName()}
                onInput={(e) => setSheetName(e.currentTarget.value)}
              />
            </label>
          </div>
          <div style={{ display: 'grid', 'grid-template-columns': '1fr 1fr', gap: '6px' }}>
            <label class="decl-field">
              <span class="decl-field-label">Paper Size</span>
              <select
                class="select-compact"
                value={sheetPaper()}
                onChange={(e) => setSheetPaper(e.currentTarget.value)}
              >
                <option value="ARCH D">ARCH D (24x36)</option>
                <option value="ARCH C">ARCH C (18x24)</option>
                <option value="ANSI B">ANSI B (11x17)</option>
                <option value="ANSI A">ANSI A (8.5x11)</option>
              </select>
            </label>
            <label class="decl-field">
              <span class="decl-field-label">Titleblock</span>
              <select
                class="select-compact"
                value={sheetTitleBlock()}
                onChange={(e) => setSheetTitleBlock(e.currentTarget.value)}
              >
                <option value="">None</option>
                <For each={titleblocks()}>
                  {(tb) => <option value={tb.path}>{tb.title}</option>}
                </For>
              </select>
            </label>
          </div>
          <button class="btn btn-primary" type="submit">
            Create Sheet
          </button>
        </form>
      </Show>

      <Show when={mode() === 'detail'}>
        <form class="decl-fields" style={{ margin: '8px' }} onSubmit={(e) => void handleCreateDetail(e)}>
          <div class="decl-section-title">New Detail (CAD::Detail)</div>
          <label class="decl-field">
            <span class="decl-field-label">File Path</span>
            <input
              class="inline-input"
              value={detailPath()}
              onInput={(e) => setDetailPath(e.currentTarget.value)}
            />
          </label>
          <label class="decl-field">
            <span class="decl-field-label">Title</span>
            <input
              class="inline-input"
              value={detailName()}
              onInput={(e) => setDetailName(e.currentTarget.value)}
            />
          </label>
          <label class="decl-field">
            <span class="decl-field-label">Scale</span>
            <input
              class="inline-input"
              value={detailScale()}
              onInput={(e) => setDetailScale(e.currentTarget.value)}
            />
          </label>
          <button class="btn btn-primary" type="submit">
            Create Detail
          </button>
        </form>
      </Show>

      <Show when={mode() === 'viewport'}>
        <form class="decl-fields" style={{ margin: '8px' }} onSubmit={(e) => void handleAddViewport(e)}>
          <div class="decl-section-title">Compose Sheet — Add Viewport</div>
          <label class="decl-field">
            <span class="decl-field-label">Target Sheet</span>
            <select
              class="select-compact"
              value={targetSheetPath()}
              onChange={(e) => setTargetSheetPath(e.currentTarget.value)}
            >
              <For each={sheets()}>
                {(s) => <option value={s.path}>{s.title}</option>}
              </For>
            </select>
          </label>
          <label class="decl-field">
            <span class="decl-field-label">Detail or Plan</span>
            <select
              class="select-compact"
              value={sourceDetailPath()}
              onChange={(e) => setSourceDetailPath(e.currentTarget.value)}
            >
              <For each={placeables()}>
                {(d) => <option value={d.path}>{d.title} ({d.path})</option>}
              </For>
            </select>
          </label>
          <div style={{ display: 'grid', 'grid-template-columns': '1fr 1fr', gap: '6px' }}>
            <label class="decl-field">
              <span class="decl-field-label">Scale</span>
              <input
                class="inline-input"
                value={vpScale()}
                onInput={(e) => setVpScale(e.currentTarget.value)}
              />
            </label>
            <label class="decl-field">
              <span class="decl-field-label">Title Override</span>
              <input
                class="inline-input"
                placeholder="Optional"
                value={vpTitle()}
                onInput={(e) => setVpTitle(e.currentTarget.value)}
              />
            </label>
          </div>
          <button class="btn btn-primary" type="submit">
            Place Viewport (Auto-Grid)
          </button>
        </form>
      </Show>

      <Show when={mode() === 'project'}>
        <form class="decl-fields" style={{ margin: '8px' }} onSubmit={(e) => void handleCreateProject(e)}>
          <div class="decl-section-title">New Drawing Set (CAD::Project)</div>
          <label class="decl-field">
            <span class="decl-field-label">File Path</span>
            <input
              class="inline-input"
              value={projectPath()}
              onInput={(e) => setProjectPath(e.currentTarget.value)}
            />
          </label>
          <label class="decl-field">
            <span class="decl-field-label">Project Name</span>
            <input
              class="inline-input"
              value={projectName()}
              onInput={(e) => setProjectName(e.currentTarget.value)}
            />
          </label>
          <div class="plugin-meta">
            Auto-links {sheets().length} existing sheet(s) in workspace.
          </div>
          <button class="btn btn-primary" type="submit">
            Create Drawing Set
          </button>
        </form>
      </Show>

      <Show when={error()}>
        <div class="conflict-banner">
          <span>{error()}</span>
          <button class="btn" onClick={() => setError(null)}>
            ×
          </button>
        </div>
      </Show>

      <Show when={status()}>
        <div
          style={{
            padding: '6px 10px',
            'font-family': 'var(--font-mono)',
            'font-size': '11px',
            color: 'var(--accent)',
            'border-bottom': '1px solid var(--border)',
            background: 'var(--accent-soft)',
          }}
        >
          {status()}
        </div>
      </Show>

      {/* Grouped DaC Workspace Catalog */}
      <div class="decl-scroll">
        <Show
          when={!loading()}
          fallback={<div class="plugin-meta">Scanning workspace for CAD::* files…</div>}
        >
          <Show
            when={grouped().length > 0}
            fallback={
              <div class="chat-empty">
                <h4>No DaC Drawings Found</h4>
                <p>
                  Create a starter <strong>Detail</strong> or <strong>Sheet</strong> above, or ask
                  Gemini to generate a Drawing-as-Code JSON file.
                </p>
                <button class="btn" onClick={askGeminiToCompose}>
                  Ask Gemini to Compose Sheet
                </button>
              </div>
            }
          >
            <For each={grouped()}>
              {(group) => (
                <section class="decl-section">
                  <div class="decl-section-title">
                    {group.label} ({group.items.length})
                  </div>
                  <div style={{ display: 'flex', 'flex-direction': 'column', gap: '4px' }}>
                    <For each={group.items}>
                      {(item) => (
                        <button
                          class="btn"
                          style={{
                            'justify-content': 'space-between',
                            width: '100%',
                            'text-align': 'left',
                            padding: '6px 8px',
                          }}
                          title={item.path}
                          onClick={() => props.host.openFile(item.path)}
                        >
                          <div
                            style={{
                              display: 'flex',
                              'flex-direction': 'column',
                              'min-width': '0',
                              flex: '1',
                            }}
                          >
                            <span
                              style={{
                                'font-family': 'var(--font-mono)',
                                'font-size': '11.5px',
                                overflow: 'hidden',
                                'text-overflow': 'ellipsis',
                                'white-space': 'nowrap',
                              }}
                            >
                              {item.title}
                            </span>
                            <span
                              class="plugin-meta"
                              style={{
                                'font-size': '10px',
                                overflow: 'hidden',
                                'text-overflow': 'ellipsis',
                                'white-space': 'nowrap',
                              }}
                            >
                              {item.path}
                            </span>
                          </div>
                          <Show when={item.type === 'CAD::SheetConfiguration'}>
                            <span class="tag">
                              {Array.isArray(item.doc.viewports) ? item.doc.viewports.length : 0} vp
                            </span>
                          </Show>
                          <Show when={item.type === 'CAD::Project'}>
                            <span class="tag">
                              {Array.isArray(item.doc.sheets) ? item.doc.sheets.length : 0} sh
                            </span>
                          </Show>
                        </button>
                      )}
                    </For>
                  </div>
                </section>
              )}
            </For>

            <Show when={projects().length === 0 && sheets().length > 0}>
              <div style={{ 'padding-top': '4px' }}>
                <button
                  class="btn"
                  style={{ width: '100%' }}
                  onClick={askGeminiToCompose}
                >
                  Ask Gemini to Refine Layout
                </button>
              </div>
            </Show>
          </Show>
        </Show>
      </div>
    </div>
  );
}

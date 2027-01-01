import { Show, createSignal, onCleanup } from 'solid-js';
import { Portal } from '@solidjs/web';
import {
  DacCanvas,
  DacInspector,
  DacProvider,
  DacToolbar,
  DacZoomControls,
  downloadDocument,
} from '@aeckit/dac-solid';
import { BlueprintTheme, PaperTheme } from '@aeckit/dac-renderer-svg';
import type { InspectorTab, StudioHost } from './hostTypes';
import { loadNestedDocsForEntry } from './workspaceDocs';

interface DacPluginSettings {
  autoOpenInspector?: boolean;
  defaultInspectorTab?: InspectorTab;
}

function detectStudioDarkTheme(): boolean {
  return document.documentElement.getAttribute('data-theme') === 'dark';
}

export function DacFileViewer(props: { host: StudioHost; filePath: string }) {
  const [doc, setDoc] = createSignal<any>(null, { equals: false });
  const [nestedDocs, setNestedDocs] = createSignal<Map<string, any>>(new Map(), { equals: false });
  const [mtime, setMtime] = createSignal<number>(0);
  const [error, setError] = createSignal<string | null>(null);
  const [isDark, setIsDark] = createSignal(detectStudioDarkTheme());
  const [saving, setSaving] = createSignal(false);

  let saveTimer: number | null = null;
  let lastSavedContent = '';

  const inspector = props.host.inspector;
  if (inspector) {
    const settings = props.host.getSettings<DacPluginSettings>();
    inspector.setTitle('Properties');
    inspector.setSourcePath(props.filePath);
    inspector.setAvailable(true);
    inspector.setTab(settings.defaultInspectorTab === 'source' ? 'source' : 'properties');
    if (settings.autoOpenInspector === true) {
      inspector.setOpen(true);
    }
  }

  const loadDocument = async () => {
    try {
      const [file, nested] = await Promise.all([
        props.host.readFile(props.filePath),
        loadNestedDocsForEntry(props.host, props.filePath),
      ]);
      const parsed = JSON.parse(file.content);
      lastSavedContent = file.content;
      setMtime(file.mtime);
      setNestedDocs(nested);
      setDoc(parsed);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  void loadDocument();

  const unwatch = props.host.watch('**/*.json', (ev) => {
    if (ev.path === props.filePath) {
      void (async () => {
        try {
          const fresh = await props.host.readFile(props.filePath);
          if (fresh.content !== lastSavedContent) {
            await loadDocument();
          }
        } catch {
          // ignore transient read errors
        }
      })();
    } else {
      void (async () => {
        const nested = await loadNestedDocsForEntry(props.host, props.filePath);
        setNestedDocs(nested);
      })();
    }
  });

  const themeObserver = new MutationObserver(() => {
    setIsDark(detectStudioDarkTheme());
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  onCleanup(() => {
    unwatch();
    themeObserver.disconnect();
    if (saveTimer !== null) window.clearTimeout(saveTimer);
    inspector?.setAvailable(false);
  });

  const handleDocChange = (nextDoc: any, _nextNested?: Map<string, any>, isTransient?: boolean) => {
    setDoc(nextDoc);
    if (isTransient) return;

    const serialized = JSON.stringify(nextDoc, null, 2) + '\n';
    if (serialized === lastSavedContent) return;

    if (saveTimer !== null) window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      void (async () => {
        setSaving(true);
        try {
          const res = await props.host.writeFile(props.filePath, serialized, mtime() || undefined);
          lastSavedContent = serialized;
          setMtime(res.mtime);
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
        } finally {
          setSaving(false);
        }
      })();
    }, 250);
  };

  const handleExport = async (format: 'svg' | 'png') => {
    const current = doc();
    if (!current) return;
    try {
      const base = (props.filePath.split('/').pop() || 'drawing').replace(/\.json$/i, '');
      await downloadDocument(current, `${base}.${format}`, {
        format,
        nestedDocs: nestedDocs(),
        theme: PaperTheme,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        display: 'flex',
        'flex-direction': 'column',
        background: 'var(--bg)',
        color: 'var(--ink)',
        overflow: 'hidden',
      }}
    >
      <Show when={error()}>
        <div class="conflict-banner">
          <span>DaC Error: {error()}</span>
          <button class="btn" onClick={() => setError(null)}>
            Dismiss
          </button>
        </div>
      </Show>

      <Show
        when={doc()}
        fallback={
          <div style={{ padding: '16px', color: 'var(--muted)', 'font-family': 'var(--font-mono)' }}>
            Loading DaC document…
          </div>
        }
      >
        {(currentDoc: () => any) => (
          <DacProvider
            doc={currentDoc()}
            nestedDocs={nestedDocs()}
            onChange={handleDocChange}
            canvasTheme={isDark() ? BlueprintTheme : PaperTheme}
          >
            <div style={{ position: 'relative', flex: 1, display: 'flex', overflow: 'hidden' }}>
              {/* Full-bleed Interactive CAD Canvas */}
              <div style={{ position: 'relative', flex: 1, 'min-width': 0, overflow: 'hidden' }}>
                <DacCanvas />

                {/* Top-center DaC drawing toolbar */}
                <div
                  style={{
                    position: 'absolute',
                    top: '10px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    'z-index': 10,
                  }}
                >
                  <DacToolbar />
                </div>

                {/* Top-right export controls */}
                <div
                  style={{
                    position: 'absolute',
                    top: '10px',
                    right: '10px',
                    display: 'flex',
                    gap: '6px',
                    'z-index': 10,
                  }}
                >
                  <Show when={saving()}>
                    <span class="tag">Saving…</span>
                  </Show>
                  <button class="btn" onClick={() => void handleExport('svg')}>
                    SVG
                  </button>
                  <button class="btn" onClick={() => void handleExport('png')}>
                    PNG
                  </button>
                </div>

                {/* Bottom-left zoom controls */}
                <div
                  style={{
                    position: 'absolute',
                    bottom: '12px',
                    left: '12px',
                    'z-index': 10,
                  }}
                >
                  <DacZoomControls />
                </div>
              </div>
            </div>

            {/* Portal <DacInspector /> into Studio's native Right Inspector Pane */}
            <Show when={inspector}>
              {(ins: () => NonNullable<typeof inspector>) => (
                <Portal mount={ins().container}>
                  <DacInspector />
                </Portal>
              )}
            </Show>
          </DacProvider>
        )}
      </Show>
    </div>
  );
}

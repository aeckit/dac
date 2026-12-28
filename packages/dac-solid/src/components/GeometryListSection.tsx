import { createSignal, For, Show } from 'solid-js';
import { isShapeVisible, resolvePlanParameters } from '@aeckit/dac-json-solver';
import { inspectorStyles } from './inspectorStyles';

export function GeometryListSection(props: {
  doc: () => any;
  selectShape: (id: string) => void;
}) {
  const [isExpanded, setIsExpanded] = createSignal(false);
  const geometries = () => (Array.isArray(props.doc()?.geometry) ? props.doc().geometry : []);
  const docParams = () => resolvePlanParameters(props.doc());

  return (
    <Show when={geometries().length > 0}>
      <div style={{ "margin-bottom": '16px' }}>
        <button
          type="button"
          data-geometries-toggle="true"
          aria-expanded={isExpanded() ? 'true' : 'false'}
          onClick={() => setIsExpanded((prev) => !prev)}
          style={{
            width: '100%',
            display: 'flex',
            "align-items": 'center',
            "justify-content": 'space-between',
            background: 'transparent',
            border: 'none',
            padding: '0 0 8px 0',
            cursor: 'pointer',
            color: 'var(--app-text-muted, #94a3b8)',
            "text-align": 'left',
          }}
        >
          <p style={{ ...inspectorStyles.sectionTitle, margin: '0' }}>
            Geometries ({geometries().length})
          </p>
          <span
            aria-hidden="true"
            style={{
              "font-size": '11px',
              "line-height": '1',
              color: 'var(--app-text-muted, #94a3b8)',
            }}
          >
            {isExpanded() ? '▾' : '▸'}
          </span>
        </button>

        <Show when={isExpanded()}>
          <div style={{ display: 'flex', "flex-direction": 'column', gap: '8px' }}>
            <For each={geometries()}>
              {(geom: any, index) => {
                const id = geom.componentId || `shape_${index()}`;
                const isVisible = () => isShapeVisible(geom, docParams());
                return (
                  <div
                    onClick={() => props.selectShape(id)}
                    data-geometry-item={id}
                    data-visible={String(isVisible())}
                    style={{
                      ...inspectorStyles.cardItem,
                      display: 'flex',
                      "align-items": 'center',
                      "justify-content": 'space-between',
                      gap: '8px',
                      ...(isVisible()
                        ? {}
                        : {
                            border: '1px dashed #a78bfa',
                            opacity: 0.85,
                          }),
                    }}
                  >
                    <div style={{ "min-width": 0, flex: 1 }}>
                      <div
                        style={{
                          "font-size": '11px',
                          "font-weight": '600',
                          color: isVisible() ? 'var(--app-text, inherit)' : '#a78bfa',
                        }}
                      >
                        {geom.type}
                      </div>
                      <div style={{ "font-size": '10px', color: 'var(--app-text-muted, #94a3b8)' }}>{id}</div>
                    </div>
                    <Show when={!isVisible()}>
                      <span
                        data-hidden-badge="true"
                        style={{
                          "font-size": '9px',
                          padding: '2px 6px',
                          "border-radius": '9999px',
                          border: '1px solid #a78bfa',
                          color: '#a78bfa',
                          "flex-shrink": 0,
                        }}
                      >
                        hidden
                      </span>
                    </Show>
                  </div>
                );
              }}
            </For>
          </div>
        </Show>
      </div>
    </Show>
  );
}

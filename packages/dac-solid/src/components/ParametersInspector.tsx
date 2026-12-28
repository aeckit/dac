import { For, Show, createTrackedEffect } from 'solid-js';
import { inspectorStyles } from './inspectorStyles';
import { ToggleSwitch } from './ToggleSwitch';

function ParameterFieldRow(props: {
  paramKey: string;
  param: () => any;
  value: () => any;
  onUpdate: (nextValue: any) => void;
}) {
  const label = () => props.param()?.label || props.paramKey;
  const options = () => props.param()?.options;
  const isBool = () => props.param()?.type === 'boolean' || typeof props.param()?.default === 'boolean';
  const isNum = () => props.param()?.type === 'number' || typeof props.param()?.default === 'number';

  let inputRef!: HTMLInputElement;

  createTrackedEffect(() => {
    const v = props.value();
    if (inputRef && document.activeElement !== inputRef) {
      inputRef.value = v !== undefined && v !== null ? String(v) : '';
    }
  });

  return (
    <div style={{ 'margin-bottom': '12px' }}>
      {options() && options().length > 0 ? (
        <>
          <label style={inspectorStyles.label}>{label()}</label>
          <select
            value={String(props.value() ?? '')}
            onChange={(e) => props.onUpdate(e.currentTarget.value)}
            style={inspectorStyles.input}
          >
            <For each={options()}>
              {(opt: any) => (
                <option value={opt.value}>{opt.label || opt.value}</option>
              )}
            </For>
          </select>
        </>
      ) : isBool() ? (
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'space-between',
            gap: '8px',
          }}
        >
          <label style={{ ...inspectorStyles.label, 'margin-bottom': '0' }}>{label()}</label>
          <ToggleSwitch
            checked={() => Boolean(props.value())}
            onChange={(next) => props.onUpdate(next)}
            label={label()}
            dataKey={props.paramKey}
          />
        </div>
      ) : (
        <>
          <label style={inspectorStyles.label}>{label()}</label>
          <input
            ref={inputRef}
            type="text"
            inputmode={isNum() ? 'decimal' : undefined}
            onInput={(e) => {
              const raw = e.currentTarget.value;
              if (isNum() && !raw.includes('{parameters.')) {
                if (raw === '' || raw === '-' || raw === '.' || raw.endsWith('.')) {
                  return;
                }
                const parsed = parseFloat(raw);
                if (!isNaN(parsed)) {
                  props.onUpdate(parsed);
                }
              } else {
                props.onUpdate(raw);
              }
            }}
            onChange={(e) => {
              if (isNum() && !e.currentTarget.value.includes('{parameters.')) {
                const parsed = parseFloat(e.currentTarget.value);
                const fallback = props.param()?.default ?? 0;
                const finalVal = isNaN(parsed) ? fallback : parsed;
                e.currentTarget.value = String(finalVal);
                props.onUpdate(finalVal);
              }
            }}
            onBlur={() => {
              if (inputRef) {
                const v = props.value();
                inputRef.value = v !== undefined && v !== null ? String(v) : '';
              }
            }}
            style={inspectorStyles.input}
          />
        </>
      )}
    </div>
  );
}

export function DocumentParametersInspector(props: {
  parameters: () => Record<string, any> | undefined;
  builder: () => any;
}) {
  const paramKeys = () => Object.keys(props.parameters() || {});

  return (
    <Show when={paramKeys().length > 0}>
      <div style={{ 'margin-top': '16px', 'border-top': '1px solid var(--app-border, #475569)', 'padding-top': '12px' }}>
        <p style={inspectorStyles.sectionTitle}>Parameters</p>
        <For each={paramKeys()}>
          {(key) => {
            const param = () => props.parameters()?.[key];
            const currentValue = () => {
              const currentParam = param();
              return currentParam?.value !== undefined ? currentParam?.value : currentParam?.default;
            };

            return (
              <ParameterFieldRow
                paramKey={key}
                param={param}
                value={currentValue}
                onUpdate={(val) => {
                  props.builder().mutateDocument((d: any) => {
                    if (!d.parameters) d.parameters = {};
                    if (!d.parameters[key]) d.parameters[key] = {};
                    d.parameters[key].value = val;
                  });
                }}
              />
            );
          }}
        </For>
      </div>
    </Show>
  );
}

export function ConstructReferenceInspector(props: {
  shape: () => any;
  currentId: string;
  nestedDocs?: () => Map<string, any> | undefined;
  updateShape: (id: string, properties: any) => void;
}) {
  const constructDoc = () => {
    const s = props.shape();
    if (!s || s.type !== 'ConstructReference' || !s.constructId) return null;
    return props.nestedDocs?.()?.get(s.constructId) || null;
  };

  const paramKeys = () => {
    const cDoc = constructDoc();
    return cDoc?.parameters ? Object.keys(cDoc.parameters) : [];
  };

  return (
    <Show when={paramKeys().length > 0}>
      <div style={{ 'margin-top': '16px', 'border-top': '1px solid var(--app-border, #475569)', 'padding-top': '12px' }}>
        <p style={inspectorStyles.sectionTitle}>Construct Parameters</p>
        <p style={{ 'font-family': inspectorStyles.sectionTitle['font-family'], 'font-size': '10px', color: 'var(--app-text-muted, #94a3b8)', 'margin-bottom': '12px' }}>
          Reference: {props.shape()?.constructId}
        </p>

        <For each={paramKeys()}>
          {(key) => {
            const param = () => constructDoc()?.parameters?.[key];
            const currentValue = () => {
              const overrides = props.shape()?.parameterOverrides;
              if (overrides && overrides[key] !== undefined) return overrides[key];
              const p = param();
              return p?.value !== undefined ? p.value : p?.default;
            };

            return (
              <ParameterFieldRow
                paramKey={key}
                param={param}
                value={currentValue}
                onUpdate={(val) => {
                  const currentOverrides = props.shape()?.parameterOverrides || {};
                  props.updateShape(props.currentId, {
                    parameterOverrides: {
                      ...currentOverrides,
                      [key]: val,
                    },
                  });
                }}
              />
            );
          }}
        </For>
      </div>
    </Show>
  );
}

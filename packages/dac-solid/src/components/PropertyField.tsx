import { createTrackedEffect, For } from 'solid-js';
import { evaluateExpression, hasExpressionToken, isShapeVisible } from '@aeckit/dac-json-solver';
import { inspectorStyles } from './inspectorStyles';
import { PointsField } from './PointsField';
import { ToggleSwitch } from './ToggleSwitch';
import { BOOLEAN_FIELD_DEFAULTS, ENUM_FIELD_OPTIONS, type EnumFieldOption } from './inspectorFieldConfig';

export function PropertyField(props: {
  keyName: string;
  shape: () => any;
  currentId: string;
  updateShape: (id: string, properties: any) => void;
  resolvedParams?: () => Record<string, any>;
  dynamicOptions?: () => { defaultValue: string; allowUnset?: boolean; options: EnumFieldOption[] } | undefined;
}) {
  const isColorKey = props.keyName === 'color' || props.keyName === 'fill';
  const enumConfig = () => props.dynamicOptions?.() ?? ENUM_FIELD_OPTIONS[props.keyName];
  const isPointsKey = props.keyName === 'points';
  const val = () => props.shape()?.[props.keyName];
  const isNum = () => typeof val() === 'number';
  const isExpr = () => hasExpressionToken(val());
  const isKnownBoolField = () => Object.prototype.hasOwnProperty.call(BOOLEAN_FIELD_DEFAULTS, props.keyName);
  const isBool = () => !isExpr() && (typeof val() === 'boolean' || isKnownBoolField());
  const boolVal = () => {
    const v = val();
    if (v === undefined || v === null || v === '') {
      return BOOLEAN_FIELD_DEFAULTS[props.keyName] ?? false;
    }
    if (props.keyName === 'visible') {
      return isShapeVisible({ visible: v }, props.resolvedParams?.() || {});
    }
    if (typeof v === 'string') {
      const normalized = v.trim().toLowerCase();
      if (normalized === 'false' || normalized === '0') return false;
    }
    return Boolean(v);
  };
  const resolvedVal = () => {
    if (!isExpr()) return undefined;
    try {
      return evaluateExpression(val(), props.resolvedParams?.() || {});
    } catch (e) {
      return 'Error';
    }
  };

  let inputRef!: HTMLInputElement;

  createTrackedEffect(() => {
    const v = val();
    if (inputRef && document.activeElement !== inputRef) {
      inputRef.value = v ?? '';
    }
  });

  return (
    <>
      {isBool() ? (
        <div
          style={{
            display: 'flex',
            "align-items": 'center',
            "justify-content": 'space-between',
            gap: '8px',
            "margin-bottom": '12px',
          }}
        >
          <label style={{ ...inspectorStyles.label, "margin-bottom": '0' }}>{props.keyName}</label>
          <ToggleSwitch
            checked={boolVal}
            onChange={(next) => props.updateShape(props.currentId, { [props.keyName]: next })}
            label={props.keyName}
            dataKey={props.keyName}
          />
        </div>
      ) : (
        <>
          {!isPointsKey && <label style={inspectorStyles.label}>{props.keyName}</label>}
          {enumConfig() ? (
        <select
          data-property-select={props.keyName}
          value={val() ?? enumConfig()!.defaultValue}
          onChange={(e) => {
            const cfg = enumConfig()!;
            const next = e.currentTarget.value;
            props.updateShape(props.currentId, {
              [props.keyName]: cfg.allowUnset && next === '' ? undefined : next,
            });
          }}
          style={{ ...inspectorStyles.input, "margin-bottom": '12px' }}
        >
          <For each={enumConfig()!.options}>
            {(opt) => <option value={opt.value}>{opt.label}</option>}
          </For>
        </select>
      ) : isColorKey ? (
        <div style={{ display: 'flex', gap: '8px', "margin-bottom": '12px' }}>
          <input 
            type="color"
            value={typeof val() === 'string' && val().startsWith('#') ? val().slice(0, 7) : '#000000'}
            onInput={(e) => props.updateShape(props.currentId, { [props.keyName]: e.currentTarget.value })}
            style={{ width: '32px', height: '32px', padding: '0', border: '1px solid var(--app-border, #475569)', background: 'var(--app-bg-main, #0f172a)', cursor: 'pointer', "border-radius": '6px' }}
          />
          <input 
            ref={inputRef}
            type="text"
            onInput={(e) => props.updateShape(props.currentId, { [props.keyName]: e.currentTarget.value })}
            placeholder={props.keyName === 'color' ? 'auto' : 'transparent'}
            style={{ ...inspectorStyles.input, flex: 1, "min-width": 0 }}
          />
        </div>
      ) : isPointsKey ? (
        <PointsField
          points={() => Array.isArray(val()) ? val() : []}
          currentId={props.currentId}
          updateShape={props.updateShape}
        />
      ) : (
        <>
          <input 
            ref={inputRef}
            type="text"
            inputmode={isNum() ? 'decimal' : undefined}
            onInput={(e) => {
              const raw = e.currentTarget.value;
              if (isNum()) {
                if (raw === '' || raw === '-' || raw.endsWith('.') || raw === '.') {
                  return;
                }
                const parsed = parseFloat(raw);
                if (!isNaN(parsed)) {
                  props.updateShape(props.currentId, { [props.keyName]: parsed });
                }
              } else {
                props.updateShape(props.currentId, { [props.keyName]: raw });
              }
            }}
            onChange={(e) => {
              if (isNum()) {
                const parsed = parseFloat(e.currentTarget.value);
                const finalVal = isNaN(parsed) ? 0 : parsed;
                e.currentTarget.value = String(finalVal);
                props.updateShape(props.currentId, { [props.keyName]: finalVal });
              }
            }}
            onBlur={() => {
              if (inputRef) {
                const v = val();
                inputRef.value = v !== undefined && v !== null ? String(v) : '';
              }
            }}
            style={{ ...inspectorStyles.input, "margin-bottom": isExpr() ? '4px' : '12px' }}
          />
          {isExpr() && (
            <div style={{
              display: 'flex',
              "align-items": 'center',
              gap: '6px',
              "margin-bottom": '12px',
              "font-size": '11px',
              "font-family": inspectorStyles.sectionTitle["font-family"],
              color: 'var(--app-accent, #38bdf8)',
              background: 'rgba(56, 189, 248, 0.08)',
              padding: '4px 8px',
              "border-radius": '6px',
              border: '1px solid rgba(56, 189, 248, 0.2)'
            }}>
              <span style={{ opacity: 0.75 }}>↳ Resolved:</span>
              <span style={{ "font-family": 'inherit', "font-weight": '600' }}>
                {String(resolvedVal() ?? '')}
              </span>
            </div>
          )}
        </>
      )}
        </>
      )}
    </>
  );
}

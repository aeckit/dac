import { createTrackedEffect } from 'solid-js';
import { inspectorStyles } from './inspectorStyles';
import { ToggleSwitch } from './ToggleSwitch';

export function DocumentField(props: {
  keyName: string;
  doc: () => any;
  builder: () => any;
}) {
  const val = () => props.doc()?.[props.keyName];
  const isNum = () => typeof val() === 'number';
  const isBool = () => typeof val() === 'boolean';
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
            checked={() => Boolean(val())}
            onChange={(next) => props.builder().mutateDocument((d: any) => { d[props.keyName] = next; })}
            label={props.keyName}
            dataKey={props.keyName}
          />
        </div>
      ) : (
        <>
          <label style={inspectorStyles.label}>{props.keyName}</label>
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
                  props.builder().mutateDocument((d: any) => { d[props.keyName] = parsed; });
                }
              } else {
                props.builder().mutateDocument((d: any) => { d[props.keyName] = raw; });
              }
            }}
            onChange={(e) => {
              if (isNum()) {
                const parsed = parseFloat(e.currentTarget.value);
                const finalVal = isNaN(parsed) ? 0 : parsed;
                e.currentTarget.value = String(finalVal);
                props.builder().mutateDocument((d: any) => { d[props.keyName] = finalVal; });
              }
            }}
            onBlur={() => {
              if (inputRef) {
                const v = val();
                inputRef.value = v !== undefined && v !== null ? String(v) : '';
              }
            }}
            style={{ ...inspectorStyles.input, "margin-bottom": '12px' }}
          />
        </>
      )}
    </>
  );
}

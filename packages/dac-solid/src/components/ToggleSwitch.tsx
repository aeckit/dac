export interface ToggleSwitchProps {
  checked: () => boolean;
  onChange: (nextChecked: boolean) => void;
  label?: string;
  dataKey?: string;
  stopPropagation?: boolean;
}

export function ToggleSwitch(props: ToggleSwitchProps) {
  const isChecked = () => Boolean(props.checked());

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isChecked() ? 'true' : 'false'}
      aria-label={props.label}
      data-toggle={props.dataKey}
      onClick={(e) => {
        if (props.stopPropagation) {
          e.stopPropagation();
        }
        props.onChange(!isChecked());
      }}
      style={{
        position: 'relative',
        display: 'inline-flex',
        "align-items": 'center',
        width: '34px',
        height: '18px',
        padding: '2px',
        "border-radius": '9999px',
        border: 'none',
        background: isChecked() ? 'var(--app-accent, #38bdf8)' : 'var(--app-border, #475569)',
        cursor: 'pointer',
        transition: 'background-color 0.15s ease',
        "flex-shrink": 0,
        "box-sizing": 'border-box',
      }}
    >
      <span
        style={{
          display: 'block',
          width: '14px',
          height: '14px',
          "border-radius": '9999px',
          background: '#ffffff',
          "box-shadow": '0 1px 2px rgba(0, 0, 0, 0.25)',
          transform: isChecked() ? 'translateX(16px)' : 'translateX(0px)',
          transition: 'transform 0.15s ease',
        }}
      />
    </button>
  );
}

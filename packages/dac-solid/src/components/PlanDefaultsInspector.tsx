import { For, Show } from 'solid-js';
import { inspectorStyles } from './inspectorStyles';
import { WALL_JUSTIFICATION_OPTIONS } from './inspectorFieldConfig';

export function PlanDefaultsInspector(props: {
  doc: () => any;
  builder: () => any;
}) {
  const defaults = () => props.doc()?.wallDefaults || {};
  const wallTypeEntries = () => Object.entries(props.doc()?.wallTypes || {}) as Array<[string, any]>;

  const updateDefault = (key: string, value: any) => {
    props.builder().plan.updateWallDefaults({ [key]: value });
  };

  return (
    <Show when={props.doc()?.type === 'CAD::Plan'}>
      <div style={{ "margin-bottom": '16px' }} data-plan-defaults-inspector="true">
        <p style={inspectorStyles.sectionTitle}>Plan Wall Defaults</p>

        <label style={inspectorStyles.label}>Exterior Justification</label>
        <select
          data-plan-default="exteriorJustification"
          value={defaults().exteriorJustification ?? 'exteriorFace'}
          onChange={(e) => updateDefault('exteriorJustification', e.currentTarget.value)}
          style={{ ...inspectorStyles.input, "margin-bottom": '12px' }}
        >
          <For each={WALL_JUSTIFICATION_OPTIONS}>
            {(opt) => <option value={opt.value}>{opt.label}</option>}
          </For>
        </select>

        <label style={inspectorStyles.label}>Interior Justification</label>
        <select
          data-plan-default="interiorJustification"
          value={defaults().interiorJustification ?? 'center'}
          onChange={(e) => updateDefault('interiorJustification', e.currentTarget.value)}
          style={{ ...inspectorStyles.input, "margin-bottom": '12px' }}
        >
          <For each={WALL_JUSTIFICATION_OPTIONS}>
            {(opt) => <option value={opt.value}>{opt.label}</option>}
          </For>
        </select>

        <label style={inspectorStyles.label}>Exterior Side</label>
        <select
          data-plan-default="exteriorSide"
          value={defaults().exteriorSide ?? 'auto'}
          onChange={(e) => updateDefault('exteriorSide', e.currentTarget.value)}
          style={{ ...inspectorStyles.input, "margin-bottom": '12px' }}
        >
          <option value="auto">Auto (Loop Outward)</option>
          <option value="left">Left of P1→P2</option>
          <option value="right">Right of P1→P2</option>
        </select>

        <label style={inspectorStyles.label}>Default Thickness (in)</label>
        <input
          data-plan-default="defaultThickness"
          type="number"
          step="0.5"
          value={defaults().defaultThickness ?? 5.5}
          onChange={(e) => {
            const parsed = parseFloat(e.currentTarget.value);
            if (!isNaN(parsed) && parsed > 0) {
              updateDefault('defaultThickness', parsed);
            }
          }}
          style={{ ...inspectorStyles.input, "margin-bottom": '12px' }}
        />

        <Show when={wallTypeEntries().length > 0}>
          <p style={{ ...inspectorStyles.sectionTitle, "margin-top": '12px' }}>Wall Types</p>
          <div style={{ display: 'flex', "flex-direction": 'column', gap: '6px' }}>
            <For each={wallTypeEntries()}>
              {([id, wt]) => (
                <div style={{ ...inspectorStyles.cardItem, cursor: 'default' }}>
                  <div style={{ "font-size": '11px', "font-weight": '600', color: 'var(--app-text, inherit)' }}>
                    {wt.label || id}
                  </div>
                  <div style={{ "font-size": '10px', color: 'var(--app-text-muted, #94a3b8)' }}>
                    {id} • {(wt.layers || []).length} layer(s)
                  </div>
                </div>
              )}
            </For>
          </div>
        </Show>
      </div>
    </Show>
  );
}

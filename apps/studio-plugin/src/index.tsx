import { render } from '@solidjs/web';
import type { StudioHost } from './hostTypes';
import { DacFileViewer } from './DacFileViewer';
import { DrawingsPanel } from './DrawingsPanel';

export function mount(container: HTMLElement, host: StudioHost): () => void {
  container.innerHTML = '';

  const dispose = render(() => {
    if (host.panelId === 'drawings') {
      return <DrawingsPanel host={host} />;
    }
    if (host.filePath) {
      return <DacFileViewer host={host} filePath={host.filePath} />;
    }
    return (
      <div style={{ padding: '16px', color: 'var(--muted)', 'font-family': 'var(--font-mono)' }}>
        Open any CAD::* JSON document or switch to the Drawings left panel.
      </div>
    );
  }, container);

  return () => {
    dispose();
    container.innerHTML = '';
  };
}

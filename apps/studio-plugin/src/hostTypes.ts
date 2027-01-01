/** Minimal StudioHost contract matching aeckit/studio PLUGINS.md (zero studio import). */

export interface StudioFilePayload {
  path: string;
  name: string;
  content: string;
  encoding: 'utf-8' | 'base64';
  isBinary: boolean;
  mimeType: string;
  size: number;
  mtime: number;
}

export type InspectorTab = 'properties' | 'source';

export interface StudioInspectorHost {
  readonly container: HTMLElement;
  setAvailable: (available: boolean) => void;
  setOpen: (open: boolean) => void;
  setTab: (tab: InspectorTab) => void;
  setTitle: (title: string) => void;
  setSourcePath: (path: string | null) => void;
  isOpen: () => boolean;
  activeTab: () => InspectorTab;
  onChange: (cb: (state: { open: boolean; tab: InspectorTab }) => void) => () => void;
}

export interface StudioHost {
  pluginId: string;
  filePath?: string;
  viewId?: string;
  panelId?: string;
  inspector?: StudioInspectorHost;
  getSettings: <T = Record<string, unknown>>() => T;
  onSettingsChange: (cb: (settings: Record<string, unknown>) => void) => () => void;
  readFile: (path: string) => Promise<StudioFilePayload>;
  writeFile: (
    path: string,
    content: string,
    expectedMtime?: number
  ) => Promise<{ path: string; size: number; mtime: number }>;
  deleteFile: (path: string) => Promise<void>;
  listFiles: (includeHidden?: boolean) => Promise<string[]>;
  watch: (
    pattern: string,
    callback: (event: { path: string; change: string }) => void
  ) => () => void;
  callAction: <T = unknown>(actionName: string, payload?: Record<string, unknown>) => Promise<T>;
  openFile: (path: string) => void;
  sendToChat: (prompt: string) => Promise<void>;
}

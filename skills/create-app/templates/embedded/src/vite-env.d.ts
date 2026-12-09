/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Exact origin of the DIAL Chat deployment that embeds this app, such as https://chat.example.com. */
  readonly VITE_DIAL_HOST_ORIGIN?: string;
  /** Custom Viewers and visualizers only: the protocol name, equal to the viewer title or visualizer name. */
  readonly VITE_DIAL_APP_NAME?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

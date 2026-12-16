/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "1" only in the canary build (story 0.1-02). */
  readonly VITE_DONOTE_CANARY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

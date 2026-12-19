/// <reference types="vite/client" />

declare module "*.vue" {
  import type { DefineComponent } from "vue";
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>;
  export default component;
}

interface ImportMetaEnv {
  readonly VITE_KOMODO_HOST?: string;
  readonly VITE_AUTH_HOST?: string;
  readonly VITE_SUPPORTER_HOST?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

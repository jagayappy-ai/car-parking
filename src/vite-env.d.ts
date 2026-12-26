/// <reference types="vite/client" />

declare const __LAN_HOST__: string;

declare module 'virtual:drift-assets' {
  /** public/models/ dagi fayl nomlari */
  export const MODELS: string[];
  /** public/sounds/<id>/ dagi fayl nomlari */
  export const SOUNDS: Record<string, string[]>;
  export const CREDITS: Record<string, { title: string; author: string; license: string; source: string }>;
}

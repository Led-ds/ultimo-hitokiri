/// <reference types="vite/client" />

declare const __APP_COMMIT_HASH__: string;

declare module 'node:child_process' {
  export function execSync(
    command: string,
    options?: { readonly stdio?: ReadonlyArray<string> },
  ): { toString(): string };
}

declare const process: {
  readonly env: Record<string, string | undefined>;
};

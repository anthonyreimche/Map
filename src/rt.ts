// Runtime bindings. JSX in every module compiles (classic transform) to
// React.createElement, resolved against the `React` re-exported here — the
// instance the host injects at activate(). A second React would break hooks.

import type { SafelightAPI } from "./safelight";

export let React!: typeof import("react");
export let api!: SafelightAPI;
export let ui!: SafelightAPI["ui"];

/** api.i18n.t: a message in the interface's language, keyed by its English. */
export type Translate = SafelightAPI["i18n"]["t"];

export function initRuntime(host: SafelightAPI): void {
  api = host;
  React = host.react;
  ui = host.ui;
}

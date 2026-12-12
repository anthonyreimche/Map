// Map in the interface's language (Safelight 3.2.11, #326). Its text is keyed
// by the English: the view, toolbar, strip and Set location read it through
// api.i18n, and what Map registers (the module, the Untagged panel, the
// shortcut, the menu items, Preferences ▸ Map) Safelight translates under the
// same keys. A menu item whose label counts photos is a function, so it
// translates itself. Every locale file translates every key Map shows; en.json
// holds only the English plural forms.

import * as React from "react";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { closeFocusChannel } from "../src/channel";
import { activate } from "../src/index";
import { LocationDialogHost } from "../src/LocationDialog";
import { initRuntime } from "../src/rt";
import { StatusBar } from "../src/StatusBar";
import { initStore, store } from "../src/store";
import { Toolbar } from "../src/Toolbar";
import { UntaggedStrip } from "../src/UntaggedStrip";
import manifest from "../safelight.json";
import { createFakeChannel } from "./fake-channel";
import { createHarness, located, photo, type Harness, type Message } from "./harness";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LOCALES = join(ROOT, "locales");
const locale = (code: string): Record<string, Message> =>
  JSON.parse(readFileSync(join(LOCALES, `${code}.json`), "utf8"));
const forms = (message: Message): string[] =>
  typeof message === "string" ? [message] : Object.values(message).filter((form) => form !== undefined);
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

/** Every key the source hands api.i18n as a literal: the map view's notices
 *  and menu are reached only with a renderer, so they are read from the source. */
function literalKeys(): string[] {
  const dir = join(ROOT, "src");
  const keys: string[] = [];
  for (const file of readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".d.ts"))) {
    const source = readFileSync(join(dir, file), "utf8");
    for (const m of source.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) keys.push(JSON.parse(`"${m[1]}"`));
  }
  return keys;
}

const PHOTOS = [located("a", 1, 1), located("b", 2, 2), photo({ id: "c" })];

afterEach(() => {
  cleanup();
  closeFocusChannel();
});

function mount(options: Parameters<typeof createHarness>[0] = {}): Harness {
  const h = createHarness({ photos: PHOTOS, ...options });
  initRuntime(h.api);
  initStore();
  return h;
}

/** Every key Map shows: what it registers, what its menu items and panels ask
 *  for in their states, and every literal message in its source. */
function shownKeys(): Set<string> {
  const keys = new Set<string>([manifest.name, ...literalKeys()]);
  const registered = createHarness({ photos: PHOTOS });
  activate(registered.api, { channelFactory: createFakeChannel().factory });
  for (const m of registered.modules) keys.add(m.label);
  for (const p of registered.panels) keys.add(p.title);
  for (const k of registered.keybindings) keys.add(k.label);
  for (const item of registered.menuItems) {
    if (typeof item.label === "string") keys.add(item.label);
    else for (const ids of [["a"], ["a", "b"]]) item.label(ids);
  }
  for (const s of registered.settings) {
    if (s.title) keys.add(s.title);
    for (const f of s.fields) {
      keys.add(f.label);
      if (f.hint) keys.add(f.hint);
    }
  }
  for (const k of registered.asked) keys.add(k);
  closeFocusChannel();

  const h = mount();
  render(<Toolbar />);
  render(<StatusBar />);
  render(<UntaggedStrip />);
  render(<LocationDialogHost />);
  for (const request of [
    { ids: [], initial: null },
    { ids: ["a"], initial: { lat: 1, lon: 1 }, current: true },
    { ids: ["a", "c"], initial: null },
  ]) {
    act(() => store().getState().setLocationRequest(request));
  }
  act(() => store().getState().setOverlays([{ key: "ride", label: "Ride", lines: [], points: [], bounds: null }]));
  for (const k of h.asked) keys.add(k);
  return keys;
}

describe("Map in other languages", () => {
  it("declares the languages it ships, and needs the Safelight that reads them", () => {
    const files = readdirSync(LOCALES).map((f) => f.replace(/\.json$/, "")).sort();
    expect([...manifest.languages.available].sort()).toEqual(files);
    expect(manifest.minAppVersion).toBe("3.2.11");
  });

  it("translates every key it shows, in every language, with the same placeholders", () => {
    const keys = [...shownKeys()].sort();
    for (const code of manifest.languages.available.filter((c) => c !== "en")) {
      const table = locale(code);
      expect(keys.filter((k) => !(k in table)), `${code} is missing`).toEqual([]);
      expect(Object.keys(table).filter((k) => !keys.includes(k)), `${code} has unused`).toEqual([]);
      for (const k of keys) for (const form of forms(table[k])) expect(placeholders(form), `${code} ${k}`).toEqual(placeholders(k));
    }
  });

  it("gives English only the plural forms of keys it shows", () => {
    const keys = shownKeys();
    for (const [k, message] of Object.entries(locale("en"))) {
      expect(keys.has(k), k).toBe(true);
      expect(typeof message, k).toBe("object");
      for (const form of forms(message)) expect(placeholders(form), k).toEqual(placeholders(k));
    }
  });

  it("words the toolbar and the counts in the language in use, its numbers grouped as that language groups them", () => {
    const de = locale("de");
    mount({ language: "de", messages: de });
    render(<Toolbar />);
    render(<StatusBar />);
    act(() => store().getState().setCounts(1200, 2400, 3));
    expect(screen.getByText("1.200 von 2.400 Fotos mit Ortsangabe · 3 in der Ansicht")).toBeTruthy();
    expect(screen.getByRole("button", { name: String(de["Fit to photos"]) })).toBeTruthy();
    expect(screen.getByRole("button", { name: String(de.Undo) })).toBeTruthy();
  });

  it("names the Set location menu item in the language in use, with its count", () => {
    const fr = locale("fr");
    const h = createHarness({ photos: PHOTOS, language: "fr", messages: fr });
    activate(h.api, { channelFactory: createFakeChannel().factory });
    const set = h.menuItems.find((i) => typeof i.label === "function" && i.label(["a"]) === fr["Set location…"]);
    expect(set && typeof set.label === "function" ? set.label(["a", "b"]) : null).toBe("Définir le lieu… (2)");
  });

  it("titles Set location and counts its photos in the language in use", () => {
    const zh = locale("zh-Hant");
    mount({ language: "zh-Hant", messages: zh });
    render(<LocationDialogHost />);
    act(() => store().getState().setLocationRequest({ ids: ["a", "c"], initial: null }));
    expect(screen.getByRole("dialog", { name: String(zh["Set location"]) })).toBeTruthy();
    expect(screen.getByRole("button", { name: "設定 2 張相片的位置" })).toBeTruthy();
  });
});

import * as React from "react";
import { create } from "zustand";
import type {
  ActiveIdState,
  AppStore,
  ButtonProps,
  CatalogPhoto,
  CatalogState,
  ContextMenuProps,
  DialogProps,
  FieldProps,
  GridFilterContribution,
  GridMenuItemContribution,
  KeyActionContribution,
  ModuleContribution,
  NoticeOptions,
  NumberInputProps,
  PanelContribution,
  RowProps,
  SafelightAPI,
  SectionProps,
  SettingsContribution,
  SlotContribution,
  StackProps,
  StylesheetContribution,
  TextInputProps,
  TextProps,
  ThumbnailProps,
  ToggleProps,
  UIKit,
  UIState,
  UITokens,
  VirtualGridProps,
} from "../src/safelight";
import { act } from "@testing-library/react";
import { createFakeVariables, type FakeVariables } from "./fake-variables";
import en from "../locales/en.json";

/** A locale file's message: text, or plural forms picked by `count`. */
export type Message = string | Readonly<{ other: string } & Partial<Record<string, string>>>;

const english: Readonly<Record<string, Message>> = en;

/** Fills `{name}` placeholders and picks a plural form the way core does. */
function format(message: Message, values: Readonly<Record<string, string | number>> | undefined, language: string): string {
  const count = values?.count;
  const text =
    typeof message === "string"
      ? message
      : typeof count === "number"
        ? (message[`=${count}`] ?? message[new Intl.PluralRules(language).select(count)] ?? message.other)
        : message.other;
  return text.replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));
}

export function photo(over: Partial<CatalogPhoto> & { id: string }): CatalogPhoto {
  return {
    filename: `${over.id}.NEF`,
    relPath: `${over.id}.NEF`,
    folder: "",
    directoryHandle: null,
    fileHandle: null,
    thumbnailBlob: null,
    thumbnailUrl: null,
    width: 6000,
    height: 4000,
    fileSize: 0,
    mimeType: "image/x-nikon-nef",
    rating: 0,
    colorLabel: "none",
    flag: "none",
    rotation: 0,
    keywords: [],
    dateCreated: 0,
    dateImported: 0,
    exif: {},
    ...over,
  };
}

/** A photo at a location; `t` is the EXIF capture string. */
export function located(id: string, lat: number, lon: number, t?: string): CatalogPhoto {
  return photo({ id, exif: { gpsLatitude: lat, gpsLongitude: lon, ...(t ? { dateTimeOriginal: t } : {}) } });
}

export async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
  });
}

const Button = ({ children, onClick, disabled, title, "aria-label": ariaLabel, active, type = "button", style }: ButtonProps) => (
  <button type={type} onClick={onClick} disabled={disabled} title={title} aria-label={ariaLabel} aria-pressed={active} style={style}>
    {children}
  </button>
);
const Toggle = ({ checked, onChange, label, ariaLabel }: ToggleProps) => (
  <label>
    <input type="checkbox" checked={checked} aria-label={ariaLabel} onChange={(e) => onChange(e.target.checked)} />
    {label}
  </label>
);
const NumberInput = ({ value, onChange, "aria-label": ariaLabel }: NumberInputProps) => (
  <input type="number" value={value} aria-label={ariaLabel} onChange={(e) => onChange(Number(e.target.value))} />
);
const TextInput = ({ value, onChange, placeholder, "aria-label": ariaLabel, autoFocus }: TextInputProps) => (
  <input value={value} placeholder={placeholder} aria-label={ariaLabel} autoFocus={autoFocus} onChange={(e) => onChange(e.target.value)} />
);
const Field = ({ label, children }: FieldProps) => (
  <div>
    {label != null && <span>{label}</span>}
    {children}
  </div>
);
const Section = ({ title, right, children }: SectionProps) => (
  <section>
    <h3>{title}</h3>
    {right}
    {children}
  </section>
);
const Row = ({ children }: RowProps) => <div>{children}</div>;
const Stack = ({ children }: StackProps) => <div>{children}</div>;
const Text = ({ tone = "primary", size = "sm", role, title, children }: TextProps) => (
  <span data-kit="text" data-tone={tone} data-size={size} role={role} title={title}>
    {children}
  </span>
);

type FakeUi = Pick<UIKit, "Button" | "Toggle" | "NumberInput" | "TextInput" | "Field" | "Section" | "Row" | "Stack" | "Text"> & {
  tokens: Partial<Record<keyof UITokens, string>>;
};

const ui: FakeUi = {
  Button,
  Toggle,
  NumberInput,
  TextInput,
  Field,
  Section,
  Row,
  Stack,
  Text,
  tokens: {
    surface0: "#525252",
    surface1: "#5e5e5e",
    surface2: "#666666",
    surface3: "#707070",
    surface4: "#7a7a7a",
    border: "#3b3b3b",
    textPrimary: "#f0f0f0",
    textSecondary: "#c4c4c4",
    textMuted: "#9c9c9c",
    accent: "#4a90d9",
    fontMono: "monospace",
  },
};

const Thumbnail = React.memo(({ photo: p, selected, active, size, onClick, onDoubleClick, onContextMenu, onDragStart }: ThumbnailProps) => (
  <div
    data-photo-id={p.id}
    data-selected={selected}
    data-active={active}
    data-size={size}
    draggable={!!onDragStart}
    onClick={(e) => onClick(p.id, e)}
    onDoubleClick={onDoubleClick ? () => onDoubleClick(p.id) : undefined}
    onContextMenu={onContextMenu ? (e) => onContextMenu(p.id, e) : undefined}
    onDragStart={onDragStart ? (e) => onDragStart(p.id, e) : undefined}
  >
    {p.filename}
  </div>
));

// Core's VirtualGrid windows the cells to its viewport; jsdom has no layout,
// so this mounts every cell at the size a 112 px tall strip works out to.
const FAKE_VIEWPORT = { width: 600, height: 112 };
const cellSize = (size: VirtualGridProps<unknown>["cellHeight"]) => (typeof size === "function" ? size(FAKE_VIEWPORT) : size);
function VirtualGrid<T>({ items, direction, cellWidth, cellHeight, rows, gap, padding, renderCell, getKey, className, "aria-label": ariaLabel }: VirtualGridProps<T>) {
  const cell = { width: cellSize(cellWidth ?? 0), height: cellSize(cellHeight) };
  return (
    <div
      data-kit="virtual-grid"
      data-direction={direction}
      data-rows={rows}
      data-gap={gap}
      data-padding={padding}
      className={className}
      aria-label={ariaLabel}
    >
      {items.map((item, i) => (
        <div key={getKey(item)}>{renderCell(item, i, cell)}</div>
      ))}
    </div>
  );
}

// Core's Dialog, minus its portal, focus trap and shortcut pause: Esc closes, Enter submits
// unless a button has the key, and a backdrop press closes only when allowed.
function Dialog({ title, labelledBy, onClose, onSubmit, width, footer, dismissOnBackdrop = true, children }: DialogProps) {
  const titleId = React.useId();
  return (
    <div data-testid="dialog-backdrop" onClick={(e) => e.target === e.currentTarget && dismissOnBackdrop && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={title === undefined ? labelledBy : titleId}
        data-width={width}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onClose();
          } else if (e.key === "Enter" && onSubmit && !(e.target instanceof HTMLButtonElement)) {
            e.preventDefault();
            onSubmit();
          }
        }}
      >
        {title !== undefined && <div id={titleId}>{title}</div>}
        {children}
        {footer}
      </div>
    </div>
  );
}

const ContextMenu = ({ x, y, items, onClose }: ContextMenuProps) => (
  <div role="menu" style={{ position: "fixed", left: x, top: y }}>
    {items.map((item) =>
      item === "separator" ? (
        <hr key="separator" />
      ) : (
        <button
          key={item.label}
          role="menuitem"
          disabled={item.disabled}
          title={"title" in item && typeof item.title === "string" ? item.title : undefined}
          onClick={() => {
            item.onClick();
            onClose();
          }}
        >
          {item.label}
        </button>
      ),
    )}
  </div>
);

export interface Harness {
  api: SafelightAPI;
  modules: ModuleContribution[];
  panels: PanelContribution[];
  keybindings: KeyActionContribution[];
  gridFilters: Map<string, GridFilterContribution>;
  /** Every registerGridFilter call's id, in order (re-registrations included). */
  filterRegistrations: string[];
  menuItems: GridMenuItemContribution[];
  settings: SettingsContribution[];
  stylesheets: StylesheetContribution[];
  slots: SlotContribution[];
  navigations: string[];
  /** The module this window was popped out for, as navigation.ownModule() answers; null in the main window. */
  own: { module: string | null };
  /** The module this window shows, as navigation.current() answers. */
  shown: { module: string };
  /** The handlers api.ui.onEscape holds now, the newest last. */
  escapes: (() => void)[];
  /** Every api.ui.notify call, in order. */
  notices: (string | NoticeOptions)[];
  /** Every api.catalog.selectByClick call: the photo and its surface's order. */
  selectClicks: { id: string; orderedIds: readonly string[] }[];
  requested: string[];
  relocated: CatalogPhoto[][];
  values: Map<string, unknown>;
  catalog: AppStore<CatalogState>;
  theme: AppStore<ActiveIdState>;
  contextMenus: string[];
  /** Shared by every harness given the same instance, to test two extensions against one set of variables. */
  variables: FakeVariables;
  /** Every key the extension asked api.i18n for, in any language. */
  asked: Set<string>;
}

type FakeCatalogState = Pick<
  CatalogState,
  "photos" | "selectedIds" | "activePhotoId" | "select" | "toggleSelect" | "selectRange" | "setActivePhoto" | "setRating" | "relocatePhotos"
>;

type FakeApi = Pick<
  SafelightAPI,
  | "version"
  | "extensionId"
  | "react"
  | "registerModule"
  | "registerPanel"
  | "registerKeybinding"
  | "registerGridFilter"
  | "registerGridMenuItem"
  | "registerSettings"
  | "registerStylesheet"
  | "registerSlot"
  | "settings"
  | "cursors"
  | "variables"
  | "i18n"
> & {
  ui: FakeUi & Pick<SafelightAPI["ui"], "onEscape" | "notify">;
  develop: Pick<SafelightAPI["develop"], "framePoint">;
  // Core's Dialog returns a portal; the fake renders in place.
  components: Pick<SafelightAPI["components"], "Thumbnail" | "ContextMenu" | "VirtualGrid"> & { Dialog: typeof Dialog };
  stores: Pick<SafelightAPI["stores"], "create" | "useCatalogStore" | "useUIStore" | "useThemeStore">;
  navigation: Pick<SafelightAPI["navigation"], "goTo" | "ownModule" | "current">;
  keybindings: Pick<SafelightAPI["keybindings"], "matches">;
  catalog: Pick<
    SafelightAPI["catalog"],
    "useVisiblePhotos" | "usePhotoActions" | "useCullingShortcuts" | "requestThumbnail" | "selectByClick"
  >;
};

export function createHarness(
  opts: {
    photos?: CatalogPhoto[];
    variables?: FakeVariables;
    extensionId?: string;
    language?: string;
    /** The language's locale file; a key it lacks falls back to en.json, then to the key. */
    messages?: Readonly<Record<string, Message>>;
  } = {},
): Harness {
  const variables = opts.variables ?? createFakeVariables();
  const language = opts.language ?? "en";
  const messages = opts.messages ?? {};
  const asked = new Set<string>();
  const t = (key: string, values?: Readonly<Record<string, string | number>>): string => {
    asked.add(key);
    return format(messages[key] ?? english[key] ?? key, values, language);
  };
  const h = {
    modules: [] as ModuleContribution[],
    panels: [] as PanelContribution[],
    keybindings: [] as KeyActionContribution[],
    gridFilters: new Map<string, GridFilterContribution>(),
    filterRegistrations: [] as string[],
    menuItems: [] as GridMenuItemContribution[],
    settings: [] as SettingsContribution[],
    stylesheets: [] as StylesheetContribution[],
    slots: [] as SlotContribution[],
    navigations: [] as string[],
    own: { module: null as string | null },
    shown: { module: "map" },
    escapes: [] as (() => void)[],
    notices: [] as (string | NoticeOptions)[],
    selectClicks: [] as { id: string; orderedIds: readonly string[] }[],
    requested: [] as string[],
    relocated: [] as CatalogPhoto[][],
    values: new Map<string, unknown>(),
    contextMenus: [] as string[],
  };
  const listeners = new Set<(key: string, value: unknown) => void>();

  // select, toggleSelect and selectRange follow core's catalogue store
  // (src/state/catalog-store.ts), minus its cross-window broadcasts.
  const fakeCatalog = create<FakeCatalogState>((set, get) => ({
    photos: opts.photos ?? [],
    selectedIds: new Set<string>(),
    activePhotoId: null,
    select: (id) => set({ selectedIds: new Set([id]), activePhotoId: id }),
    toggleSelect: (id) => {
      const { selectedIds, activePhotoId } = get();
      const next = new Set(selectedIds);
      if (!next.has(id)) {
        next.add(id);
        set({ selectedIds: next, activePhotoId: id });
        return;
      }
      next.delete(id);
      const active = activePhotoId === id ? ([...next].pop() ?? null) : activePhotoId;
      set({ selectedIds: next, activePhotoId: active });
    },
    selectRange: (id, orderedIds) => {
      const { photos, activePhotoId, selectedIds } = get();
      if (!activePhotoId) {
        set({ selectedIds: new Set([id]), activePhotoId: id });
        return;
      }
      const order = orderedIds ?? photos.map((p) => p.id);
      const a = order.indexOf(activePhotoId);
      const b = order.indexOf(id);
      if (a === -1 || b === -1) return;
      const [lo, hi] = a < b ? [a, b] : [b, a];
      set({ selectedIds: new Set([...selectedIds, ...order.slice(lo, hi + 1)]) });
    },
    setActivePhoto: (id) => set({ activePhotoId: id }),
    setRating: async (id, rating) =>
      set((s) => ({ photos: s.photos.map((p) => (p.id === id ? { ...p, rating } : p)) })),
    relocatePhotos: async (updated) => {
      h.relocated.push(updated);
      const byId = new Map(updated.map((p) => [p.id, p] as const));
      set((s) => ({ photos: s.photos.map((p) => byId.get(p.id) ?? p) }));
    },
  }));
  const catalog = fakeCatalog as unknown as AppStore<CatalogState>;
  const theme = create<ActiveIdState>(() => ({ activeId: "core.neutral" }));
  const uiStore = create<Pick<UIState, "activeModule" | "detached">>(() => ({ activeModule: "map", detached: new Set<string>() }));

  const fake: FakeApi = {
    version: 1,
    extensionId: opts.extensionId ?? "map",
    react: React,
    registerModule: (c) => void h.modules.push(c),
    registerPanel: (c) => void h.panels.push(c),
    registerKeybinding: (c) => void h.keybindings.push(c),
    registerGridFilter: (c) => {
      h.gridFilters.set(c.id, c);
      h.filterRegistrations.push(c.id);
    },
    registerGridMenuItem: (c) => void h.menuItems.push(c),
    registerSettings: (c) => void h.settings.push(c),
    registerStylesheet: (c) => void h.stylesheets.push(c),
    registerSlot: (c) => void h.slots.push(c),
    settings: {
      get: <T,>(key: string, fallback: T): T => (h.values.has(key) ? (h.values.get(key) as T) : fallback),
      set: (key, value) => {
        h.values.set(key, value);
        for (const l of listeners) l(key, value);
      },
      onChange: (cb) => {
        listeners.add(cb);
        return () => listeners.delete(cb);
      },
    },
    ui: {
      ...ui,
      onEscape: (handler) => {
        h.escapes.push(handler);
        return () => void h.escapes.splice(h.escapes.indexOf(handler), 1);
      },
      notify: (notice) => {
        h.notices.push(notice);
        return { update: () => {}, close: () => {} };
      },
    },
    // A theme's override shows as the token's name, so a test can tell which token was asked for.
    cursors: { labels: {}, resolve: (token) => `cursor:${token}` },
    develop: {
      framePoint: (el, clientX, clientY) => {
        const box = el.getBoundingClientRect();
        const sx = el instanceof HTMLElement && el.offsetWidth ? box.width / el.offsetWidth || 1 : 1;
        const sy = el instanceof HTMLElement && el.offsetHeight ? box.height / el.offsetHeight || 1 : 1;
        return { x: (clientX - box.left) / sx, y: (clientY - box.top) / sy };
      },
    },
    components: { Thumbnail, ContextMenu, Dialog, VirtualGrid },
    stores: { create, useCatalogStore: catalog, useUIStore: uiStore as unknown as AppStore<UIState>, useThemeStore: theme },
    navigation: { goTo: (m) => void h.navigations.push(m), ownModule: () => h.own.module, current: () => h.shown.module },
    // Core's default undo combo, left to a text field the way core leaves it.
    keybindings: {
      matches: (e, actionId) =>
        actionId === "develop.undo" &&
        e instanceof KeyboardEvent &&
        e.ctrlKey &&
        !e.shiftKey &&
        !e.altKey &&
        e.key.toLowerCase() === "z" &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement),
    },
    catalog: {
      useVisiblePhotos: (options) => {
        const photos = catalog((s) => s.photos);
        const skip = new Set(options?.without ?? []);
        const filters = [...h.gridFilters.values()].filter((f) => !skip.has(f.id));
        return photos.filter((p) => filters.every((f) => f.test(p)));
      },
      usePhotoActions: () => ({
        // Like core's menu, right-clicking a photo outside the selection selects it.
        onContextMenu: (id) => {
          h.contextMenus.push(id);
          if (!catalog.getState().selectedIds.has(id)) catalog.getState().select(id);
        },
        overlays: null,
      }),
      useCullingShortcuts: () => {},
      requestThumbnail: (id) => void h.requested.push(id),
      // As core takes a click in a photo surface: Shift extends over the
      // surface's order, Ctrl or Cmd toggles, a plain click selects alone.
      selectByClick: (id, e, orderedIds) => {
        h.selectClicks.push({ id, orderedIds });
        const s = catalog.getState();
        if (e.shiftKey) s.selectRange(id, [...orderedIds]);
        else if (e.ctrlKey || e.metaKey) s.toggleSelect(id);
        else s.select(id);
      },
    },
    variables: variables.forExtension(opts.extensionId ?? "map"),
    i18n: {
      t,
      useT: () => t,
      language: () => language,
      useLanguage: () => language,
      onChange: () => () => {},
    },
  };
  return { ...h, api: fake as unknown as SafelightAPI, variables, catalog, theme, asked };
}

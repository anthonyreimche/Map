import { syncInViewFilter } from "./filter";
import { applyUndo, catalogDeps } from "./geotag";
import { React, api, ui } from "./rt";
import { MODULE_ID, store, useMapStore } from "./store";

const n = (v: number) => v.toLocaleString("en-US");

export function countsText(located: number, total: number, inView: number): string {
  return `${n(located)} of ${n(total)} ${total === 1 ? "photo has" : "photos have"} a location · ${n(inView)} in view`;
}

/** True in a pop-out window, which can't reach the main window's Library grid,
 *  so the toggle that filters it to the map view has nothing to act on. */
export function isDetachedWindow(): boolean {
  return api.navigation.ownModule() !== null;
}

/** Pop the newest undo entry and restore it. A failed write puts the entry
 *  back on the stack — it becomes the top again — so the user can retry;
 *  either way the error goes to the app's notices. */
export async function undoLast(): Promise<void> {
  const entry = store().getState().popUndo();
  if (!entry) return;
  try {
    await applyUndo(entry, catalogDeps());
  } catch (e) {
    store().getState().pushUndo(entry);
    api.ui.notify({ message: e instanceof Error ? e.message : String(e), tone: "error" });
  }
}

/** Core's undo action: its live combo (Ctrl+Z unless rebound) undoes the
 *  newest placement while the Map shows, as it undoes an edit in Develop. */
export const UNDO_ACTION = "develop.undo";

function useUndoKey(): void {
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || api.navigation.current() !== MODULE_ID) return;
      if (store().getState().undo.length === 0 || !api.keybindings.matches(e, UNDO_ACTION)) return;
      e.preventDefault();
      void undoLast();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}

/** Fits the map to one of the overlays other extensions draw (map.overlays). */
function OverlaysMenu() {
  const overlays = useMapStore((s) => s.overlays);
  const [at, setAt] = React.useState<{ x: number; y: number } | null>(null);
  const { Button } = ui;
  const { ContextMenu } = api.components;

  if (overlays.length === 0) return null;
  // No wrapper: a block box would set the button on a text baseline, below
  // the rest of the row.
  return (
    <>
      <Button
        size="sm"
        active={at !== null}
        aria-label="Overlays"
        title="Fit the map to a drawn overlay"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setAt(at ? null : { x: r.left, y: r.bottom + 2 });
        }}
      >
        Overlays ▾
      </Button>
      {at && (
        <ContextMenu
          x={at.x}
          y={at.y}
          onClose={() => setAt(null)}
          items={overlays.map((o) => {
            // The label may be empty; the key still names the overlay.
            const name = o.label || o.key;
            return { label: name, title: `Fit the map to ${name}`, onClick: () => store().getState().commands?.fitToOverlay(o.key) };
          })}
        />
      )}
    </>
  );
}

export function Toolbar() {
  const filterToView = useMapStore((s) => s.filterToView);
  const undo = useMapStore((s) => s.undo);
  const top = undo[undo.length - 1];
  const { Button, Toggle, Row } = ui;
  useUndoKey();

  const setFilter = (v: boolean) => {
    store().getState().setFilterToView(v);
    syncInViewFilter();
  };

  return (
    <Row gap={6} style={{ padding: "4px 8px", borderBottom: `1px solid ${ui.tokens.border}`, background: ui.tokens.surface1 }}>
      <Button size="sm" onClick={() => store().getState().commands?.fitToPhotos()} title="Zoom to every photo with a location">
        Fit to photos
      </Button>
      <OverlaysMenu />
      {!isDetachedWindow() && (
        <Toggle checked={filterToView} onChange={setFilter} label="Filter Library to map view" ariaLabel="Filter Library to map view" />
      )}
      <Button size="sm" disabled={!top} onClick={() => void undoLast()} title={top ? top.label : "Nothing to undo"}>
        {top ? top.label : "Undo"}
      </Button>
    </Row>
  );
}

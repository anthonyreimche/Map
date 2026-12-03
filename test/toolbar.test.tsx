import * as React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FILTER_ID } from "../src/filter";
import { initRuntime } from "../src/rt";
import { StatusBar } from "../src/StatusBar";
import { initStore, store } from "../src/store";
import { isDetachedWindow, Toolbar, countsText, undoLast } from "../src/Toolbar";
import { createHarness, flush, located, type Harness } from "./harness";

let h: Harness;
const originalUrl = window.location.href;

beforeEach(() => {
  h = createHarness({ photos: [located("a", 1, 1)] });
  initRuntime(h.api);
  initStore();
});

afterEach(() => {
  cleanup();
  window.history.replaceState({}, "", originalUrl);
});

describe("Toolbar", () => {
  it("fits to photos through the map's commands", () => {
    const fitToPhotos = vi.fn();
    store().getState().setCommands({ fitToPhotos, fitToOverlay: vi.fn(), focus: vi.fn() });
    render(<Toolbar />);
    fireEvent.click(screen.getByRole("button", { name: "Fit to photos" }));
    expect(fitToPhotos).toHaveBeenCalledTimes(1);
  });

  it("toggles the Library filter and re-registers it", () => {
    store().getState().setBounds({ west: 0, south: 0, east: 10, north: 10 });
    render(<Toolbar />);
    fireEvent.click(screen.getByLabelText("Filter Library to map view"));
    expect(store().getState().filterToView).toBe(true);
    expect(h.gridFilters.get(FILTER_ID)!.test(located("out", 50, 50))).toBe(false);
    fireEvent.click(screen.getByLabelText("Filter Library to map view"));
    expect(store().getState().filterToView).toBe(false);
    expect(h.gridFilters.get(FILTER_ID)!.test(located("out", 50, 50))).toBe(true);
  });

  it("disables Undo until there is something to undo, then names it", async () => {
    render(<Toolbar />);
    const undo = () => screen.getByRole("button", { name: /Undo/ });
    expect((undo() as HTMLButtonElement).disabled).toBe(true);
    act(() => store().getState().pushUndo({ label: "Undo placing 2 photos", previous: new Map([["a", null]]) }));
    expect(undo().textContent).toBe("Undo placing 2 photos");
    fireEvent.click(undo());
    await flush();
    expect(h.relocated[0][0].exif.gpsLatitude).toBeUndefined();
    expect(store().getState().undo).toEqual([]);
  });

  describe("the app's undo key", () => {
    const press = (target: Element | Window = window) => fireEvent.keyDown(target, { key: "z", code: "KeyZ", ctrlKey: true });

    it("undoes the last placement in the Map", async () => {
      render(<Toolbar />);
      act(() => store().getState().pushUndo({ label: "Undo placing 1 photo", previous: new Map([["a", null]]) }));
      expect(press()).toBe(false);
      await flush();
      expect(h.relocated[0][0].exif.gpsLatitude).toBeUndefined();
      expect(store().getState().undo).toEqual([]);
    });

    it("leaves the key alone with nothing to undo", () => {
      render(<Toolbar />);
      expect(press()).toBe(true);
    });

    it("leaves the key alone while another module shows", async () => {
      h.shown.module = "library";
      render(<Toolbar />);
      act(() => store().getState().pushUndo({ label: "Undo placing 1 photo", previous: new Map([["a", null]]) }));
      expect(press()).toBe(true);
      await flush();
      expect(store().getState().undo).toHaveLength(1);
    });

    it("leaves a text field its own undo", async () => {
      render(<Toolbar />);
      act(() => store().getState().pushUndo({ label: "Undo placing 1 photo", previous: new Map([["a", null]]) }));
      const field = document.body.appendChild(document.createElement("input"));
      press(field);
      await flush();
      expect(store().getState().undo).toHaveLength(1);
      field.remove();
    });

    it("stops listening once the Map closes", async () => {
      const { unmount } = render(<Toolbar />);
      unmount();
      act(() => store().getState().pushUndo({ label: "Undo placing 1 photo", previous: new Map([["a", null]]) }));
      press();
      await flush();
      expect(store().getState().undo).toHaveLength(1);
    });
  });

  it("undoLast is a no-op with an empty stack", async () => {
    await undoLast();
    expect(h.relocated).toEqual([]);
  });

  // A failed write must not lose the undo entry — it goes back on the stack
  // (becoming the top again) so the user can retry.
  it("puts the entry back on the stack when the undo write fails, and keeps its label on the button", async () => {
    render(<Toolbar />);
    act(() => store().getState().pushUndo({ label: "Undo placing 1 photo", previous: new Map([["a", null]]) }));
    h.catalog.setState({
      relocatePhotos: async () => {
        throw new Error("disk full");
      },
    });

    await act(async () => {
      await undoLast();
    });

    expect(store().getState().undo).toHaveLength(1);
    expect(h.notices).toEqual([{ message: "disk full", tone: "error" }]);
    expect(screen.getByRole("button", { name: /Undo/ }).textContent).toBe("Undo placing 1 photo");
  });

  // A pop-out Map window can't reach the main window's Library grid, so the
  // toggle that filters it is hidden there.
  it("shows the Library filter toggle in the main window", () => {
    render(<Toolbar />);
    expect(screen.getByLabelText("Filter Library to map view")).toBeTruthy();
  });

  it("hides the Library filter toggle in a pop-out (detached) window", () => {
    h.own.module = "map";
    render(<Toolbar />);
    expect(screen.queryByLabelText("Filter Library to map view")).toBeNull();
  });

  // A block wrapper would set the inline-flex button on a text baseline, a few
  // pixels below its neighbours, and make the row taller.
  it("puts the Overlays button straight in the toolbar row, level with the others", () => {
    store().getState().setOverlays([{ key: "k", label: "x", lines: [], points: [], bounds: null }]);
    render(<Toolbar />);
    const fit = screen.getByRole("button", { name: "Fit to photos" });
    expect(screen.getByRole("button", { name: "Overlays" }).parentElement).toBe(fit.parentElement);
  });

  it("shows no Overlays button without overlays", () => {
    render(<Toolbar />);
    expect(screen.queryByRole("button", { name: "Overlays" })).toBeNull();
  });

  it("lists overlays and fits the map to the one picked", () => {
    const fitToOverlay = vi.fn();
    store().getState().setCommands({ fitToPhotos: vi.fn(), fitToOverlay, focus: vi.fn() });
    store().getState().setOverlays([
      { key: "gps-track", label: "ride.gpx", lines: [], points: [], bounds: null },
      { key: "trips", label: "Lisbon trip", lines: [], points: [], bounds: null },
    ]);
    render(<Toolbar />);
    fireEvent.click(screen.getByRole("button", { name: "Overlays" }));
    expect(screen.getByRole("menu")).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitem", { name: "Lisbon trip" }));
    expect(fitToOverlay).toHaveBeenCalledWith("trips");
    expect(screen.queryByRole("menu")).toBeNull();
  });

  // An empty label is valid (the label only has to be a string), but a blank
  // menu item can't be told apart or picked, so the key stands in for it.
  it("shows an overlay's key when its label is empty", () => {
    store().getState().setOverlays([{ key: "trips", label: "", lines: [], points: [], bounds: null }]);
    render(<Toolbar />);
    fireEvent.click(screen.getByRole("button", { name: "Overlays" }));
    const item = screen.getByRole("menuitem", { name: "trips" });
    expect(item.textContent).toBe("trips");
    expect(item.title).toBe("Fit the map to trips");
  });

  // Core's menu closes itself on Escape, an outside press and scroll; the
  // toolbar only places it and takes no Escape of its own.
  it("opens core's menu just under the Overlays button, and closes it on a second press", () => {
    store().getState().setOverlays([{ key: "k", label: "x", lines: [], points: [], bounds: null }]);
    render(<Toolbar />);
    const button = screen.getByRole("button", { name: "Overlays" });
    vi.spyOn(button, "getBoundingClientRect").mockReturnValue(new DOMRect(30, 40, 90, 22));
    fireEvent.click(button);
    const menu = screen.getByRole("menu");
    expect([menu.style.left, menu.style.top]).toEqual(["30px", "64px"]);
    expect(h.escapes).toHaveLength(0);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(button);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("leaves the photo counts to the status bar", () => {
    store().getState().setCounts(2, 5, 1);
    render(<Toolbar />);
    expect(screen.queryByText(/photos have a location/)).toBeNull();
  });
});

describe("isDetachedWindow", () => {
  it("is false in the main window and true in a pop-out", () => {
    expect(isDetachedWindow()).toBe(false);
    h.own.module = "map";
    expect(isDetachedWindow()).toBe(true);
    h.own.module = "library";
    expect(isDetachedWindow()).toBe(true);
  });
});

describe("counts", () => {
  it("reads naturally", () => {
    expect(countsText(142, 1203, 37)).toBe("142 of 1,203 photos have a location · 37 in view");
    expect(countsText(1, 1, 1)).toBe("1 of 1 photo has a location · 1 in view");
  });

  it("is what the status bar shows", () => {
    store().getState().setCounts(2, 5, 1);
    render(<StatusBar />);
    expect(screen.getByText("2 of 5 photos have a location · 1 in view")).toBeTruthy();
  });
});

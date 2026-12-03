import * as React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DND_PHOTOS } from "../src/dnd";
import { FILTER_ID } from "../src/filter";
import { initRuntime } from "../src/rt";
import { initStore } from "../src/store";
import { UntaggedStrip } from "../src/UntaggedStrip";
import { createHarness, located, photo, type Harness } from "./harness";

let h: Harness;
beforeEach(() => {
  h = createHarness({ photos: [located("a", 1, 1), photo({ id: "b" }), photo({ id: "c" })] });
  initRuntime(h.api);
  initStore();
});

afterEach(() => cleanup());

const cells = () => Array.from(document.querySelectorAll("[data-photo-id]")).map((el) => el.getAttribute("data-photo-id"));

describe("UntaggedStrip", () => {
  it("lists only the visible photos without a location", () => {
    render(<UntaggedStrip />);
    expect(cells()).toEqual(["b", "c"]);
  });

  it("ignores its own in-view filter but honours others", () => {
    h.gridFilters.set(FILTER_ID, { id: FILTER_ID, test: () => false });
    h.gridFilters.set("search", { id: "search", test: (p) => p.id !== "c" });
    render(<UntaggedStrip />);
    expect(cells()).toEqual(["b"]);
  });

  it("selects on click and drags the whole selection", () => {
    render(<UntaggedStrip />);
    fireEvent.click(screen.getByText("b.NEF"));
    fireEvent.click(screen.getByText("c.NEF"), { ctrlKey: true });
    expect([...h.catalog.getState().selectedIds].sort()).toEqual(["b", "c"]);
    const data: Record<string, string> = {};
    fireEvent.dragStart(screen.getByText("b.NEF"), {
      dataTransfer: { setData: (k: string, v: string) => (data[k] = v), effectAllowed: "" },
    });
    expect(JSON.parse(data[DND_PHOTOS]).sort()).toEqual(["b", "c"]);
  });

  it("drags just the photo when it is not part of the selection", () => {
    render(<UntaggedStrip />);
    fireEvent.click(screen.getByText("b.NEF"));
    const data: Record<string, string> = {};
    fireEvent.dragStart(screen.getByText("c.NEF"), {
      dataTransfer: { setData: (k: string, v: string) => (data[k] = v), effectAllowed: "" },
    });
    expect(JSON.parse(data[DND_PHOTOS])).toEqual(["c"]);
  });

  it("says so in the kit's muted text when every visible photo has a location", () => {
    h.catalog.setState({ photos: [located("a", 1, 1)] });
    render(<UntaggedStrip />);
    const message = screen.getByText("Every visible photo has a location.");
    expect([message.getAttribute("data-kit"), message.getAttribute("data-tone")]).toEqual(["text", "muted"]);
  });

  it("draws its cells in core's horizontal grid, one row of thumbnails as tall as the strip less its padding", () => {
    render(<UntaggedStrip />);
    const grid = document.querySelector("[data-kit='virtual-grid']");
    expect([grid?.getAttribute("data-direction"), grid?.getAttribute("data-rows")]).toEqual(["horizontal", "1"]);
    // The fake grid is 112 px tall; 6 px of padding either side leaves 100.
    expect(document.querySelector("[data-photo-id='b']")?.getAttribute("data-size")).toBe("100");
  });

  it("takes a click as core takes a click in a photo surface, over the strip's order", () => {
    render(<UntaggedStrip />);
    fireEvent.click(screen.getByText("c.NEF"), { shiftKey: true });
    expect(h.selectClicks).toEqual([{ id: "c", orderedIds: ["b", "c"] }]);
  });
});

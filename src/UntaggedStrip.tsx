// A bottom-rail strip of the visible photos that have no location: the drag
// source for geotagging. Selection, the right-click menu and the culling keys
// are core's, so it behaves like the Library grid.

import type { DragEvent as ReactDragEvent, MouseEvent as ReactMouseEvent } from "react";
import { writeDraggedIds } from "./dnd";
import { FILTER_ID } from "./filter";
import { hasLocation } from "./geo";
import { React, api, ui } from "./rt";
import type { CatalogPhoto, VirtualGridViewport } from "./safelight";

export const STRIP_CLASS = "safelight-map-untagged";
/** For the registered stylesheet: VirtualGrid takes a class, not a style. */
export const STRIP_CSS = `.${STRIP_CLASS} { width: 100%; height: 100%; }`;

const PAD = 6;
const GAP = 4;
const MIN_CELL = 40;
const OVERSCAN = 6;

const cellSize = ({ height }: VirtualGridViewport) => Math.max(MIN_CELL, height - PAD * 2);
const keyOf = (p: CatalogPhoto) => p.id;

export function UntaggedStrip() {
  const visible = api.catalog.useVisiblePhotos({ without: [FILTER_ID] });
  const photos = React.useMemo(() => visible.filter((p) => !hasLocation(p)), [visible]);
  const catalog = api.stores.useCatalogStore;
  const selectedIds = catalog((s) => s.selectedIds);
  const activePhotoId = catalog((s) => s.activePhotoId);
  const { onContextMenu, overlays } = api.catalog.usePhotoActions();
  api.catalog.useCullingShortcuts({ sizeSteps: false });
  const t = api.i18n.useT();
  const { Thumbnail, VirtualGrid } = api.components;

  const photosRef = React.useRef(photos);
  photosRef.current = photos;

  const onClick = React.useCallback(
    (id: string, e: ReactMouseEvent) => api.catalog.selectByClick(id, e, photosRef.current.map((p) => p.id)),
    [],
  );

  const onDragStart = React.useCallback(
    (id: string, e: ReactDragEvent) => {
      const sel = catalog.getState().selectedIds;
      writeDraggedIds(e.dataTransfer, sel.has(id) ? [...sel] : [id]);
    },
    [catalog],
  );

  const onRate = React.useCallback((id: string, rating: number) => void catalog.getState().setRating(id, rating), [catalog]);

  if (photos.length === 0) {
    return (
      <div style={{ height: "100%", minHeight: 48, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <ui.Text tone="muted">{t("Every visible photo has a location.")}</ui.Text>
      </div>
    );
  }

  return (
    <div data-testid="untagged-strip" style={{ height: "100%", position: "relative" }}>
      <VirtualGrid
        items={photos}
        direction="horizontal"
        rows={1}
        cellWidth={cellSize}
        cellHeight={cellSize}
        gap={GAP}
        padding={PAD}
        overscan={OVERSCAN}
        getKey={keyOf}
        className={STRIP_CLASS}
        renderCell={(p, _i, cell) => (
          <Thumbnail
            photo={p}
            selected={selectedIds.has(p.id)}
            active={p.id === activePhotoId}
            size={cell.height}
            onClick={onClick}
            onContextMenu={onContextMenu}
            onRatingChange={onRate}
            onDragStart={onDragStart}
          />
        )}
      />
      {overlays}
    </div>
  );
}

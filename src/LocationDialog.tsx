// Set location: coordinates typed or pasted for photos, with no map involved,
// which is how to geotag precisely on the basic map, offline, or straight from
// the Library. A request goes through the store, so the grid menu and the
// map's own menu open it alike; a host is mounted wherever a module shows it
// (the Library and Develop toolbars through slots, and the Map view).

import { describeFix, formatCoordinates, parseCoordinates } from "./coords";
import { catalogDeps, place } from "./geotag";
import { React, api, ui } from "./rt";
import { store, useMapStore, type LocationRequest } from "./store";

const close = () => store().getState().setLocationRequest(null);

export function LocationDialogHost() {
  const request = useMapStore((s) => s.locationRequest);
  React.useEffect(() => {
    const s = store().getState();
    s.addDialogHost();
    return () => {
      s.removeDialogHost();
      // A request outlives a host that unmounts on a module switch; dropping
      // it here keeps it from reopening later in whichever host mounts next.
      close();
    };
  }, []);
  return request ? <LocationDialog request={request} /> : null;
}

function LocationDialog({ request }: { request: LocationRequest }) {
  const prefill = React.useMemo(() => (request.initial ? formatCoordinates(request.initial) : ""), [request.initial]);
  const [text, setText] = React.useState(prefill);
  const [failure, setFailure] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const fix = parseCoordinates(text);
  const count = request.ids.length;
  const unchanged = !!request.current && text === prefill;
  const { Button, TextInput, Field, Text } = ui;
  const { Dialog } = api.components;
  const t = api.i18n.useT();

  const submit = async () => {
    if (!fix || count === 0 || unchanged || busy) return;
    setBusy(true);
    setFailure(null);
    try {
      await place(request.ids, fix, catalogDeps());
      close();
    } catch (err) {
      setFailure(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  };

  const status =
    failure ??
    (count === 0
      ? t("No photos selected.")
      : unchanged
        ? t("This is where the photo is now.")
        : fix
          ? describeFix(fix)
          : text.trim()
            ? t("Not a location yet: try 48.8584, 2.2945.")
            : null);

  return (
    <Dialog
      title={t("Set location")}
      width={380}
      onClose={close}
      onSubmit={() => void submit()}
      // Typed coordinates are work a stray click shouldn't throw away.
      dismissOnBackdrop={false}
      footer={
        <>
          <Button size="sm" variant="ghost" onClick={close}>
            {t("Cancel")}
          </Button>
          <Button size="sm" variant="primary" onClick={() => void submit()} disabled={!fix || count === 0 || unchanged || busy}>
            {count > 1 ? t("Set location for {count} photos", { count }) : t("Set location")}
          </Button>
        </>
      }
    >
      <Field
        label={t("Latitude, longitude")}
        hint={t("Paste from any map: 48.8584, 2.2945 · 48°51′30″N 2°17′40″E · a Google Maps or OpenStreetMap link.")}
      >
        <TextInput
          value={text}
          onChange={(v) => {
            setText(v);
            setFailure(null);
          }}
          placeholder="48.8584, 2.2945"
          aria-label={t("Latitude, longitude")}
          autoFocus
        />
      </Field>
      {status && (
        <Text tone="secondary" role="status" selectable>
          {status}
        </Text>
      )}
    </Dialog>
  );
}

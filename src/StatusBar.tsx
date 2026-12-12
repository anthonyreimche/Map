import { React, api } from "./rt";
import { useMapStore } from "./store";
import { countsText } from "./Toolbar";

export function StatusBar() {
  const located = useMapStore((s) => s.located);
  const total = useMapStore((s) => s.total);
  const inView = useMapStore((s) => s.inView);
  const t = api.i18n.useT();
  const language = api.i18n.useLanguage();
  return <span>{countsText(located, total, inView, { t, language })}</span>;
}

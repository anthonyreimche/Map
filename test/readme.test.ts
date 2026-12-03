import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const README = readFileSync(join(ROOT, "README.md"), "utf8");
const MANIFEST = JSON.parse(readFileSync(join(ROOT, "safelight.json"), "utf8")) as { name: string };

describe("README", () => {
  // Core titles an extension's only panel with the extension's name, so the
  // registered panel title never reaches the screen.
  it("names the bottom strip by the header users see", () => {
    const geotag = README.split("\n- ").find((bullet) => bullet.startsWith("**Geotag.**")) ?? "";
    expect(geotag).not.toContain("**Untagged**");
    expect(geotag).toContain(`**${MANIFEST.name}**`);
  });
});

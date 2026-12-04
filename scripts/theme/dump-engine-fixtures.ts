// Runs the TypeScript theme code over the cases of its tests and writes what it answers as JSON fixtures, which the
// Rust theme engine's tests compare its own output with:
// `node --import ./scripts/test/register.ts scripts/theme/dump-engine-fixtures.ts`
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { ZodError } from "zod";

import { configSchema } from "#src/entrypoints/options.js";
import { styledThemeKind, themeKind } from "#src/pipeline/kinds/cosmetics/theme.js";
import { renderSchemeXml, renderThemeJson } from "#src/theme/render.js";
import { readThemeStyle } from "#src/theme/stylesheet.js";

import { STYLES, THEMES } from "./engine-fixture-cases.ts";

const REPOSITORY = path.resolve(import.meta.dirname, "../..");
const OUT = path.join(REPOSITORY, "native/crates/theme-engine/tests/fixtures");
const FILE = "/app/entrypoints/dusk.theme.ts";
const NAMES = {
  entrypointName: "dusk",
  pluginId: "com.example.dusk",
  vendor: "Example"
};
const CONFIG = configSchema.parse({
  manifest: {
    id: NAMES.pluginId,
    name: "Dusk",
    vendor: {
      name: NAMES.vendor
    },
    description: "A theme."
  }
});

/** The `.theme.svelte` cases: what the script exports, and the stylesheet beside it. */
const STYLED = [
  {
    theme: {
      name: "Styled"
    },
    css: STYLES[0]
  },
  {
    theme: {
      name: "Styled",
      ui: {}
    },
    css: STYLES[0]
  }
];

/**
 * What a call answers, or the message it throws.
 *
 * @param run - The call.
 * @returns `{ ok }` or `{ error }`.
 * @example
 * await outcome(() => 1); // { ok: 1 }
 */
async function outcome(run: () => unknown) {
  try {
    return { ok: await run() };
  } catch (error) {
    if (error instanceof ZodError) {
      return { error: error.issues[0]?.message };
    }

    return { error: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * The themes one file makes through the entrypoint kind, each with the texts the build writes for it.
 *
 * @param options - The exported options, the file, and the kind that plans it.
 * @returns The themes.
 * @example
 * await built({ theme: { name: "A" }, file: "/a.theme.ts", kind: themeKind });
 */
async function built({ theme, file, kind }: { theme: unknown; file: string; kind: typeof themeKind }) {
  const planned = await kind.plan({
    entrypoint: {
      kind: kind.kind,
      name: NAMES.entrypointName,
      file
    },
    config: CONFIG,
    async readOptions() {
      return kind.optionsSchema.parse(theme);
    }
  });
  return planned.themes.map(resolved => ({
    ...resolved,
    themeJson: renderThemeJson(resolved),
    schemeXml: resolved.scheme === undefined ? undefined : renderSchemeXml(resolved.scheme)
  }));
}

/**
 * Writes one fixture file (the formatter leaves fixtures alone).
 *
 * @param options - The file name and its cases.
 * @example
 * write({ name: "x.json", cases: [] });
 */
function write({ name, cases }: { name: string; cases: unknown }) {
  writeFileSync(path.join(OUT, name), `${JSON.stringify(cases, undefined, 2)}\n`);
}

/**
 * Dumps the theme files, the plain ones and the styled ones.
 *
 * @example
 * await dumpBuilds();
 */
async function dumpBuilds() {
  const plain = THEMES.map(async theme => ({
    input: {
      theme,
      ...NAMES,
      file: FILE
    },
    expected: await outcome(() =>
      built({
        theme,
        file: FILE,
        kind: themeKind
      })
    )
  }));
  const folder = mkdtempSync(path.join(tmpdir(), "theme-fixture-"));
  const styled = STYLED.map(async ({ theme, css }, index) => {
    const file = path.join(folder, `${index}.theme.svelte`);
    const source = `<script lang="ts" module></script>\n<style>${css}</style>\n`;
    writeFileSync(file, source);
    const expected = await outcome(() =>
      built({
        theme,
        file,
        kind: styledThemeKind
      })
    );
    return {
      input: {
        theme,
        source,
        ...NAMES,
        file
      },
      expected
    };
  });
  const answered = await Promise.all([...plain, ...styled]);
  // The styled files are in a temporary folder, which a fresh dump would name anew
  const portable = JSON.stringify(answered).replaceAll(JSON.stringify(folder + path.sep).slice(1, -1), "/app/");
  const cases: unknown = JSON.parse(portable);
  rmSync(folder, {
    recursive: true,
    force: true
  });
  write({
    name: "builds.json",
    cases
  });
}

/**
 * Dumps what each stylesheet says.
 *
 * @example
 * await dumpStyles();
 */
async function dumpStyles() {
  const cases = STYLES.map(async css => {
    const input = {
      source: `<!-- <style> -->\n<style lang="css">${css}</style>`,
      file: "/app/entrypoints/dusk.theme.svelte"
    };
    return {
      input,
      expected: await outcome(() => readThemeStyle(input))
    };
  });
  write({
    name: "styles.json",
    cases: await Promise.all(cases)
  });
}

mkdirSync(OUT, { recursive: true });
await dumpBuilds();
await dumpStyles();

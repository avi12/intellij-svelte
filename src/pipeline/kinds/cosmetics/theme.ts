import { readFile } from "node:fs/promises";

import { z } from "zod";

import { HostPlace } from "#src/manifest/files.js";
import { element } from "#src/pipeline/descriptor/xml.js";
import type { EntrypointKindDefinition, HostFile } from "#src/pipeline/kinds/definition.js";
import type { ThemeOptions } from "#src/theme/types.js";
import { buildThemes, type BuiltTheme } from "#src/toolchain/themes.js";

const EXPORT_NAME = "theme";

/**
 * What a theme entrypoint exports. The keys and colours are checked by TypeScript as the file is written, and again
 * by the build, which names the file and the key; here the build only needs a name to start from.
 */
const themeOptionsSchema = z.custom<ThemeOptions>(
  value =>
    typeof value === "object" &&
    value !== null &&
    "name" in value &&
    typeof value.name === "string" &&
    value.name.length > 0,
  `a theme file exports its options: export const theme = defineTheme({ name: "My Theme", isDark: true })`
);

/** One theme file as the build keeps it: the themes it makes. */
interface PlannedThemeFile {
  readonly file: string;
  readonly themes: readonly BuiltTheme[];
}

function createThemeKind({ kind, indexFile, isStyled }: { kind: string; indexFile: string; isStyled: boolean }) {
  return {
    kind,
    pattern: /^(?<name>[\w-]+)\.theme$/u,
    indexFile,
    exportName: EXPORT_NAME,
    optionsSchema: themeOptionsSchema,
    async plan({ entrypoint: { name, file }, config, readOptions }) {
      const planned: PlannedThemeFile = {
        file,
        themes: buildThemes({
          theme: await readOptions(),
          source: isStyled ? await readFile(file, "utf8") : undefined,
          entrypointName: name,
          pluginId: config.manifest.id,
          vendor: config.manifest.vendor.name,
          file
        })
      };
      return planned;
    },
    pluginXml: planned => ({
      extensions: planned.flatMap(({ themes }) =>
        themes.flatMap(({ id, name, themePath, colorSchemePath }) => [
          ...element({
            name: "themeProvider",
            attributes: {
              id,
              path: themePath
            }
          }),
          ...(colorSchemePath === undefined
            ? []
            : element({
                name: "bundledColorScheme",
                attributes: {
                  // The IDE warns about a bundled scheme with no id
                  id: name,
                  path: colorSchemePath
                }
              }))
        ])
      )
    }),
    entryModule: () => ({}),
    // The host chooses a theme of the plugin again after a development reload, so it needs their ids
    hostProperties: planned =>
      planned.length === 0
        ? {}
        : { [`themes.${kind}`]: planned.flatMap(({ themes }) => themes.map(({ id }) => id)).join(",") },
    hostFiles: planned =>
      Object.fromEntries(
        planned.flatMap(({ file, themes }) =>
          themes.flatMap(theme => {
            const files: [string, HostFile][] = [
              [`${HostPlace.RESOURCES}${theme.themePath}`, { content: theme.themeJson }]
            ];
            for (const { source, resource } of theme.files) {
              files.push([
                `${HostPlace.RESOURCES}${resource}`,
                {
                  copyFrom: source,
                  namedBy: file
                }
              ]);
            }

            if (theme.schemeXml !== undefined) {
              files.push([`${HostPlace.RESOURCES}${theme.colorSchemePath}.xml`, { content: theme.schemeXml }]);
            }

            return files;
          })
        )
      )
  } satisfies EntrypointKindDefinition<typeof themeOptionsSchema, PlannedThemeFile>;
}

/**
 * `<name>.theme.ts`: a theme of the IDE written in TypeScript with `defineTheme`. The build writes the `.theme.json`,
 * the editor colour scheme `.xml` and the `plugin.xml` lines, so the author writes only the file; one with no `isDark`
 * makes a light and a dark theme from the same palette.
 */
export const themeKind = createThemeKind({
  kind: "theme",
  indexFile: "index.ts",
  isStyled: false
});

/** `<name>.theme.svelte`: the same, with the look written as CSS in its `<style>` (see `readThemeStyle`). */
export const styledThemeKind = createThemeKind({
  kind: "styledTheme",
  indexFile: "index.svelte",
  isStyled: true
});

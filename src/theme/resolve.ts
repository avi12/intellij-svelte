import { resolveBackgrounds, resolveIconSwaps, schemeSource } from "#src/theme/resolution/assets.js";
import { isSchemeOptions, resolveScheme } from "#src/theme/resolution/editor.js";
import { HEX_COLOR, isRecord, schemePath, Side, slugOf } from "#src/theme/resolution/model.js";
import type { Context, ResolvedTheme } from "#src/theme/resolution/model.js";
import { ofSide, resolveUi, themeColor, withBevel, withIslandBorder } from "#src/theme/resolution/ui.js";
import type { ThemeOptions } from "#src/theme/types.js";

export { schemePath, themePath } from "#src/theme/resolution/model.js";
export type { ResolvedAttribute, ResolvedScheme, ResolvedTheme } from "#src/theme/resolution/model.js";
export type { ThemeResource } from "#src/theme/resolution/assets.js";

/**
 * Turns what a theme file exports into the themes the IDE gets: one when `isDark` is given, a light and a dark one
 * when it is left out (each picking its side of every `light-dark` pair).
 *
 * @param options - The exported options, the entrypoint's name (it names the files), the plugin's id and author, and the file for errors.
 * @returns The themes, the light one first.
 */
export function resolveThemes({
  theme,
  entrypointName,
  pluginId,
  vendor,
  file
}: {
  theme: ThemeOptions;
  entrypointName: string;
  pluginId: string;
  vendor: string;
  file: string;
}) {
  const isBoth = theme.isDark === undefined;
  const sides: readonly Side[] = isBoth ? [Side.LIGHT, Side.DARK] : [theme.isDark ? Side.DARK : Side.LIGHT];
  return sides.map(side => {
    const isDark = side === Side.DARK;
    const palette = Object.fromEntries(
      Object.entries(theme.colors ?? {}).flatMap(([key, written]) => {
        const value = ofSide({
          value: written,
          side
        });
        const isOtherSideOnly = isRecord(written) && value === undefined;
        if (isOtherSideOnly) {
          return [];
        }

        return [
          [
            key,
            themeColor({
              context: {
                file,
                side,
                palette: {}
              },
              value,
              where: `colors.${key}`
            })
          ]
        ];
      })
    );
    const context: Context = {
      file,
      side,
      palette
    };
    const slug = isBoth ? `${slugOf(entrypointName)}-${side}` : slugOf(entrypointName);
    const name = isBoth ? `${theme.name} ${isDark ? "Dark" : "Light"}` : theme.name;
    const schemeFile = schemeSource({
      theme,
      side,
      file
    });
    const written = typeof theme.editorScheme === "object" && schemeFile === undefined ? theme.editorScheme : undefined;
    const scheme =
      written === undefined || !isSchemeOptions(written)
        ? undefined
        : resolveScheme({
            scheme: written,
            undocumented: theme.undocumented,
            name,
            isDark,
            context
          });
    const iconColors = Object.entries(theme.iconColors ?? {}).map(([key, value]) => {
      const color = themeColor({
        context,
        value,
        where: `iconColors["${key}"]`
      });
      const isKey = key.startsWith("#") ? HEX_COLOR.test(key) : key.includes(".");
      if (!isKey) {
        throw new Error(`${file}: iconColors has the key "${key}": use Actions.<name>, Objects.<name> or #rrggbb`);
      }

      return [key, palette[color] ?? color] as const;
    });
    const iconSwaps = resolveIconSwaps({
      icons: theme.icons,
      slug,
      file
    });
    const icons = {
      ...iconSwaps.swaps,
      ...(iconColors.length === 0 ? {} : { ColorPalette: Object.fromEntries(iconColors) })
    };
    const backgrounds = resolveBackgrounds({
      theme,
      slug,
      file
    });
    const parent = ofSide({
      value: theme.parent,
      side
    });
    const hasUi = theme.ui !== undefined || theme.undocumented?.ui !== undefined;
    const components = hasUi
      ? resolveUi({
          ui: theme.ui ?? {},
          undocumented: theme.undocumented?.ui,
          context
        })
      : undefined;
    const hasScheme = scheme !== undefined || schemeFile !== undefined;
    const schemeFiles =
      schemeFile === undefined
        ? []
        : [
            {
              source: schemeFile,
              resource: `${schemePath(slug)}.xml`
            }
          ];
    const bevelled = withBevel({
      ui: withIslandBorder({
        ui: components,
        parent
      }),
      bevel: theme.bevel,
      file
    });
    const json: Record<string, unknown> = {
      name,
      dark: isDark,
      author: theme.author ?? vendor,
      parentTheme: parent,
      editorScheme: hasScheme ? `${schemePath(slug)}.xml` : undefined,
      colors: theme.colors === undefined ? undefined : palette,
      ui: bevelled,
      icons: Object.keys(icons).length === 0 ? undefined : icons,
      ...backgrounds.json
    };
    const chosenId = ofSide({
      value: theme.id,
      side
    });
    const isSuffixed = typeof theme.id === "string" && isBoth;
    const sideId = typeof chosenId === "string" ? chosenId : undefined;
    const ownId = isSuffixed ? `${theme.id}-${side}` : sideId;
    const resolved: ResolvedTheme = {
      id: ownId ?? `${pluginId}.${slug}`,
      slug,
      name,
      isDark,
      json: Object.fromEntries(Object.entries(json).filter(([, value]) => value !== undefined)),
      scheme,
      schemeFile,
      files: [...backgrounds.images, ...iconSwaps.files, ...schemeFiles]
    };
    return resolved;
  });
}

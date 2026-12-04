import { z } from "zod";

import type { ThemeOptions } from "#src/theme/types.js";

import { runStep, toolchain } from "./addon.ts";

const attributeSchema = z.strictObject({
  name: z.string(),
  inheritsFrom: z.string().optional(),
  foreground: z.string().optional(),
  background: z.string().optional(),
  fontType: z.number().optional(),
  errorStripe: z.string().optional(),
  effectType: z.number().optional(),
  effectColor: z.string().optional()
});
const schemeSchema = z.strictObject({
  name: z.string(),
  isDark: z.boolean(),
  colors: z.record(z.string(), z.string()),
  attributes: z.array(attributeSchema)
});
const builtThemeSchema = z.strictObject({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  isDark: z.boolean(),
  json: z.record(z.string(), z.unknown()),
  scheme: schemeSchema.optional(),
  schemeFile: z.string().optional(),
  files: z.array(
    z.strictObject({
      source: z.string(),
      resource: z.string()
    })
  ),
  themeJson: z.string(),
  themePath: z.string(),
  colorSchemePath: z.string().optional(),
  schemeXml: z.string().optional()
});

/** One theme of the IDE with the texts the build writes for it and where the plugin keeps them. */
export type BuiltTheme = z.infer<typeof builtThemeSchema>;

/** One theme file: what it exports, and the text of a `.theme.svelte`, whose `<style>` holds the look. */
export interface ThemeFileInput {
  theme: ThemeOptions;
  source?: string | undefined;
  entrypointName: string;
  pluginId: string;
  vendor: string;
  file: string;
}

/**
 * Turns what a theme file exports into the themes the IDE gets: one when `isDark` is given, a light and a dark one
 * when it is left out (each picking its side of every `light-dark` pair).
 *
 * @returns The themes, the light one first.
 * @throws {Error} Naming the file and the key that no theme can hold.
 * @example
 *   const themes = buildThemes({ theme: { name: "Dusk" }, entrypointName: "dusk", pluginId, vendor, file });
 */
export function buildThemes(input: ThemeFileInput) {
  const [themes = []] = runStep({
    step: toolchain().buildThemes,
    input: [input],
    schema: z.array(z.array(builtThemeSchema))
  });
  return themes;
}

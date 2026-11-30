import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

import { z } from "zod";

import { readIdeJarEntries, readIdeJarEntriesMatching } from "./jar-entry.ts";

// Where the theme keys come from: the files the IDE ships to describe what a theme may say. They are read once per
// IDE build and cached beside the metadata model, so the generated typings follow the IDE the plugin builds for.

const CACHE_DIRECTORY = path.join(homedir(), ".intellij-svelte", "themes");
const BUILD_FILE = "build.txt";
const UI_METADATA = "themes/metadata/IntelliJPlatform.themeMetadata.json";
const SCHEMES = "DefaultColorSchemesManager.xml";
/** Every theme the IDE ships: each uses keys its metadata leaves out. */
const BUNDLED_THEME = /^themes\/.+\.theme\.json$/u;
/** Every editor colour scheme the IDE ships: the default manager names only some of their keys. */
const BUNDLED_SCHEME = /^(?:themes|colorSchemes)\/.+\.xml$/u;
const THEME_KEYS_VERSION = 3;

/** One key a theme's `ui` accepts, as the IDE documents it. */
const uiKeySchema = z.object({
  key: z.string(),
  description: z.string().optional(),
  since: z.string().optional()
});

const themeKeysSchema = z.object({
  version: z.literal(THEME_KEYS_VERSION),
  build: z.string(),
  ui: z.array(uiKeySchema),
  wildcard: z.array(z.string()),
  colors: z.array(z.string()),
  attributes: z.array(z.string())
});

/** What the IDE says a theme may contain: the `ui` keys, the `"*"` keys, and the keys of an editor colour scheme. */
export type ThemeKeys = z.infer<typeof themeKeysSchema>;

const metadataSchema = z.object({
  ui: z.array(uiKeySchema)
});

const bundledThemeSchema = z.object({
  ui: z
    .object({ "*": z.record(z.string(), z.unknown()).optional() })
    .loose()
    .optional()
});

const SCHEME = /<scheme\b[\s\S]*?<\/scheme>/gu;
const COLORS = /<colors>([\s\S]*?)<\/colors>/u;
const ATTRIBUTES = /<attributes>([\s\S]*?)<\/attributes>/u;
const VALUE_BLOCK = /<value>[\s\S]*?<\/value>/gu;
const OPTION_NAME = /<option\s+name="([^"]+)"/gu;

function optionNames(xml: string) {
  return [...xml.matchAll(OPTION_NAME)].map(([, name]) => name ?? "");
}

/**
 * The keys of the editor colour schemes the IDE ships: the named colours (`SELECTION_BACKGROUND`), and the names
 * of the text attributes (`DEFAULT_KEYWORD`), the nested `FOREGROUND` and the like left out.
 *
 * @param xml - The text of `DefaultColorSchemesManager.xml`.
 * @returns The colour names and the text attribute names, each once, in file order.
 */
export function parseSchemeKeys(xml: string) {
  const schemes = xml.match(SCHEME) ?? [];
  const colors = new Set<string>();
  const attributes = new Set<string>();
  for (const scheme of schemes) {
    for (const name of optionNames(COLORS.exec(scheme)?.[1] ?? "")) {
      colors.add(name);
    }

    for (const name of optionNames((ATTRIBUTES.exec(scheme)?.[1] ?? "").replaceAll(VALUE_BLOCK, ""))) {
      attributes.add(name);
    }
  }

  return {
    colors: [...colors],
    attributes: [...attributes]
  };
}

/**
 * The keys of a theme's `ui`, with what the IDE says each one is for.
 *
 * @param json - The text of `IntelliJPlatform.themeMetadata.json`.
 * @returns The keys in file order.
 */
export function parseUiMetadata(json: string) {
  return metadataSchema.parse(JSON.parse(json)).ui;
}

/**
 * The keys the `"*"` section of the bundled themes uses (`background`, `selectionForeground`).
 *
 * @param themes - The texts of bundled `*.theme.json` files.
 * @returns The keys, each once.
 */
export function parseWildcardKeys(themes: readonly string[]) {
  const keys = new Set<string>();
  for (const text of themes) {
    for (const key of Object.keys(bundledThemeSchema.parse(JSON.parse(text)).ui?.["*"] ?? {})) {
      keys.add(key);
    }
  }

  return [...keys];
}

function isSection(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function dottedKeys({ section, prefix }: { section: Readonly<Record<string, unknown>>; prefix: string }) {
  const keys: string[] = [];
  const pending = [
    {
      section,
      prefix
    }
  ];
  for (const current of pending) {
    for (const [name, child] of Object.entries(current.section)) {
      const key = current.prefix === "" ? name : `${current.prefix}.${name}`;
      if (isSection(child)) {
        pending.push({
          section: child,
          prefix: key
        });
      } else {
        keys.push(key);
      }
    }
  }

  return keys;
}

/**
 * The keys the bundled themes set in `ui`, nested sections written as dotted keys (`Button.arc`). The IDE's
 * metadata file describes most keys but not all of them, and the themes the IDE ships use the rest.
 *
 * @param themes - The texts of bundled `*.theme.json` files.
 * @returns The keys, each once, without the `"*"` section.
 */
export function parseBundledUiKeys(themes: readonly string[]) {
  const keys = themes.flatMap(text => {
    const { ui: sections = {} } = bundledThemeSchema.parse(JSON.parse(text));
    return dottedKeys({
      section: Object.fromEntries(Object.entries(sections).filter(([key]) => key !== "*")),
      prefix: ""
    });
  });
  return [...new Set(keys)];
}

function cachePath(build: string) {
  return path.join(CACHE_DIRECTORY, `${build}.json`);
}

/**
 * The theme keys of an IDE, read from its jars once and kept in `~/.intellij-svelte/themes`.
 *
 * @param options - The IDE folder, the one that holds `bin` and `lib`.
 * @returns The keys; throws naming the folder or the missing file when the IDE does not describe its themes.
 */
export function loadThemeKeys({ ideHome }: { ideHome: string }) {
  const buildFile = path.join(ideHome, BUILD_FILE);
  if (!existsSync(buildFile)) {
    throw new Error(
      `${ideHome} is not an IDE folder (no ${BUILD_FILE}): pass the folder that holds bin and lib as --ide`
    );
  }

  const build = readFileSync(buildFile, "utf8").trim();
  const cached = existsSync(cachePath(build))
    ? themeKeysSchema.safeParse(JSON.parse(readFileSync(cachePath(build), "utf8")))
    : undefined;
  if (cached?.success) {
    return cached.data;
  }

  const files = readIdeJarEntries({
    ideHome,
    names: [UI_METADATA, SCHEMES]
  });
  const metadata = files.get(UI_METADATA);
  const schemes = files.get(SCHEMES);
  if (metadata === undefined || schemes === undefined) {
    throw new Error(
      `${ideHome} (${build}) has no ${metadata === undefined ? UI_METADATA : SCHEMES} in its jars: ` +
        "the theme keys need an IDE of 2023.1 or later"
    );
  }

  const bundled = [
    ...readIdeJarEntriesMatching({
      ideHome,
      pattern: BUNDLED_THEME
    }).values()
  ];
  const bundledSchemes = [
    ...readIdeJarEntriesMatching({
      ideHome,
      pattern: BUNDLED_SCHEME
    }).values()
  ];
  const documented = parseUiMetadata(metadata);
  const documentedKeys = new Set(documented.map(({ key }) => key));
  const keys: ThemeKeys = {
    version: THEME_KEYS_VERSION,
    build,
    ui: [
      ...documented,
      ...parseBundledUiKeys(bundled)
        .filter(key => !documentedKeys.has(key))
        .map(key => ({ key }))
    ],
    wildcard: parseWildcardKeys(bundled),
    ...parseSchemeKeys([schemes, ...bundledSchemes].join("\n"))
  };
  mkdirSync(CACHE_DIRECTORY, { recursive: true });
  writeFileSync(cachePath(build), JSON.stringify(keys));
  return keys;
}

/**
 * The theme keys cached for a build, when an IDE of it was read before.
 *
 * @param build - The build number, like `WS-263.7307.202`.
 * @returns The keys, or `undefined` when none are cached.
 */
export function loadCachedThemeKeys(build: string) {
  if (!existsSync(cachePath(build))) {
    return undefined;
  }

  const parsed = themeKeysSchema.safeParse(JSON.parse(readFileSync(cachePath(build), "utf8")));
  return parsed.success ? parsed.data : undefined;
}

import { EDITOR_COLOR_KEYS, TEXT_ATTRIBUTES_KEYS, THEME_UI_KEYS, THEME_WILDCARD_KEYS } from "./generated/theme-keys.ts";
import { FontStyle } from "./types.ts";
import type { ThemeEditorScheme, ThemeEffect, ThemeOptions, ThemeTextAttributes } from "./types.ts";

/** The side of a `light-dark(...)` pair a theme takes. */
const Side = {
  LIGHT: "light",
  DARK: "dark"
} as const;

type Side = (typeof Side)[keyof typeof Side];

/** The `effects` names, with what the colour scheme file calls each (`EFFECT_TYPE`). */
const EFFECT_TYPES = {
  boxed: 0,
  underline: 1,
  wave: 2,
  strikeout: 3,
  boldUnderline: 4,
  dotted: 5
} as const;

// The `fontType` of `TextAttributes`: the style bits of `java.awt.Font`.
const FONT_TYPES = {
  [FontStyle.PLAIN]: 0,
  [FontStyle.BOLD]: 1,
  [FontStyle.ITALIC]: 2,
  [FontStyle.BOLD_ITALIC]: 3
} as const satisfies Record<FontStyle, number>;
const FONT_STYLE_NAMES = Object.values(FontStyle)
  .map(style => `"${style}"`)
  .join(", ");

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/iu;
const LIGHT_DARK = /^light-dark\(\s*(#[0-9a-f]+)\s*,\s*(#[0-9a-f]+)\s*\)$/iu;
const LIGHT_DARK_PREFIX = "light-dark(";
const SHORT_HEX_LENGTH = 3;
const PLAIN_HEX_LENGTH = 6;
const WILDCARD = "*";
const NONE = "none";
const WILDCARD_KEYS: ReadonlySet<string> = new Set(THEME_WILDCARD_KEYS);
const EDITOR_COLORS: ReadonlySet<string> = new Set(EDITOR_COLOR_KEYS);
const TEXT_ATTRIBUTES: ReadonlySet<string> = new Set(TEXT_ATTRIBUTES_KEYS);

/** A text attribute with every colour a plain hex colour: what the colour scheme file is written from. */
export interface ResolvedAttribute {
  readonly name: string;
  readonly inheritsFrom?: string | undefined;
  readonly foreground?: string | undefined;
  readonly background?: string | undefined;
  readonly fontType?: number | undefined;
  readonly effectColor?: string | undefined;
  readonly effectType?: number | undefined;
  readonly errorStripe?: string | undefined;
}

/** An editor colour scheme with every colour resolved. */
export interface ResolvedScheme {
  readonly name: string;
  readonly isDark: boolean;
  readonly colors: Readonly<Record<string, string>>;
  readonly attributes: readonly ResolvedAttribute[];
}

/** One theme of the IDE, ready to be written: its ids, its JSON, and its colour scheme. */
export interface ResolvedTheme {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly isDark: boolean;

  /** What `.theme.json` holds, in the order it is written. */
  readonly json: Readonly<Record<string, unknown>>;
  readonly scheme: ResolvedScheme | undefined;

  /** The editor colour scheme file of the project, when the theme names one instead of writing it. */
  readonly schemeFile: string | undefined;

  /** The pictures, icons and scheme to copy into the plugin. */
  readonly files: readonly ThemeResource[];
}

/**
 * Where the colour scheme of a theme is, as the theme JSON and `plugin.xml` name it (the file adds `.xml`).
 *
 * @param slug - The theme's file name without extension.
 * @returns The path inside the plugin's resources.
 */
export function schemePath(slug: string) {
  return `/colorSchemes/${slug}`;
}

/**
 * Where the JSON of a theme is, as `plugin.xml` names it.
 *
 * @param slug - The theme's file name without extension.
 * @returns The path inside the plugin's resources.
 */
export function themePath(slug: string) {
  return `/themes/${slug}.theme.json`;
}

/** What a colour is resolved against: the file for errors, the side of `light-dark` pairs, and the palette by name. */
interface Context {
  readonly file: string;
  readonly side: Side;
  readonly palette: Readonly<Record<string, string>>;
}

function isEffectName(name: string): name is keyof typeof EFFECT_TYPES {
  return Object.hasOwn(EFFECT_TYPES, name);
}

function isFontStyle(style: string): style is keyof typeof FONT_TYPES {
  return Object.hasOwn(FONT_TYPES, style);
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null;
}

function pickSide({ value, side }: { value: string; side: Side }) {
  const pair = LIGHT_DARK.exec(value);
  if (pair === null) {
    return value;
  }

  return (side === Side.LIGHT ? pair[1] : pair[2]) ?? value;
}

function colorError({ file, where, value }: { file: string; where: string; value: unknown }) {
  return new Error(
    `${file}: ${where} is ${JSON.stringify(value)}, which is not a colour: write #rrggbb, #rrggbbaa or ` +
      "light-dark(#light, #dark), or the name of an entry of colors"
  );
}

const BACKGROUND_KEYS = ["background", "emptyFrameBackground"] as const;
const DEFAULT_OPACITY = 15;
const MAX_OPACITY = 100;
const IMAGE_FILE = /\.(?:png|jpe?g|svg)$/iu;

function resolveBackgrounds({ theme, slug, file }: { theme: ThemeOptions; slug: string; file: string }) {
  const images: ThemeResource[] = [];
  const json: Record<string, unknown> = {};
  for (const key of BACKGROUND_KEYS) {
    const background = theme[key];
    if (background === undefined) {
      continue;
    }

    const { image, opacity = DEFAULT_OPACITY } = background;
    const extension = typeof image === "string" ? IMAGE_FILE.exec(image)?.[0] : undefined;
    if (extension === undefined) {
      throw new Error(
        `${file}: ${key}.image is ${JSON.stringify(image)}: name a .png, .jpg or .svg file of the project`
      );
    }

    const isInRange = Number.isInteger(opacity) && opacity >= 1 && opacity <= MAX_OPACITY;
    if (!isInRange) {
      throw new Error(`${file}: ${key}.opacity is ${JSON.stringify(opacity)}: write a whole number from 1 to 100`);
    }

    const resource = `/themes/${slug}-${slugOf(key)}${extension.toLowerCase()}`;
    images.push({
      source: image,
      resource
    });
    json[key] = {
      // The IDE reads it with ClassLoader.getResourceAsStream, which finds no path that starts with a slash
      image: resource.slice(1),
      transparency: opacity,
      fill: "scale",
      anchor: "center"
    };
  }

  return {
    images,
    json
  };
}

const SCHEME_FILE = /\.(?:icls|xml)$/iu;
const ISLANDS_PREFIX = "Islands";
const ISLAND_BORDER_KEY = "Island.borderColor";
const TOOL_WINDOW_BACKGROUND_KEY = "ToolWindow.background";

/** A file of the project the plugin carries: where the project keeps it, and where the plugin does. */
export interface ThemeResource {
  readonly source: string;
  readonly resource: string;
}

function ofSide({ value, side }: { value: unknown; side: Side }) {
  const isPerSide = isRecord(value) && (Side.LIGHT in value || Side.DARK in value);
  return isPerSide ? value[side] : value;
}

/** The scheme file a side names, or undefined for a scheme written in the theme itself. */
function schemeSource({ theme, side, file }: { theme: ThemeOptions; side: Side; file: string }) {
  const chosen = ofSide({
    value: theme.editorScheme,
    side
  });
  if (typeof chosen !== "string") {
    return undefined;
  }

  if (!SCHEME_FILE.test(chosen)) {
    throw new Error(`${file}: editorScheme is "${chosen}": name an .icls or .xml file exported from the IDE`);
  }

  return chosen;
}

function resolveIconSwaps({ icons = {}, slug, file }: { icons: ThemeOptions["icons"]; slug: string; file: string }) {
  const files: ThemeResource[] = [];
  const swaps = Object.entries(icons).map(([path, icon], index) => {
    if (icon.startsWith("/")) {
      return [path, icon] as const;
    }

    if (!icon.toLowerCase().endsWith(".svg")) {
      throw new Error(`${file}: icons["${path}"] is "${icon}": name an .svg file of the project`);
    }

    const resource = `/themes/${slug}-icons/${index}.svg`;
    files.push({
      source: icon,
      resource
    });
    return [path, resource] as const;
  });
  return {
    files,
    swaps: Object.fromEntries(swaps)
  };
}

/** The host's border that draws the bevel (`host/.../themes/BevelBorder.kt`), and the keys it reads. */
const BEVEL_BORDER = "com.avi12.intellijsvelte.themes.BevelBorder";
const BEVEL_KEY = "IntellijSvelte.bevel";
const BEVELLED = [
  "Button",
  "ComboBox",
  "TextField",
  "PasswordField",
  "FormattedTextField",
  "Spinner",
  "SearchFieldWithExtension"
] as const;
const INSETS = /^\d+,\d+,\d+,\d+$/u;

function withBevel({
  ui,
  bevel,
  file
}: {
  ui: Record<string, unknown> | undefined;
  bevel: ThemeOptions["bevel"];
  file: string;
}) {
  if (bevel === undefined) {
    return ui;
  }

  const isValid =
    Number.isInteger(bevel.size) &&
    bevel.size > 0 &&
    (bevel.width === undefined || (Number.isInteger(bevel.width) && bevel.width > 0));
  if (!isValid) {
    throw new Error(
      `${file}: bevel needs a whole number of pixels for size and width, for example { size: 7, width: 2 }`
    );
  }

  for (const padding of [bevel.buttonPadding, bevel.inputPadding]) {
    if (padding !== undefined && !INSETS.test(padding)) {
      throw new Error(`${file}: bevel padding is "${padding}": write top,left,bottom,right, for example "3,14,3,14"`);
    }
  }

  return {
    ...ui,
    ...Object.fromEntries(BEVELLED.map(component => [`${component}.border`, BEVEL_BORDER])),
    [`${BEVEL_KEY}.size`]: bevel.size,
    ...(bevel.width !== undefined && {
      [`${BEVEL_KEY}.width`]: bevel.width
    }),
    ...(bevel.buttonPadding !== undefined && {
      [`${BEVEL_KEY}.buttonInsets`]: bevel.buttonPadding
    }),
    ...(bevel.inputPadding !== undefined && {
      [`${BEVEL_KEY}.inputInsets`]: bevel.inputPadding
    })
  };
}

/** An Islands theme inherits all but the border of its islands, which should look like no border. */
function withIslandBorder({ ui, parent }: { ui: Record<string, unknown> | undefined; parent: unknown }) {
  const isIslands = typeof parent === "string" && parent.startsWith(ISLANDS_PREFIX);
  const background = ui?.[TOOL_WINDOW_BACKGROUND_KEY];
  if (!isIslands || background === undefined) {
    return ui;
  }

  return {
    [ISLAND_BORDER_KEY]: background,
    ...ui
  };
}

/** A colour of the theme JSON: a hex colour (the side of a pair picked) or the name of a palette entry. */
function themeColor({ context, value, where }: { context: Context; value: unknown; where: string }) {
  if (typeof value !== "string") {
    throw colorError({
      file: context.file,
      where,
      value
    });
  }

  const picked = pickSide({
    value,
    side: context.side
  });
  const isValid = Object.hasOwn(context.palette, picked) || HEX_COLOR.test(picked);
  if (!isValid) {
    throw colorError({
      file: context.file,
      where,
      value
    });
  }

  return picked;
}

/** A colour of the colour scheme file: hex digits without `#`, a palette name looked up. */
function editorColor({
  context,
  value,
  where,
  isAlphaAllowed
}: {
  context: Context;
  value: unknown;
  where: string;
  isAlphaAllowed: boolean;
}) {
  const named = typeof value === "string" ? (context.palette[value] ?? value) : value;
  const hex = themeColor({
    context: {
      ...context,
      palette: {}
    },
    value: named,
    where
  });
  const digits = hex.slice(1);
  const isTooLongForScheme = digits.length > PLAIN_HEX_LENGTH && !isAlphaAllowed;
  if (isTooLongForScheme) {
    throw new Error(
      `${context.file}: ${where} is "${String(value)}", but the editor scheme has no transparency here: write #rrggbb`
    );
  }

  const isShort = digits.length === SHORT_HEX_LENGTH;
  return (
    isShort
      ? digits
          .split("")
          .map(digit => digit + digit)
          .join("")
      : digits
  ).toLowerCase();
}

function resolveWildcard({ section, context }: { section: unknown; context: Context }) {
  if (!isRecord(section)) {
    throw new Error(`${context.file}: ui["*"] is an object of colours: { selectionBackground: "#3d4b6b" }`);
  }

  return Object.fromEntries(
    Object.entries(section).map(([key, color]) => {
      if (!WILDCARD_KEYS.has(key)) {
        throw new Error(`${context.file}: ui["*"] has no key "${key}": use ${THEME_WILDCARD_KEYS.join(", ")}`);
      }

      return [
        key,
        themeColor({
          context,
          value: color,
          where: `ui["*"].${key}`
        })
      ];
    })
  );
}

// A string of ui is a colour when it names one or starts with `#`; the others (insets, fonts) pass as written.
function resolveUiValue({ context, key, value: written }: { context: Context; key: string; value: unknown }) {
  const value = ofSide({
    value: written,
    side: context.side
  });
  const isColor =
    typeof value === "string" &&
    (value.startsWith("#") || value.startsWith(LIGHT_DARK_PREFIX) || Object.hasOwn(context.palette, value));
  return isColor
    ? themeColor({
        context,
        value,
        where: `ui["${key}"]`
      })
    : value;
}

function resolveUi({
  ui,
  undocumented = {},
  context
}: {
  ui: object;
  undocumented?: object | undefined;
  context: Context;
}) {
  const resolved: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(ui)) {
    const isWildcard = key === WILDCARD;
    const isUnknown = !isWildcard && !THEME_UI_KEYS.has(key);
    if (isUnknown) {
      throw new Error(
        `${context.file}: ui has no key "${key}": the IDE documents the keys in IntelliJPlatform.themeMetadata.json ` +
          "(autocomplete in ui lists them); run bun run gen:theme after changing the IDE"
      );
    }

    resolved[key] = isWildcard
      ? resolveWildcard({
          section: value,
          context
        })
      : resolveUiValue({
          context,
          key,
          value
        });
  }

  for (const [key, value] of Object.entries(undocumented)) {
    resolved[key] = resolveUiValue({
      context,
      key,
      value
    });
  }

  return resolved;
}

function resolveEffect({ effects, context, where }: { effects: ThemeEffect<string>; context: Context; where: string }) {
  const entries = Object.entries(effects);
  const [[name, color] = []] = entries;
  const isOne = entries.length === 1 && name !== undefined && isEffectName(name);
  if (!isOne) {
    throw new Error(
      `${context.file}: ${where}.effects needs exactly one of ${Object.keys(EFFECT_TYPES).join(", ")}, ` +
        'for example { wave: "#ff0000" }'
    );
  }

  return {
    effectType: EFFECT_TYPES[name],
    effectColor: editorColor({
      context,
      value: color,
      where: `${where}.effects.${name}`,
      isAlphaAllowed: false
    })
  };
}

function resolveAttribute({
  key,
  attribute,
  context,
  isUndocumented = false
}: {
  key: string;
  attribute: ThemeTextAttributes<string> | undefined;
  context: Context;
  isUndocumented?: boolean;
}) {
  const isKnown = isUndocumented || TEXT_ATTRIBUTES.has(key);
  if (!isKnown) {
    throw new Error(
      `${context.file}: editorScheme.attributes has no key "${key}": the IDE's text attribute keys are listed in autocomplete`
    );
  }

  const where = `editorScheme.attributes.${key}`;
  function color({ value, part }: { value: string | undefined; part: string }) {
    return value === undefined
      ? undefined
      : editorColor({
          context,
          value,
          where: `${where}.${part}`,
          isAlphaAllowed: false
        });
  }

  const fontStyle = attribute?.fontStyle;
  const isUnknownFontStyle = fontStyle !== undefined && !isFontStyle(fontStyle);
  if (isUnknownFontStyle) {
    throw new Error(
      `${context.file}: ${where}.fontStyle is "${String(fontStyle)}": use one of FontStyle (${FONT_STYLE_NAMES})`
    );
  }

  const effects =
    attribute?.effects === undefined
      ? {}
      : resolveEffect({
          effects: attribute.effects,
          context,
          where
        });
  const resolved: ResolvedAttribute = {
    name: key,
    inheritsFrom: attribute?.inheritsFrom,
    foreground: color({
      value: attribute?.foreground,
      part: "foreground"
    }),
    background: color({
      value: attribute?.background,
      part: "background"
    }),
    fontType: fontStyle === undefined ? undefined : FONT_TYPES[fontStyle],
    errorStripe: color({
      value: attribute?.errorStripe,
      part: "errorStripe"
    }),
    ...effects
  };
  return resolved;
}

function resolveScheme({
  scheme,
  undocumented = {},
  name,
  isDark,
  context
}: {
  scheme: ThemeEditorScheme<string>;
  undocumented?: NonNullable<ThemeOptions["undocumented"]> | undefined;
  name: string;
  isDark: boolean;
  context: Context;
}) {
  const undocumentedColors: Readonly<Record<string, unknown>> = undocumented.editorColors ?? {};
  const written: Readonly<Record<string, unknown>> = scheme.colors ?? {};
  const colors = Object.entries({
    ...written,
    ...undocumentedColors
  }).map(([key, value]) => {
    const isKnown = EDITOR_COLORS.has(key) || Object.hasOwn(undocumentedColors, key);
    if (!isKnown) {
      throw new Error(
        `${context.file}: editorScheme.colors has no key "${key}": the IDE's colours are listed in autocomplete, ` +
          "and one the IDE reads without listing it goes in undocumented.editorColors"
      );
    }

    // `none` keeps the key with no colour: the scheme then stops inheriting it (selected text keeps its colours)
    if (value === NONE) {
      return [key, ""] as const;
    }

    return [
      key,
      editorColor({
        context,
        value,
        where: `editorScheme.colors.${key}`,
        isAlphaAllowed: true
      })
    ] as const;
  });
  const undocumentedAttributes = undocumented.editorAttributes ?? {};
  const attributes = [
    ...Object.entries(scheme.attributes ?? {}).map(([key, attribute]) =>
      resolveAttribute({
        key,
        attribute,
        context
      })
    ),
    ...Object.entries(undocumentedAttributes).map(([key, attribute]) =>
      resolveAttribute({
        key,
        attribute,
        context,
        isUndocumented: true
      })
    )
  ];
  const result: ResolvedScheme = {
    name,
    isDark,
    colors: Object.fromEntries(colors),
    attributes
  };
  return result;
}

function isSchemeOptions(scheme: object): scheme is ThemeEditorScheme<string> {
  return !(Side.LIGHT in scheme);
}

function slugOf(text: string) {
  return text
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, "-")
    .replaceAll(/^-|-$/gu, "");
}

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

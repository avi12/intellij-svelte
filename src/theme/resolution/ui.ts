// The theme's `ui` colours, wildcards and the borders it asks for.

import { THEME_UI_KEYS, THEME_WILDCARD_KEYS } from "#src/theme/generated/theme-keys.js";
import { colorError, HEX_COLOR, isRecord, LIGHT_DARK_PREFIX, pickSide, Side } from "#src/theme/resolution/model.js";
import type { Context } from "#src/theme/resolution/model.js";
import type { ThemeOptions } from "#src/theme/types.js";

const WILDCARD = "*";

const WILDCARD_KEYS: ReadonlySet<string> = new Set(THEME_WILDCARD_KEYS);

const ISLANDS_PREFIX = "Islands";

const ISLAND_BORDER_KEY = "Island.borderColor";

const TOOL_WINDOW_BACKGROUND_KEY = "ToolWindow.background";

/** A per-side value's half for one side. */
export function ofSide({ value, side }: { value: unknown; side: Side }) {
  const isPerSide = isRecord(value) && (Side.LIGHT in value || Side.DARK in value);
  return isPerSide ? value[side] : value;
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

/** Adds the borders a bevelled theme asks for. */
export function withBevel({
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
export function withIslandBorder({ ui, parent }: { ui: Record<string, unknown> | undefined; parent: unknown }) {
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
export function themeColor({ context, value, where }: { context: Context; value: unknown; where: string }) {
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

/** The theme's `ui` object of one side. */
export function resolveUi({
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

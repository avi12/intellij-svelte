// The editor colour scheme: colours and text attributes.

import { EDITOR_COLOR_KEYS, TEXT_ATTRIBUTES_KEYS } from "#src/theme/generated/theme-keys.js";
import { NONE, PLAIN_HEX_LENGTH, SHORT_HEX_LENGTH, Side } from "#src/theme/resolution/model.js";
import type { Context, ResolvedAttribute, ResolvedScheme } from "#src/theme/resolution/model.js";
import { themeColor } from "#src/theme/resolution/ui.js";
import { FontStyle } from "#src/theme/types.js";
import type { ThemeEditorScheme, ThemeEffect, ThemeOptions, ThemeTextAttributes } from "#src/theme/types.js";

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

const EDITOR_COLORS: ReadonlySet<string> = new Set(EDITOR_COLOR_KEYS);

const TEXT_ATTRIBUTES: ReadonlySet<string> = new Set(TEXT_ATTRIBUTES_KEYS);

function isEffectName(name: string): name is keyof typeof EFFECT_TYPES {
  return Object.hasOwn(EFFECT_TYPES, name);
}

function isFontStyle(style: string): style is keyof typeof FONT_TYPES {
  return Object.hasOwn(FONT_TYPES, style);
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

/** The editor color scheme of one side. */
export function resolveScheme({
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

/** Whether a scheme is written in the theme rather than named as a file. */
export function isSchemeOptions(scheme: object): scheme is ThemeEditorScheme<string> {
  return !(Side.LIGHT in scheme);
}

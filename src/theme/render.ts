import { element } from "#src/pipeline/descriptor/xml.js";

import type { ResolvedAttribute, ResolvedScheme, ResolvedTheme } from "./resolve.ts";

/** The version of the colour scheme format the IDE writes today; older files are upgraded as they load. */
const SCHEME_VERSION = "142";
const PARENT_SCHEME_ATTRIBUTE = "parent_scheme";
const DARK_PARENT_SCHEME = "Darcula";
const LIGHT_PARENT_SCHEME = "Default";
const JSON_INDENT = 2;

/**
 * The text of a `.theme.json`.
 *
 * @param theme - The resolved theme.
 * @returns The JSON the IDE loads, ending with a newline.
 */
export function renderThemeJson({ json }: ResolvedTheme) {
  return `${JSON.stringify(json, null, JSON_INDENT)}\n`;
}

function valueLines({ foreground, background, fontType, effectColor, effectType, errorStripe }: ResolvedAttribute) {
  const options: Readonly<Record<string, string | number | undefined>> = {
    FOREGROUND: foreground,
    BACKGROUND: background,
    FONT_TYPE: fontType,
    EFFECT_COLOR: effectColor,
    EFFECT_TYPE: effectType,
    ERROR_STRIPE_COLOR: errorStripe
  };
  return Object.entries(options).flatMap(([name, value]) =>
    value === undefined
      ? []
      : element({
          name: "option",
          attributes: {
            name,
            value: String(value)
          }
        })
  );
}

function attributeLines(attribute: ResolvedAttribute) {
  const lines = valueLines(attribute);
  const attributes = {
    name: attribute.name,
    baseAttributes: attribute.inheritsFrom
  };
  return lines.length === 0
    ? element({
        name: "option",
        attributes
      })
    : element({
        name: "option",
        attributes,
        body: element({
          name: "value",
          attributes: {},
          body: lines
        })
      });
}

/**
 * The text of the editor colour scheme a theme points at.
 *
 * @param scheme - The resolved scheme.
 * @returns The XML the IDE loads as a bundled colour scheme, ending with a newline.
 */
export function renderSchemeXml({ name, isDark, colors, attributes }: ResolvedScheme) {
  const colorLines = Object.entries(colors).flatMap(([key, value]) =>
    element({
      name: "option",
      attributes: {
        name: key,
        value
      }
    })
  );
  const sections = [
    ...(colorLines.length === 0
      ? []
      : element({
          name: "colors",
          attributes: {},
          body: colorLines
        })),
    ...(attributes.length === 0
      ? []
      : element({
          name: "attributes",
          attributes: {},
          body: attributes.flatMap(attributeLines)
        }))
  ];
  const lines = element({
    name: "scheme",
    attributes: {
      name,
      version: SCHEME_VERSION,
      [PARENT_SCHEME_ATTRIBUTE]: isDark ? DARK_PARENT_SCHEME : LIGHT_PARENT_SCHEME
    },
    body: sections
  });
  return `${lines.join("\n")}\n`;
}

import type { CssCustomProperty } from "#src/css/custom-properties/custom-property.js";
import { customPropertyPicture } from "#src/css/custom-properties/picture.js";
import { varValueHint } from "#src/css/previews/custom/var-value-hints.js";
import { SymbolKind } from "#src/language/documentation/locate.js";
import { symbolDocHtml } from "#src/language/documentation/symbol-docs.js";

/**
 * The page of a custom property, the same in its completion row's popup and its hover: the name and syntax, the
 * picture of its value, the description, and its value (light | dark) when the value is not already shown inline
 * beside each `var()` (a colour, which its swatch shows).
 *
 * @example
 *   customPropertyPage({ property: "color", defined: { name: "--accent", syntax: "<color>", light: "#005fb8" } });
 * @param options.property - The property the value is for: the declaration's, or the custom property's own name.
 * @param options.defined - The custom property.
 * @returns The HTML of the page.
 */
export function customPropertyPage({ property, defined }: { property: string; defined: CssCustomProperty }) {
  const { name, syntax, light, dark, description = "" } = defined;
  const isValueInline = varValueHint(defined) !== undefined;
  const values = [light, dark].filter(value => value !== undefined);
  const valueLine = isValueInline || values.length === 0 ? "" : `Value: ${values.join(" | ")}`;
  const picture = customPropertyPicture({
    property,
    defined
  });
  return symbolDocHtml({
    doc: {
      kind: SymbolKind.CSS_CUSTOM_PROPERTY,
      name,
      description: [description, valueLine].filter(part => part !== "").join(" "),
      ...(syntax === undefined ? {} : { syntax }),
      ...(picture === undefined ? {} : { picture })
    },
    isLinked: false
  });
}

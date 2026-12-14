import type { CssCustomProperty } from "#src/css/custom-properties/custom-property.js";
import { propertyDataTypes, VarFit } from "#src/css/custom-properties/fit.js";
import { cssVarReferences } from "#src/css/custom-properties/references.js";
import type { Diagnostic } from "#src/protocol/areas/language/insight/diagnostics.js";

function typeList(types: readonly string[]) {
  return types.length === 0 ? "keywords only" : types.map(type => `<${type}>`).join(", ");
}

/**
 * One problem for each `var()` whose custom property holds a type the property it is a value of does not take, such
 * as a `<color>` in `border-radius`, on the name inside the `var()`. A name the plugin does not define, a syntax of
 * unknown type, a non-standard property and a `var()` inside another function raise nothing.
 *
 * @example
 *   export const diagnostics = defineDiagnostics({
 *     filePatterns: ["*.svelte", "*.css"],
 *     run: ({ text, path }) => cssVarDiagnostics({ text, path, properties: TOKENS })
 *   });
 * @param options.text - The whole file.
 * @param options.path - The file's path.
 * @param options.properties - The custom properties the plugin defines.
 * @returns The problems, in order.
 */
export function cssVarDiagnostics({
  text,
  path,
  properties
}: {
  text: string;
  path: string;
  properties: readonly CssCustomProperty[];
}) {
  return cssVarReferences({
    text,
    path,
    properties
  }).flatMap(({ start, end, name, property, defined, fit }) => {
    const isUnfit = fit === VarFit.UNFIT && property !== undefined && defined?.syntax !== undefined;
    if (!isUnfit) {
      return [];
    }

    const problem: Diagnostic = {
      start,
      end,
      message: `${name} holds ${defined.syntax}, which ${property} does not take (it takes ${typeList(propertyDataTypes(property) ?? [])})`
    };
    return [problem];
  });
}

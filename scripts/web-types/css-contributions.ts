import { cssProperties as engineProperties, cssPseudoClasses as enginePseudoClasses } from "#src/css/catalog.js";
import { withDocReferences } from "#src/language/links/css-data.js";

// What the CSS engine understands, read from its registry so this stays true as the engine changes. Anything the
// engine does not list is not offered.

const CUSTOM_DATA_VERSION = 1.1;

/** Every property the engine supports, with the values it accepts and what it does. */
export function cssProperties() {
  return engineProperties().map(({ name, effect, values }) => ({
    name,
    description: effect,
    values
  }));
}

/** Every pseudo-class the selector parser admits. */
export function cssPseudoClasses() {
  return enginePseudoClasses().map(({ name }) => ({
    name,
    description: `The :${name} selector, as the engine's selector parser admits it.`
  }));
}

/** The `contributions.css` section of web-types. */
export function cssWebTypes() {
  return {
    properties: cssProperties().map(({ name, description, values }) => ({
      name,
      description,
      values
    })),
    "pseudo-classes": cssPseudoClasses()
  };
}

/** The same data in the format of `css.customData` of VS Code's CSS language service. */
export function cssCustomData() {
  return withDocReferences({
    data: {
      version: CUSTOM_DATA_VERSION,
      properties: cssProperties().map(({ name, description, values }) => ({
        name,
        description,
        values: values.map(value => ({ name: value }))
      })),
      pseudoClasses: cssPseudoClasses().map(({ name, description }) => ({
        name: `:${name}`,
        description
      }))
    }
  });
}

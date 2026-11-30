import { element } from "#src/pipeline/descriptor/xml.js";

import type { ResolvedPoint } from "./point.ts";

/**
 * The element of `plugin.xml` that registers an extension's class.
 *
 * @param options - The point, the generated class's full name, the attributes the extension file gives, and what to
 *   call with the reason when they do not fit the point (it must throw).
 * @returns The lines of the element.
 */
export function renderPointElement({
  point,
  className,
  attributes,
  onError
}: {
  point: ResolvedPoint;
  className: string;
  attributes: Readonly<Record<string, unknown>>;
  onError(reason: string): never;
}) {
  const known = point.attributes.map(attribute => attribute.name);
  const unknown = Object.keys(attributes).filter(name => !known.includes(name));
  if (unknown.length > 0) {
    return onError(
      `${unknown.join(", ")} is not an attribute of <${point.element}>; its attributes are ${known.join(", ") || "none"}`
    );
  }

  function isMissing(attribute: ResolvedPoint["attributes"][number]) {
    return attribute.isRequired && attributes[attribute.name] === undefined;
  }

  const missing = point.attributes.filter(isMissing);
  if (missing.length > 0) {
    return onError(
      `<${point.element}> needs the attribute ${missing.map(attribute => attribute.name).join(", ")}: add \`attributes: { ${missing.map(attribute => `${attribute.name}: ...`).join(", ")} }\` to the options`
    );
  }

  return element({
    name: point.element,
    attributes: {
      [point.classAttribute]: className,
      ...Object.fromEntries(Object.entries(attributes).map(([name, value]) => [name, String(value)]))
    }
  });
}

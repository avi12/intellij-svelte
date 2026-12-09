import type { Model } from "./model.ts";

// The shipped typings cover more than one IDE: one model that holds what any of
// them has. Where two have a name in common, the first model says what it is.

/** What joins the build numbers of the IDEs a merged model was read from. */
export const BUILD_SEPARATOR = "+";

function unionBy<Item>({ lists, key }: { lists: readonly (readonly Item[])[]; key: (item: Item) => string }) {
  const seen = new Map<string, Item>();
  for (const item of lists.flat()) {
    if (!seen.has(key(item))) {
      seen.set(key(item), item);
    }
  }

  return [...seen.values()];
}

/** The product code of a build number: `IU` of `IU-263.8311.190`. */
function productOf(build: string) {
  return build.split("-")[0] ?? build;
}

/**
 * One model of several IDEs. A point the first IDE does not have is marked
 * with the product that does (`onlyIn`), which the typings' documentation says.
 *
 * @param models - The models, the IDE the package targets first.
 * @returns The union; the one model itself when only one is given.
 * @throws {Error} When no model is given.
 * @example
 *   const model = mergeModels([webStorm, intellijIdea]);
 */
export function mergeModels(models: readonly Model[]) {
  const [first, ...rest] = models;
  if (first === undefined) {
    throw new Error("There is no model to merge: name at least one IDE");
  }

  if (rest.length === 0) {
    return first;
  }

  const marked = rest.map(model =>
    model.extensionPoints.map(point => ({
      ...point,
      onlyIn: point.onlyIn ?? productOf(model.build)
    }))
  );
  return {
    ...first,
    build: models.map(model => model.build).join(BUILD_SEPARATOR),
    extensionPoints: unionBy({
      lists: [first.extensionPoints, ...marked],
      key: point => point.name
    }),
    listenerTopics: unionBy({
      lists: models.map(model => model.listenerTopics),
      key: topic => `${topic.listenerInterface} ${topic.area}`
    }),
    types: unionBy({
      lists: models.map(model => model.types),
      key: type => type.name
    }),
    // The first model wins where two have a class in common
    classes: Object.fromEntries(models.toReversed().flatMap(model => Object.entries(model.classes)))
  };
}

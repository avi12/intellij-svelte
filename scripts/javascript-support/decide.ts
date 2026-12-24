import { type BuiltIn, Support } from "./built-ins/built-in.ts";
import { NOT_A_PLUGINS } from "./built-ins/not-a-plugin.ts";
import { BUILT_INS } from "./built-ins/table.ts";
import { installedWebFeatures, readFeatures } from "./features/features.ts";
import type { SyntaxFeature } from "./syntax/feature.ts";
import { SYNTAX } from "./syntax/table.ts";

// Every feature of the committed list with what is known of it: a source in one of the tables, a reason why no plugin
// uses it, or, for the older built-ins, that the oldest supported Node has every one of their keys.

/** What a feature of the list turned out to be. */
export const Decision = {
  /** A table has a source that uses it. */
  TESTED: "tested",
  /** Node has all of it. */
  NODE: "node",
  /** A plugin's code has no use for it. */
  NONE: "none",
  UNDECIDED: "undecided"
} as const;

export interface Decided {
  readonly name: string;
  readonly decision: (typeof Decision)[keyof typeof Decision];
  readonly detail: string;
}

const tested: readonly SyntaxFeature[] = [...Object.values(SYNTAX).flat(), ...BUILT_INS];
const BUILT_IN_KEY = "javascript.builtins.";

function decided({ name, isTested, keys }: { name: string; isTested: boolean; keys: readonly string[] | undefined }) {
  const reason = NOT_A_PLUGINS[name];
  if (reason !== undefined) {
    return {
      name,
      decision: Decision.NONE,
      detail: reason
    } satisfies Decided;
  }

  if (isTested) {
    return {
      name,
      decision: Decision.TESTED,
      detail: ""
    } satisfies Decided;
  }

  const missing = new Set(readFeatures().node.missing);
  const isInNode = keys?.every(key => key.startsWith(BUILT_IN_KEY) && !missing.has(key));
  return {
    name,
    decision: isInNode ? Decision.NODE : Decision.UNDECIDED,
    detail: ""
  } satisfies Decided;
}

/** Every finished proposal and every JavaScript feature of `web-features`, decided or not. */
export function decisions() {
  const { proposals, webFeatures } = readFeatures();
  const keysOf = new Map(installedWebFeatures().features.map(({ id, keys }) => [id, keys]));
  return {
    proposals: proposals.map(({ name }) =>
      decided({
        name,
        isTested: tested.some(feature => feature.proposals?.includes(name)),
        keys: undefined
      })
    ),
    webFeatures: webFeatures.map(({ id }) =>
      decided({
        name: id,
        isTested: tested.some(feature => feature.webFeatures?.includes(id)),
        keys: keysOf.get(id)
      })
    )
  };
}

/** The names a table or the list of reasons has that the committed list has not: a typo, or a feature that went. */
export function unknownNames() {
  const { proposals, webFeatures } = readFeatures();
  const known = new Set([...proposals.map(({ name }) => name), ...webFeatures.map(({ id }) => id)]);
  const named = tested.flatMap(({ proposals: finished = [], webFeatures: ids = [] }) => [...finished, ...ids]);
  return [...named, ...Object.keys(NOT_A_PLUGINS)].filter(name => !known.has(name));
}

/** Whether the table says what a plugin has where Node has nothing. */
function isAnswered({ support }: BuiltIn) {
  return support !== Support.NODE;
}

/** The keys the oldest supported Node lacks that no built-in of the table answers for. */
export function unansweredKeys() {
  const { node, webFeatures } = readFeatures();
  const features = installedWebFeatures().features;
  const answered = new Set([
    ...BUILT_INS.filter(isAnswered).flatMap(({ webFeatures: ids = [] }) => ids),
    ...webFeatures.map(({ id }) => id).filter(id => NOT_A_PLUGINS[id] !== undefined)
  ]);
  const keys = new Set([
    ...features.filter(({ id }) => answered.has(id)).flatMap(feature => feature.keys),
    ...BUILT_INS.filter(isAnswered).flatMap(builtIn => builtIn.keys ?? [])
  ]);
  return node.missing.filter(key => !keys.has(key));
}

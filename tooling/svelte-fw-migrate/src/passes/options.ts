import { type AstNode, identifierName, keyName, nodeField, nodeList, stringLiteral } from "#migrate/core/ast.js";
import { frameworkCalls, type PassContext } from "#migrate/core/bindings.js";
import type { Unit } from "#migrate/core/unit.js";
import { toChromeShortcut } from "#migrate/passes/shortcut.js";
import { type Kind, TRANSFORM, type ValueTransformRow } from "#migrate/table/schema.js";

/** One option of a define call, with the key it had and the key it ends with */
interface OptionSite {
  readonly unit: Unit;
  readonly context: PassContext;
  readonly property: AstNode;
  readonly value: AstNode;
  /** Whether this run renamed the key, so the value is still in its old form */
  readonly isRenamed: boolean;
  /** The table row that selected this transform, with the keys a `selector` writes */
  readonly spec: ValueTransformRow;
  /** The keys the options object already has */
  readonly existingKeys: ReadonlySet<string>;
}

/** Rewrites one string literal in Chrome shortcut form, keeping its quotes */
function rewriteShortcutString({ unit, context, node }: { unit: Unit; context: PassContext; node: AstNode }) {
  const shortcut = stringLiteral(node);
  if (shortcut === undefined) {
    context.report.add({
      unit,
      offset: node.start,
      what: "shortcut is not a string literal",
      fix: 'write it in Chrome form, e.g. "Ctrl+Alt+C" or "Ctrl+K, Ctrl+C"'
    });
    return;
  }

  const converted = toChromeShortcut({
    shortcut,
    table: context.table.shortcut
  });
  if (converted === undefined || converted === shortcut) {
    return;
  }

  const quote = unit.text.charAt(node.start);
  unit.magic.overwrite(node.start, node.end, `${quote}${converted}${quote}`);
}

/** A shortcut value: a string, an array of strings, or an object of keymap to either */
function transformShortcut({ unit, context, value }: OptionSite) {
  const values =
    value.type === "ObjectExpression"
      ? nodeList({
          node: value,
          field: "properties"
        }).flatMap(
          property =>
            nodeField({
              node: property,
              field: "value"
            }) ?? []
        )
      : [value];
  for (const item of values) {
    const strings =
      item.type === "ArrayExpression"
        ? nodeList({
            node: item,
            field: "elements"
          })
        : [item];
    for (const node of strings) {
      rewriteShortcutString({
        unit,
        context,
        node
      });
    }
  }
}

/** The keys of an object-literal selector */
const SELECTOR_KEY = {
  LANGUAGE: "language",
  PATTERN: "pattern"
} as const;

/** Node types whose value is surely not an array, so wrapping it is safe */
const SINGLE_VALUES = new Set(["Literal", "TemplateLiteral", "MemberExpression", "ObjectExpression"]);

/** A single value becomes `[value]`; an array literal stays; anything else is reported when its key was renamed */
function transformArray({ unit, context, property, value, isRenamed }: OptionSite) {
  if (value.type === "ArrayExpression") {
    return;
  }

  if (SINGLE_VALUES.has(value.type)) {
    unit.magic.appendLeft(value.start, "[");
    unit.magic.appendRight(value.end, "]");
    return;
  }

  if (isRenamed) {
    context.report.add({
      unit,
      offset: property.start,
      what: `${keyName(property) ?? "option"} now takes an array`,
      fix: "wrap the value in [ ] if it is a single value"
    });
  }
}

/** The two key lists a selector literal splits into; undefined when any part is not a plain literal */
function splitSelector(value: AstNode) {
  const items =
    value.type === "ArrayExpression"
      ? nodeList({
          node: value,
          field: "elements"
        })
      : [value];
  const languages: string[] = [];
  const patterns: string[] = [];
  for (const item of items) {
    const language = stringLiteral(item);
    if (language !== undefined) {
      languages.push(language);
      continue;
    }

    const properties = item.type === "ObjectExpression" ? selectorProperties(item) : undefined;
    const isPlain = properties?.length === 1;
    const [entry] = properties ?? [];
    if (!isPlain || !entry) {
      return undefined;
    }

    (entry.name === SELECTOR_KEY.LANGUAGE ? languages : patterns).push(entry.text);
  }
  return {
    languages,
    patterns
  };
}

/** The `{ language: "x" }` or `{ pattern: "x" }` entries of an object literal; undefined when any is not */
function selectorProperties(item: AstNode) {
  const entries: {
    name: string;
    text: string;
  }[] = [];
  for (const property of nodeList({
    node: item,
    field: "properties"
  })) {
    const name = keyName(property);
    const text = stringLiteral(
      nodeField({
        node: property,
        field: "value"
      })
    );
    const isSelectorKey = name === SELECTOR_KEY.LANGUAGE || name === SELECTOR_KEY.PATTERN;
    if (!name || text === undefined || !isSelectorKey) {
      return undefined;
    }

    entries.push({
      name,
      text
    });
  }
  return entries;
}

/** Whether a same-file `const NAME = ...` holds a list (`[`), a string, or neither; undefined when it is not in the file */
function declaredShape({ text, name }: { text: string; name: string }) {
  const first = new RegExp(String.raw`(?:const|let|var)\s+${name}\b[^=]*=\s*(\S)`, "u").exec(text)?.[1];
  if (first === undefined) {
    return undefined;
  }

  if (first === "[") {
    return "list";
  }

  return `"'\``.includes(first) ? "string" : undefined;
}

/**
 * A selector that is a name (`selector: LANGUAGES`) becomes the languages key with the name, wrapped in a list when
 * its same-file declaration is a string; undefined when the name is not a plain language list or string
 */
function selectorFromName({
  unit,
  property,
  value,
  languagesKey
}: Pick<OptionSite, "unit" | "property" | "value"> & { languagesKey: string | undefined }) {
  const name = identifierName(value);
  const shape =
    name === undefined
      ? undefined
      : declaredShape({
          text: unit.text,
          name
        });
  if (name === undefined || languagesKey === undefined || shape === undefined) {
    return false;
  }

  unit.magic.overwrite(property.start, property.end, `${languagesKey}: ${shape === "list" ? name : `[${name}]`}`);
  return true;
}

/**
 * A document selector (a string, `{ language }`, `{ pattern }` or an array of those) becomes the row's two keys, a
 * list of language ids and a list of file patterns; the original key goes. Anything not a literal stays and is
 * reported
 */
function transformSelector({ unit, context, property, value, spec, existingKeys }: OptionSite) {
  const { languages: languagesKey, patterns: patternsKey } = spec;
  if (
    selectorFromName({
      unit,
      property,
      value,
      languagesKey
    })
  ) {
    return;
  }

  const split = splitSelector(value);
  if (!split) {
    context.report.add({
      unit,
      offset: property.start,
      what: `${keyName(property) ?? "option"} is not a literal selector`,
      fix: `split it by hand into ${[languagesKey, patternsKey].join(" (language ids) and ")} (file patterns)`
    });
    return;
  }

  const targets = [
    [languagesKey, split.languages],
    [patternsKey, split.patterns]
  ] as const;
  const unmapped = targets.find(([key, list]) => key === undefined && list.length > 0);
  if (unmapped) {
    context.report.add({
      unit,
      offset: property.start,
      what: `${keyName(property) ?? "option"} holds values the table gives no key for`,
      fix: "split the selector by hand"
    });
    return;
  }

  const taken = targets.find(([key, list]) => key !== undefined && list.length > 0 && existingKeys.has(key));
  if (taken) {
    context.report.add({
      unit,
      offset: property.start,
      what: `${keyName(property) ?? "option"} cannot become ${taken[0]}: the key exists already`,
      fix: `merge the selector into ${taken[0]} by hand`
    });
    return;
  }

  const written = targets
    .filter(([key, list]) => key !== undefined && list.length > 0)
    .map(([key, list]) => `${key}: ${JSON.stringify(list)}`);
  unit.magic.overwrite(property.start, property.end, written.join(", "));
}

const TRANSFORMS = {
  [TRANSFORM.ARRAY]: transformArray,
  [TRANSFORM.SHORTCUT]: transformShortcut,
  [TRANSFORM.SELECTOR]: transformSelector
} as const;

/** Renames one option key; a shorthand `text` becomes `title: text` */
function renameKey({ unit, property, newKey }: { unit: Unit; property: AstNode; newKey: string }) {
  const key = nodeField({
    node: property,
    field: "key"
  });
  if (!key) {
    return;
  }

  const text = property["shorthand"] === true ? `${newKey}: ${unit.text.slice(key.start, key.end)}` : newKey;
  unit.magic.overwrite(key.start, key.end, text);
}

/** Migrates the options object of one define call by its kind's row */
function migrateCall({ unit, context, call, row }: { unit: Unit; context: PassContext; call: AstNode; row: Kind }) {
  const [options] = nodeList({
    node: call,
    field: "arguments"
  });
  if (options?.type !== "ObjectExpression") {
    context.report.add({
      unit,
      offset: call.start,
      what: `${row.newDefine ?? row.kind} options are not an object literal`,
      fix: `rename the option keys by hand: ${Object.entries(row.keys)
        .map(([from, to]) => `${from} -> ${to}`)
        .join(", ")}`
    });
    return;
  }

  const properties = nodeList({
    node: options,
    field: "properties"
  });
  const existingKeys = new Set(properties.flatMap(property => keyName(property) ?? []));
  for (const property of properties) {
    const name = keyName(property);
    const value = nodeField({
      node: property,
      field: "value"
    });
    if (name === undefined || !value) {
      continue;
    }

    const newKey = row.keys[name];
    const isSplit = row.valueTransforms.some(
      ({ key, transform }) => transform === TRANSFORM.SELECTOR && key === (newKey ?? name)
    );
    if (newKey !== undefined && !isSplit) {
      renameKey({
        unit,
        property,
        newKey
      });
    }

    for (const spec of row.valueTransforms) {
      if (spec.key === (newKey ?? name)) {
        TRANSFORMS[spec.transform]({
          unit,
          context,
          property,
          value,
          isRenamed: newKey !== undefined,
          spec,
          existingKeys
        });
      }
    }
  }
}

/**
 * Pass 6: renames the top-level option keys of every framework define call and transforms their values (`array`,
 * `shortcut`, `selector`), by the table row of the define, old name or new
 * @example
 * migrateOptions({ unit, context, packageName: "intellij-svelte" });
 * console.log(unit.magic.toString());
 */
export function migrateOptions({
  unit,
  context,
  packageName
}: {
  unit: Unit;
  context: PassContext;
  packageName: string;
}) {
  const calls = frameworkCalls({
    unit,
    packageName
  });
  for (const { call, imported } of calls) {
    function isImportedDefine({
      oldDefine,
      newDefine
    }: {
      oldDefine?: string | undefined;
      newDefine?: string | undefined;
    }) {
      return imported === oldDefine || imported === newDefine;
    }
    const row = context.table.kinds.find(isImportedDefine);
    const hasWork = row && (Object.keys(row.keys).length > 0 || row.valueTransforms.length > 0);
    if (!row || !hasWork) {
      continue;
    }

    migrateCall({
      unit,
      context,
      call,
      row
    });
  }
}

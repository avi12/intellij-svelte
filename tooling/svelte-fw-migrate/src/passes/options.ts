import { type AstNode, identifierName, nodeField, nodeList, stringLiteral } from "#migrate/core/ast.js";
import { frameworkCalls, type PassContext } from "#migrate/core/bindings.js";
import type { Unit } from "#migrate/core/unit.js";
import { toChromeShortcut } from "#migrate/passes/shortcut.js";
import { type Kind, TRANSFORM } from "#migrate/table/schema.js";

/** One option of a define call, with the key it had and the key it ends with */
interface OptionSite {
  readonly unit: Unit;
  readonly context: PassContext;
  readonly property: AstNode;
  readonly value: AstNode;
  /** Whether this run renamed the key, so the value is still in its old form */
  readonly isRenamed: boolean;
}

/** A non-computed key's name, an identifier or a string */
function keyName(property: AstNode) {
  if (property.type !== "Property" || property["computed"] === true) {
    return undefined;
  }

  const key = nodeField({
    node: property,
    field: "key"
  });
  return identifierName(key) ?? stringLiteral(key);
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
  if (converted === shortcut) {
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

const TRANSFORMS = {
  [TRANSFORM.ARRAY]: transformArray,
  [TRANSFORM.SHORTCUT]: transformShortcut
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

  for (const property of nodeList({
    node: options,
    field: "properties"
  })) {
    const name = keyName(property);
    const value = nodeField({
      node: property,
      field: "value"
    });
    if (name === undefined || !value) {
      continue;
    }

    const newKey = row.keys[name];
    if (newKey !== undefined) {
      renameKey({
        unit,
        property,
        newKey
      });
    }

    for (const { key, transform } of row.valueTransforms) {
      if (key === (newKey ?? name)) {
        TRANSFORMS[transform]({
          unit,
          context,
          property,
          value,
          isRenamed: newKey !== undefined
        });
      }
    }
  }
}

/**
 * Pass 6: renames the top-level option keys of every framework define call and transforms their values (`array`,
 * `shortcut`), by the table row of the define, old name or new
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

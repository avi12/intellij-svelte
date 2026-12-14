import { type AstNode, identifierName, nodeField, nodeList } from "#migrate/core/ast.js";
import { frameworkCalls, type PassContext } from "#migrate/core/bindings.js";
import { renamedToken, ROLE } from "#migrate/core/scan.js";
import type { Unit } from "#migrate/core/unit.js";
import { moveConfigKeys } from "#migrate/passes/config-moves.js";

/** `export const <name> = define...(...)` at the top of a script */
interface DefineExport {
  readonly statement: AstNode;
  readonly declaration: AstNode;
  readonly id: AstNode;
  readonly name: string;
  readonly init: AstNode;
  readonly imported: string;
}

/** The define calls a program exports as `export const`, where the define comes from the framework */
function defineExports({ unit, program, packageName }: { unit: Unit; program: AstNode; packageName: string }) {
  const calls = new Map(
    frameworkCalls({
      unit,
      packageName
    }).map(({ call, imported }) => [call, imported])
  );
  const found: DefineExport[] = [];
  for (const statement of nodeList({
    node: program,
    field: "body"
  })) {
    const declaration = nodeField({
      node: statement,
      field: "declaration"
    });
    if (statement.type !== "ExportNamedDeclaration" || declaration?.type !== "VariableDeclaration") {
      continue;
    }

    const [declarator, ...others] = nodeList({
      node: declaration,
      field: "declarations"
    });
    const id =
      declarator &&
      nodeField({
        node: declarator,
        field: "id"
      });
    const init =
      declarator &&
      nodeField({
        node: declarator,
        field: "init"
      });
    const name = identifierName(id);
    const imported = init && calls.get(init);
    const isNotSimpleDefine = others.length > 0 || !id || !init || !name || !imported;
    if (isNotSimpleDefine) {
      continue;
    }

    found.push({
      statement,
      declaration,
      id,
      name,
      init,
      imported
    });
  }
  return found;
}

/** `export const X = defineY(...)` becomes `export default defineY(...)`, or keeps `const X` when X is read */
function toDefaultExport({ unit, found }: { unit: Unit; found: DefineExport }) {
  const { statement, declaration, name, init } = found;
  if (unit.scan.referencesTo(name).length === 0) {
    unit.magic.overwrite(statement.start, init.start, "export default ");
    return;
  }

  unit.magic.remove(statement.start, declaration.start);
  unit.magic.appendLeft(statement.end, `\n\nexport default ${name};`);
}

/** Reports a file whose define exports cannot be made one default export; true when it did */
function reportAmbiguous({
  unit,
  context,
  found
}: {
  unit: Unit;
  context: PassContext;
  found: readonly DefineExport[];
}) {
  const [, second] = found;
  if (!second) {
    return false;
  }

  context.report.add({
    unit,
    offset: second.statement.start,
    what: `${found.length} define exports in one entrypoint (${found.map(({ name }) => name).join(", ")})`,
    fix: "keep one define export per entrypoint file and move the others to files of their own"
  });
  return true;
}

/**
 * Pass 5 for a `.ts` entrypoint: its `export const X = defineY(...)` becomes the default export; returns X when it
 * did
 * @example
 * migrateTsEntrypoint({ unit, context, packageName: "intellij-svelte" });
 * console.log(unit.magic.toString());
 */
export function migrateTsEntrypoint({
  unit,
  context,
  packageName
}: {
  unit: Unit;
  context: PassContext;
  packageName: string;
}) {
  const [script] = unit.scripts;
  if (!script) {
    return;
  }

  const found = defineExports({
    unit,
    program: script.program,
    packageName
  });
  const [only] = found;
  const isAmbiguous =
    !only ||
    reportAmbiguous({
      unit,
      context,
      found
    });
  if (isAmbiguous) {
    return;
  }

  const hasDefault = nodeList({
    node: script.program,
    field: "body"
  }).some(statement => statement.type === "ExportDefaultDeclaration");
  if (hasDefault) {
    context.report.add({
      unit,
      offset: only.statement.start,
      what: `${only.name} is exported by name next to a default export`,
      fix: `make ${only.imported}(...) the default export and move the other default export out`
    });
    return;
  }

  toDefaultExport({
    unit,
    found: only
  });
  return only.name;
}

/**
 * Pass 5 for a `.svelte` entrypoint: the module script's `export const X = defineY(...)` is renamed to the table's
 * export name (`entrypoint`), with every use of X in the file; returns X when it did
 * @example
 * migrateSvelteEntrypoint({ unit, context, packageName: "intellij-svelte" });
 * console.log(unit.magic.toString());
 */
export function migrateSvelteEntrypoint({
  unit,
  context,
  packageName
}: {
  unit: Unit;
  context: PassContext;
  packageName: string;
}) {
  const script = unit.scripts.find(({ isModule }) => isModule);
  const exportName = context.table.exportForm.svelte;
  if (!script) {
    return;
  }

  const found = defineExports({
    unit,
    program: script.program,
    packageName
  });
  const [only] = found;
  const isUnchangeable =
    !only ||
    only.name === exportName ||
    reportAmbiguous({
      unit,
      context,
      found
    });
  if (isUnchangeable) {
    return;
  }

  const declarations = unit.scan.identifiers.filter(({ role, name }) => role === ROLE.BINDING && name === only.name);
  const isNameTaken = unit.scan.isDeclared(exportName) || declarations.length > 1;
  if (isNameTaken) {
    context.report.add({
      unit,
      offset: only.statement.start,
      what: `${only.name} cannot become ${exportName}: one of the two names is declared again in this file`,
      fix: `rename the other declaration, then export the define call as ${exportName}`
    });
    return;
  }

  unit.magic.overwrite(only.id.start, only.id.start + only.name.length, exportName);
  for (const { start, end, role } of unit.scan.referencesTo(only.name)) {
    unit.magic.overwrite(
      start,
      end,
      renamedToken({
        role,
        oldName: only.name,
        newName: exportName
      })
    );
  }
  return only.name;
}

/**
 * Pass 7: the config file's top-level keys move to the nested paths of the table's `config.keyMoves`, and its
 * `export const config = defineConfig(...)` becomes the default export; true when the export changed, which is what lets pass 8 rename the build script exactly once
 * @example
 * const isMigrated = migrateConfig({ unit, context, packageName: "intellij-svelte" });
 * console.log(isMigrated);
 */
export function migrateConfig({
  unit,
  context,
  packageName
}: {
  unit: Unit;
  context: PassContext;
  packageName: string;
}) {
  const [script] = unit.scripts;
  if (!script) {
    return false;
  }

  moveConfigKeys({
    unit,
    context,
    packageName
  });
  const found = defineExports({
    unit,
    program: script.program,
    packageName
  }).find(({ name }) => name === context.table.config.oldExport);
  if (!found) {
    return false;
  }

  toDefaultExport({
    unit,
    found
  });
  return true;
}

import { identifierName, nodeField } from "#migrate/core/ast.js";
import { importsOf, nameRenames, type PassContext } from "#migrate/core/bindings.js";
import { renamedToken, ROLE } from "#migrate/core/scan.js";
import type { Unit } from "#migrate/core/unit.js";

/** Rewrites whole module specifiers the table moved (`moduleRenames`), the hook for vscode-svelte and winui-svelte */
function renameModules({ unit, context }: { unit: Unit; context: PassContext }) {
  const done = new Set<number>();
  for (const { declaration, source } of importsOf(unit)) {
    const target = context.table.moduleRenames[source];
    const literal = nodeField({
      node: declaration,
      field: "source"
    });
    if (target === undefined || !literal || done.has(literal.start)) {
      continue;
    }

    done.add(literal.start);
    const quote = unit.text.charAt(literal.start);
    unit.magic.overwrite(literal.start, literal.end, `${quote}${target}${quote}`);
  }
}

/**
 * Passes 3 and 4: renames what a file imports from the table's modules (define functions, enums, types) and every
 * reference to it; an aliased import renames only the imported name, a shadowed one keeps its local name and is
 * reported
 * @example
 * renameImports({ unit, context });
 * console.log(unit.magic.toString());
 */
export function renameImports({ unit, context }: { unit: Unit; context: PassContext }) {
  const renames = nameRenames(context.table);
  const modules = new Set([...context.table.modules, ...Object.keys(context.table.moduleRenames)]);
  const renamedLocals = new Map<string, string>();
  const namespaces = new Set<string>();
  renameModules({
    unit,
    context
  });
  for (const { local, imported, isNamespace, source, specifier } of importsOf(unit)) {
    if (!modules.has(source)) {
      continue;
    }

    if (isNamespace) {
      namespaces.add(local);
      continue;
    }

    const newName = imported === undefined ? undefined : renames.get(imported);
    const importedNode = nodeField({
      node: specifier,
      field: "imported"
    });
    if (newName === undefined || !importedNode) {
      continue;
    }

    const isAliased = identifierName(importedNode) !== local;
    if (isAliased) {
      unit.magic.overwrite(importedNode.start, importedNode.end, newName);
      continue;
    }

    if (unit.scan.isDeclared(local)) {
      unit.magic.overwrite(specifier.start, specifier.end, `${newName} as ${local}`);
      context.report.add({
        unit,
        offset: specifier.start,
        what: `${local} is also declared in this file, so its uses were not renamed`,
        fix: `rename the other ${local}, then use ${newName} instead of the alias`
      });
      continue;
    }

    unit.magic.overwrite(importedNode.start, importedNode.end, newName);
    renamedLocals.set(local, newName);
  }
  for (const { name, start, end, role } of unit.scan.identifiers) {
    const newName = renamedLocals.get(name);
    const isUnrenamedOrBinding = newName === undefined || role === ROLE.BINDING;
    if (isUnrenamedOrBinding) {
      continue;
    }

    unit.magic.overwrite(
      start,
      end,
      renamedToken({
        role,
        oldName: name,
        newName
      })
    );
  }
  for (const { objectName, propertyName, start, end } of unit.scan.members) {
    const newName = renames.get(propertyName);
    const isRenamedNamespaceMember = namespaces.has(objectName) && newName !== undefined;
    if (isRenamedNamespaceMember) {
      unit.magic.overwrite(start, end, newName);
    }
  }
}

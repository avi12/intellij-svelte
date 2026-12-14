import { type AstNode, identifierName, nodeField, nodeList, stringLiteral } from "#migrate/core/ast.js";
import type { Report } from "#migrate/core/report.js";
import type { Unit } from "#migrate/core/unit.js";
import type { Migrations } from "#migrate/table/schema.js";

/** What every pass reads: the table and the report */
export interface PassContext {
  readonly table: Migrations;
  readonly report: Report;
}

/** One imported name of a source file */
interface ImportBinding {
  readonly local: string;
  /** The exported name it imports; undefined for a default or namespace import */
  readonly imported: string | undefined;
  readonly isNamespace: boolean;
  readonly source: string;
  readonly declaration: AstNode;
  readonly specifier: AstNode;
}

/** The name an import specifier imports, an identifier or a string */
function importedName(specifier: AstNode) {
  const imported = nodeField({
    node: specifier,
    field: "imported"
  });
  return identifierName(imported) ?? stringLiteral(imported);
}

/**
 * Every top-level import of a unit's scripts, one entry per imported name
 * @example
 * const bindings = importsOf(unit);
 * console.log(bindings.map(({ local }) => local));
 */
export function importsOf(unit: Unit) {
  const bindings: ImportBinding[] = [];
  const declarations = unit.scripts.flatMap(({ program }) =>
    nodeList({
      node: program,
      field: "body"
    })
  );
  for (const declaration of declarations) {
    const source = stringLiteral(
      nodeField({
        node: declaration,
        field: "source"
      })
    );
    if (declaration.type !== "ImportDeclaration" || source === undefined) {
      continue;
    }

    for (const specifier of nodeList({
      node: declaration,
      field: "specifiers"
    })) {
      const local = identifierName(
        nodeField({
          node: specifier,
          field: "local"
        })
      );
      if (!local) {
        continue;
      }

      bindings.push({
        local,
        imported: specifier.type === "ImportSpecifier" ? importedName(specifier) : undefined,
        isNamespace: specifier.type === "ImportNamespaceSpecifier",
        source,
        declaration,
        specifier
      });
    }
  }
  return bindings;
}

/**
 * Whether a module specifier belongs to the framework package (`intellij-svelte` or `intellij-svelte/...`)
 * @example
 * const isOwn = isFrameworkSource({ source: "intellij-svelte/enums", packageName: "intellij-svelte" });
 * console.log(isOwn); // true
 */
function isFrameworkSource({ source, packageName }: { source: string; packageName: string }) {
  return source === packageName || source.startsWith(`${packageName}/`);
}

/**
 * Old to new for every renamed export of the table's modules: define functions, then enums and types
 * @example
 * const renames = nameRenames(table);
 * console.log(renames.get("defineAction")); // "defineCommand"
 */
export function nameRenames(table: Migrations) {
  const renames = new Map<string, string>();
  for (const { oldDefine, newDefine } of table.kinds) {
    if (oldDefine && newDefine) {
      renames.set(oldDefine, newDefine);
    }
  }
  for (const [oldName, newName] of Object.entries(table.identifiers)) {
    renames.set(oldName, newName);
  }
  return renames;
}

/**
 * The define calls of a unit whose function the framework exports, with the name it is exported as
 * @example
 * for (const { call, imported } of frameworkCalls({ unit, packageName: "intellij-svelte" })) {
 *   console.log(imported, call.start);
 * }
 */
export function frameworkCalls({ unit, packageName }: { unit: Unit; packageName: string }) {
  const defines = new Map<string, string>();
  for (const { local, imported, source } of importsOf(unit)) {
    const isFrameworkPackage = isFrameworkSource({
      source,
      packageName
    });
    const isFrameworkDefine = imported?.startsWith("define") && isFrameworkPackage;
    if (imported && isFrameworkDefine) {
      defines.set(local, imported);
    }
  }
  return unit.scan.nodes.flatMap(call => {
    if (call.type !== "CallExpression") {
      return [];
    }

    const local = identifierName(
      nodeField({
        node: call,
        field: "callee"
      })
    );
    const imported = local === undefined ? undefined : defines.get(local);
    return imported === undefined
      ? []
      : [
          {
            call,
            imported
          }
        ];
  });
}

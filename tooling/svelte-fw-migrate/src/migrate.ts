import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { type AstNode, identifierName, nodeField, nodeList, stringLiteral } from "#migrate/core/ast.js";
import { importsOf, type PassContext } from "#migrate/core/bindings.js";
import { type Finding, Report } from "#migrate/core/report.js";
import { loadUnit, SOURCE_EXTENSIONS, type Unit } from "#migrate/core/unit.js";
import { migrateConfig, migrateSvelteEntrypoint, migrateTsEntrypoint } from "#migrate/passes/export-form.js";
import { renameImports } from "#migrate/passes/imports.js";
import { type Move, movedPath, planMoves, rewriteMovedSpecifiers } from "#migrate/passes/moves.js";
import { migrateOptions } from "#migrate/passes/options.js";
import { migrateScripts } from "#migrate/passes/scripts.js";
import { detectFramework, type Framework, FRAMEWORKS } from "#migrate/table/frameworks.js";
import { loadTable } from "#migrate/table/schema.js";

/** The config key that names the entrypoints folder, and its default */
const ENTRYPOINTS_KEY = "entrypointsDir";
const DEFAULT_ENTRYPOINTS = "entrypoints";
/** An entrypoint folder's file */
const INDEX_STEM = "index";
/** Folders never read: dependencies, build output */
const SKIPPED_FOLDERS = new Set(["node_modules", "dist", "build"]);
const TEST_MARK = ".test.";
const DECLARATION_SUFFIX = ".d.ts";
const PACKAGE_FILE = "package.json";

/** A file whose text the run changes, and where it ends up */
export interface FileChange {
  readonly file: string;
  readonly newFile: string;
  readonly before: string;
  readonly after: string;
}

/** What a run would do, or did */
export interface MigrationResult {
  readonly appDirectory: string;
  readonly framework: Framework;
  readonly moves: readonly Move[];
  readonly changes: readonly FileChange[];
  readonly findings: readonly Finding[];
}

/** Every source file of the app, outside dependencies, build output and dot folders */
function listSources(directory: string) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      const isSkipped = entry.name.startsWith(".") || SKIPPED_FOLDERS.has(entry.name);
      const nested: string[] = isSkipped ? [] : listSources(file);
      return nested;
    }

    const isSource = SOURCE_EXTENSIONS.some(extension => entry.name.endsWith(extension));
    const isListed = isSource && !entry.name.endsWith(DECLARATION_SUFFIX);
    return isListed ? [file] : [];
  });
}

/** The `entrypointsDir` the config sets as a string literal, else the default */
function entrypointsFolder(config: Unit | undefined) {
  for (const node of config?.scan.nodes ?? []) {
    const key = nodeField({
      node,
      field: "key"
    });
    const value = stringLiteral(
      nodeField({
        node,
        field: "value"
      })
    );
    const isEntrypointsKey =
      node.type === "Property" && (identifierName(key) ?? stringLiteral(key)) === ENTRYPOINTS_KEY;
    if (isEntrypointsKey && value !== undefined) {
      return value;
    }
  }
  return DEFAULT_ENTRYPOINTS;
}

/** Whether a file is an entrypoint: a file at the top of the folder, or the index file of a suffixed folder in it */
function isEntrypoint({ file, entrypointsDirectory }: { file: string; entrypointsDirectory: string }) {
  const parts = path.relative(entrypointsDirectory, file).split(path.sep);
  const name = parts.at(-1) ?? "";
  const isExcluded = name.includes(TEST_MARK) || parts[0] === "..";
  if (isExcluded) {
    return false;
  }

  const [folder] = parts;
  return (
    parts.length === 1 || (parts.length === 2 && folder?.includes(".") === true && name.startsWith(`${INDEX_STEM}.`))
  );
}

/** Loads every source unit; a file that does not parse is reported and left alone */
function loadUnits({ files, report }: { files: readonly string[]; report: Report }) {
  return files.flatMap(file => {
    try {
      return [loadUnit(file)];
    } catch (error) {
      report.addAt({
        file,
        line: 1,
        what: `could not parse: ${error instanceof Error ? error.message : String(error)}`,
        fix: "fix the syntax error and run again"
      });
      return [];
    }
  });
}

/** The text that imports an entrypoint's migrated export under its old local name, keeping the other specifiers */
function migratedImport({
  unit,
  declaration,
  specifier,
  local
}: {
  unit: Unit;
  declaration: AstNode;
  specifier: AstNode;
  local: string;
}) {
  const others = nodeList({
    node: declaration,
    field: "specifiers"
  })
    .filter(other => other !== specifier)
    .map(other => unit.text.slice(other.start, other.end));
  return others.length === 0 ? local : `${local}, { ${others.join(", ")} }`;
}

/** Rewrites imports of a named export that pass 5 turned into the default export (or renamed to `entrypoint`) */
function rewriteImportersOfChangedExports({
  units,
  changedExports,
  context
}: {
  units: readonly Unit[];
  changedExports: ReadonlyMap<string, string>;
  context: PassContext;
}) {
  for (const unit of units) {
    for (const { source, imported, local, declaration, specifier } of importsOf(unit)) {
      const target = path.resolve(path.dirname(unit.file), source);
      const changedFile = [target, `${target}.ts`].find(file => changedExports.has(file));
      const name = changedFile === undefined ? undefined : changedExports.get(changedFile);
      const isNotChangedImport =
        !source.startsWith(".") || changedFile === undefined || name === undefined || imported !== name;
      if (isNotChangedImport) {
        continue;
      }

      if (changedFile.endsWith(".svelte")) {
        unit.magic.overwrite(specifier.start, specifier.end, `${context.table.exportForm.svelte} as ${local}`);
        continue;
      }

      const head = unit.text.slice(
        declaration.start,
        nodeField({
          node: declaration,
          field: "source"
        })?.start ?? declaration.end
      );
      const open = head.indexOf("{");
      const close = head.lastIndexOf("}");
      const isNoBraces = open < 0 || close < open;
      if (isNoBraces) {
        continue;
      }

      unit.magic.overwrite(
        declaration.start + open,
        declaration.start + close + 1,
        migratedImport({
          unit,
          declaration,
          specifier,
          local
        })
      );
    }
  }
}

/** Passes 3 to 7 on every unit; returns whether the config was migrated */
function runSourcePasses({
  units,
  context,
  packageName,
  configFile,
  entrypointsDirectory,
  moves
}: {
  units: readonly Unit[];
  context: PassContext;
  packageName: string;
  configFile: string;
  entrypointsDirectory: string;
  moves: readonly Move[];
}) {
  let isConfigMigrated = false;
  const changedExports = new Map<string, string>();
  for (const unit of units) {
    rewriteMovedSpecifiers({
      unit,
      moves
    });
    renameImports({
      unit,
      context
    });
    migrateOptions({
      unit,
      context,
      packageName
    });

    if (unit.file === configFile) {
      isConfigMigrated = migrateConfig({
        unit,
        context,
        packageName
      });
    }

    if (
      isEntrypoint({
        file: movedPath({
          file: unit.file,
          moves
        }),
        entrypointsDirectory
      })
    ) {
      const migrateEntrypoint = unit.isSvelte ? migrateSvelteEntrypoint : migrateTsEntrypoint;
      const changed = migrateEntrypoint({
        unit,
        context,
        packageName
      });
      if (changed !== undefined) {
        changedExports.set(unit.file, changed);
      }
    }
  }
  rewriteImportersOfChangedExports({
    units,
    changedExports,
    context
  });
  return isConfigMigrated;
}

/**
 * Plans the migration of one app: every pass runs in memory, nothing is written (see `applyMigration`)
 * @example
 * const result = migrate({ appDirectory: "examples/hello" });
 * console.log(result.changes.length, result.findings.length);
 */
export function migrate({
  appDirectory,
  framework,
  tablePath
}: {
  appDirectory: string;
  framework?: Framework | undefined;
  tablePath?: string | undefined;
}) {
  const app = path.resolve(appDirectory);
  const found = framework ?? detectFramework(app);
  if (!found) {
    const configs = Object.values(FRAMEWORKS)
      .map(({ configFile }) => configFile)
      .join(", ");
    throw new Error(`${app} has no framework dependency in package.json and none of ${configs}: pass --framework`);
  }

  const { packageName, configFile } = FRAMEWORKS[found];
  const table = loadTable({
    appDirectory: app,
    packageName,
    tablePath
  });
  const report = new Report(app);
  const context: PassContext = {
    table,
    report
  };
  const units = loadUnits({
    files: listSources(app),
    report
  });
  const configPath = path.join(app, configFile);
  const entrypointsDirectory = path.resolve(app, entrypointsFolder(units.find(({ file }) => file === configPath)));
  const moves = planMoves({
    entrypointsDirectory,
    units,
    context,
    packageName
  });
  const isConfigMigrated = runSourcePasses({
    units,
    context,
    packageName,
    configFile: configPath,
    entrypointsDirectory,
    moves
  });
  const changes: FileChange[] = units.flatMap(({ file, text, magic }) => {
    const after = magic.toString();
    return after === text
      ? []
      : [
          {
            file,
            newFile: movedPath({
              file,
              moves
            }),
            before: text,
            after
          }
        ];
  });
  const manifest = path.join(app, PACKAGE_FILE);
  if (existsSync(manifest)) {
    const before = readFileSync(manifest, "utf8");
    const after = migrateScripts({
      text: before,
      table,
      isConfigMigrated
    });
    if (after !== before) {
      changes.push({
        file: manifest,
        newFile: manifest,
        before,
        after
      });
    }
  }

  const result: MigrationResult = {
    appDirectory: app,
    framework: found,
    moves,
    changes,
    findings: report.findings
  };
  return result;
}

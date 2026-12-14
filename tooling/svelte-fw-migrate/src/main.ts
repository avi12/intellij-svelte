#!/usr/bin/env bun
import { parseArgs } from "node:util";

import { z } from "zod";

import { applyMigration, describeMigration } from "#migrate/apply.js";
import { migrate } from "#migrate/migrate.js";
import { FRAMEWORK } from "#migrate/table/frameworks.js";

const USAGE =
  "usage: svelte-fw-migrate <app folder> [--framework ij|vs|wui] [--table <migrations.json>] [--check] [--write]";

const ARGUMENTS = z.object({
  app: z.string({ error: USAGE }),
  framework: z.enum(Object.values(FRAMEWORK)).optional(),
  table: z.string().optional(),
  check: z.boolean(),
  write: z.boolean()
});

/**
 * Runs the codemod from command-line arguments; returns the exit code (1 under `--check` when anything is left)
 * @example
 * const code = run(["examples/hello", "--check"]);
 * process.exitCode = code;
 */
export function run(argv: readonly string[]) {
  const { values, positionals } = parseArgs({
    args: [...argv],
    allowPositionals: true,
    options: {
      framework: {
        type: "string"
      },
      table: {
        type: "string"
      },
      check: {
        type: "boolean",
        default: false
      },
      write: {
        type: "boolean",
        default: false
      }
    }
  });
  const options = ARGUMENTS.parse({
    ...values,
    app: positionals[0]
  });
  const result = migrate({
    appDirectory: options.app,
    framework: options.framework,
    tablePath: options.table
  });
  console.log(describeMigration(result));

  if (options.write) {
    applyMigration(result);
  }

  const isLeft = result.moves.length > 0 || result.changes.length > 0 || result.findings.length > 0;
  return options.check && isLeft ? 1 : 0;
}

if (import.meta.main) {
  try {
    process.exitCode = run(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}

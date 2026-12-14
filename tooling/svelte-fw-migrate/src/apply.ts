import { spawnSync } from "node:child_process";
import { renameSync, writeFileSync } from "node:fs";

import { unifiedDiff } from "#migrate/core/diff.js";
import { formatFindings, relativePath } from "#migrate/core/report.js";
import type { MigrationResult } from "#migrate/migrate.js";

/** Whether a folder is inside a git work tree */
function isGitWorkTree(directory: string) {
  const result = spawnSync("git", ["rev-parse", "--is-inside-work-tree"], {
    cwd: directory,
    encoding: "utf8"
  });
  return result.status === 0 && result.stdout.trim() === "true";
}

/**
 * Writes a planned migration: the edited texts first, then the moves (`git mv` in a git work tree, so history
 * follows; a plain rename for a file git does not track)
 * @example
 * const result = migrate({ appDirectory: "examples/hello" });
 * applyMigration(result);
 */
export function applyMigration({ appDirectory, changes, moves }: MigrationResult) {
  for (const { file, after } of changes) {
    writeFileSync(file, after);
  }
  const isGit = isGitWorkTree(appDirectory);
  for (const { from, to } of moves) {
    const isMovedByGit =
      isGit &&
      spawnSync("git", ["mv", from, to], {
        cwd: appDirectory
      }).status === 0;
    if (!isMovedByGit) {
      renameSync(from, to);
    }
  }
}

/**
 * The dry-run text: the moves, a unified diff per changed file, then the report
 * @example
 * const text = describeMigration(migrate({ appDirectory: "examples/hello" }));
 * console.log(text);
 */
export function describeMigration({ appDirectory, moves, changes, findings }: MigrationResult) {
  function shown(file: string) {
    return relativePath({
      appDirectory,
      file
    });
  }
  const lines = moves.map(({ from, to }) => `rename ${shown(from)} -> ${shown(to)}`);
  for (const { file, newFile, before, after } of changes) {
    lines.push(
      unifiedDiff({
        oldName: shown(file),
        newName: shown(newFile),
        before,
        after
      })
    );
  }

  if (findings.length > 0) {
    lines.push(`\n${findings.length} site(s) to migrate by hand:`, ...formatFindings(findings));
  }

  if (lines.length === 0) {
    lines.push("Nothing to migrate.");
  }

  return lines.join("\n");
}

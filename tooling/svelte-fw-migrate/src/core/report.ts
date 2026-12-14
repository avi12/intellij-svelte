import path from "node:path";

import { lineOf, type Unit } from "#migrate/core/unit.js";

/** A site the codemod could not migrate, and what to do by hand */
export interface Finding {
  /** Relative to the app, with forward slashes */
  readonly file: string;
  readonly line: number;
  readonly what: string;
  readonly fix: string;
}

/**
 * A path relative to the app folder, with forward slashes
 * @example
 * const shown = relativePath({ appDirectory: "/app", file: "/app/entrypoints/a.ts" });
 * console.log(shown); // "entrypoints/a.ts"
 */
export function relativePath({ appDirectory, file }: { appDirectory: string; file: string }) {
  return path.relative(appDirectory, file).replaceAll("\\", "/");
}

/** Collects the findings of one run */
export class Report {
  readonly findings: Finding[] = [];
  readonly #appDirectory: string;

  /**
   * Starts an empty report for an app
   * @example
   * const report = new Report("/app");
   * console.log(report.findings.length); // 0
   */
  constructor(appDirectory: string) {
    this.#appDirectory = appDirectory;
  }

  /**
   * Records a site in a source unit
   * @example
   * report.add({ unit, offset: node.start, what: "shortcut is not a literal", fix: "write it as \"Ctrl+Alt+C\"" });
   * console.log(report.findings.length);
   */
  add({ unit, offset, what, fix }: { unit: Unit; offset: number; what: string; fix: string }) {
    this.addAt({
      file: unit.file,
      line: lineOf({
        text: unit.text,
        offset
      }),
      what,
      fix
    });
  }

  /**
   * Records a site by file and line
   * @example
   * report.addAt({ file: "/app/package.json", line: 1, what: "unreadable", fix: "fix the JSON" });
   * console.log(report.findings.length);
   */
  addAt({ file, line, what, fix }: { file: string; line: number; what: string; fix: string }) {
    this.findings.push({
      file: relativePath({
        appDirectory: this.#appDirectory,
        file
      }),
      line,
      what,
      fix
    });
  }
}

/**
 * One line per finding: `file:line  what  how to fix`
 * @example
 * const lines = formatFindings(report.findings);
 * console.log(lines.join("\n"));
 */
export function formatFindings(findings: readonly Finding[]) {
  return findings.map(({ file, line, what, fix }) => `${file}:${line}  ${what}  ${fix}`);
}

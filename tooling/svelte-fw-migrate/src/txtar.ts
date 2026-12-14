import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/** A txtar file header: `-- path --` on a line of its own */
const HEADER = /^-- (?<name>.+) --$/u;

/**
 * Writes the files of a txtar archive (a comment, then `-- path --` sections) into a folder; the tests' fixtures
 * live in this form so no linter, type check or plugin discovery reads them as code
 * @example
 * const folder = mkdtempSync(path.join(tmpdir(), "app-"));
 * extractTxtar({ archive: "fixtures/plugin.input.txtar", directory: folder });
 */
export function extractTxtar({ archive, directory }: { archive: string; directory: string }) {
  let current:
    | {
        name: string;
        lines: string[];
      }
    | undefined;
  const files: {
    name: string;
    lines: string[];
  }[] = [];
  for (const line of readFileSync(archive, "utf8").replaceAll("\r\n", "\n").split("\n")) {
    const name = HEADER.exec(line)?.groups?.["name"];
    if (name !== undefined) {
      current = {
        name,
        lines: []
      };
      files.push(current);
      continue;
    }

    current?.lines.push(line);
  }
  for (const { name, lines } of files) {
    const file = path.join(directory, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, lines.join("\n"));
  }
}

/**
 * Reads a folder back into txtar form, files sorted by path, for comparing with an expected archive
 * @example
 * const text = packTxtar(folder);
 * console.log(text);
 */
export function packTxtar(directory: string) {
  const names = readdirSync(directory, {
    recursive: true,
    withFileTypes: true
  })
    .filter(entry => entry.isFile())
    .map(entry => path.relative(directory, path.join(entry.parentPath, entry.name)).replaceAll("\\", "/"))
    .toSorted();
  return names.map(name => `-- ${name} --\n${readFileSync(path.join(directory, name), "utf8")}`).join("\n");
}

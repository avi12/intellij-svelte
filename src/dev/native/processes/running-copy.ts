import { copyFileSync, mkdirSync } from "node:fs";
import path from "node:path";

let copyCount = 0;

/** Where the programs of a build folder run from. */
export function copiesFolder(binary: string) {
  return path.join(path.dirname(binary), "..", "dev-run");
}

/**
 * Copies a program to where it runs from, so cargo can write a new build over the binary.
 *
 * @returns The copy's path.
 * @example
 *   const copy = runningCopy(binary);
 */
export function runningCopy(binary: string) {
  const folder = copiesFolder(binary);
  mkdirSync(folder, { recursive: true });
  copyCount += 1;
  const copy = path.join(folder, `${process.pid}-${copyCount}-${path.basename(binary)}`);
  copyFileSync(binary, copy);
  return copy;
}

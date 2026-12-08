import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/** Writes a new file, never over one that is there. */
export function create({ root, file, text }: { root: string; file: string; text: string }) {
  const target = path.join(root, file);
  if (existsSync(target)) {
    throw new Error(`${file} exists already: pick another name`);
  }

  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, text);
}

/** One change of a file: the first match of `anchor` becomes `replacement`, which names its groups as `$1`. */
export interface Insertion {
  anchor: RegExp;
  replacement: string;
}

/** Applies insertions to a file, and says which file to look at when its shape is no longer the expected one. */
export function insert({ root, file, insertions }: { root: string; file: string; insertions: Insertion[] }) {
  const target = path.join(root, file);
  const original = readFileSync(target, "utf8");
  let text = original.replaceAll("\r\n", "\n");
  for (const { anchor, replacement } of insertions) {
    if (!anchor.test(text)) {
      throw new Error(`${file} has nothing that matches ${anchor}: update scripts/scaffold to its new shape`);
    }

    text = text.replace(anchor, replacement);
  }

  writeFileSync(target, original.includes("\r\n") ? text.replaceAll("\n", "\r\n") : text);
}

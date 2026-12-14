import path from "node:path";

// Each old form is said once per run, however often the build or `dev` reads its file.
const warned = new Set<string>();

/**
 * Says that a file still uses an old form, once: `entrypoints/greet.action.ts: rename to greet.command.ts`.
 *
 * @example
 * warnRename({ file: "/p/entrypoints/greet.action.ts", to: "greet.command.ts" });
 * warnRename({ file: "/p/entrypoints/greet.command.ts", from: "text", to: "title" });
 * @param options - The file, what to rename in it (`from`, when the file's name is not it) and what to.
 */
export function warnRename({ file, from, to }: { file: string; from?: string; to: string }) {
  const what = from === undefined ? to : `${from} to ${to}`;
  const line = `${path.relative(process.cwd(), file).replaceAll("\\", "/")}: rename ${from === undefined ? "to " : ""}${what}`;
  if (warned.has(line)) {
    return;
  }

  warned.add(line);
  console.warn(line);
}

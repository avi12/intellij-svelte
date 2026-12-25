import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const TSCONFIG = "tsconfig.json";
/** Beside Vite's own cache: made again by every build, and never committed. */
const OVERLAY_FOLDER = path.join("node_modules", ".intellij-svelte");

/** The `tsconfig.json` that applies to a project: its own, or that of the nearest folder above. */
function nearestTsconfig(root: string) {
  let folder = path.resolve(root);
  while (true) {
    const file = path.join(folder, TSCONFIG);
    if (existsSync(file)) {
      return file;
    }

    const parent = path.dirname(folder);
    if (parent === folder) {
      return undefined;
    }

    folder = parent;
  }
}

/**
 * What a build sets so that a class field of TypeScript is the field JavaScript has, as in the development run. Vite
 * takes a `tsconfig.json` that names no `target` for an old one, drops the fields with no value and assigns the others,
 * which calls a setter of a superclass, and none of its options outweighs the file. So the bundler reads TypeScript in
 * its place, with a configuration that extends the project's and says it.
 *
 * @param root - The project folder.
 * @returns Options for a Vite config, none when no `tsconfig.json` applies.
 * @example
 *   const options = standardClassFields("C:/todo");
 */
export function standardClassFields(root: string) {
  const own = nearestTsconfig(root);
  if (own === undefined) {
    return {};
  }

  const folder = path.resolve(root, OVERLAY_FOLDER);
  const overlay = path.join(folder, TSCONFIG);
  mkdirSync(folder, { recursive: true });
  writeFileSync(
    overlay,
    JSON.stringify({
      // Relative: an absolute path of Windows is taken for a package
      extends: path.relative(folder, own).replaceAll("\\", "/"),
      compilerOptions: {
        useDefineForClassFields: true
      }
    })
  );
  return {
    oxc: false as const,
    build: {
      rollupOptions: {
        tsconfig: overlay
      }
    }
  };
}

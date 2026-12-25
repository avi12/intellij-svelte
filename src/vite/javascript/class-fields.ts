import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { transformWithOxc } from "vite";

/** The files Vite's own step reads TypeScript and JSX in. */
const TYPESCRIPT = /\.(?:m?ts|[jt]sx)$/u;
const ANY_FILE = /./u;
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
 * Writes the configuration TypeScript is read with so that a class field is the field JavaScript has, as in the
 * development run. Vite takes a `tsconfig.json` that names no `target` for an old one, drops the fields with no value
 * and assigns the others, which calls a setter of a superclass. This one extends the project's and says it.
 *
 * @param root - The project folder.
 * @returns The file, or nothing when no `tsconfig.json` applies: then Vite reads the fields right.
 * @example
 *   const tsconfig = classFieldsTsconfig("C:/todo");
 */
export function classFieldsTsconfig(root: string) {
  const own = nearestTsconfig(root);
  if (own === undefined) {
    return undefined;
  }

  const folder = path.resolve(root, OVERLAY_FOLDER);
  const overlay = path.join(folder, TSCONFIG);
  const content = JSON.stringify({
    // Relative: an absolute path of Windows is taken for a package
    extends: path.relative(folder, own).replaceAll("\\", "/"),
    compilerOptions: {
      useDefineForClassFields: true
    }
  });
  // Left alone when it says so already: another build of the project may be reading it
  const isWritten = existsSync(overlay) && readFileSync(overlay, "utf8") === content;
  if (!isWritten) {
    mkdirSync(folder, { recursive: true });
    writeFileSync(overlay, content);
  }

  return overlay;
}

/**
 * What a Vite config sets so that TypeScript is read with the configuration of `classFieldsTsconfig`, which none of
 * Vite's options outweighs: its own step reads no file, and the bundler reads TypeScript in its place. A server has no
 * bundler, so there `readTypeScript` does.
 *
 * @param options - The configuration, and whether the config is of a build rather than of a server.
 * @returns Options for a Vite config.
 * @example
 *   const options = standardClassFields({ tsconfig, isBuild: true });
 */
export function standardClassFields({ tsconfig, isBuild }: { tsconfig: string; isBuild: boolean }) {
  if (!isBuild) {
    // Not `false`, which would also take away the helpers that decorators and `using` are written with
    return {
      oxc: {
        exclude: ANY_FILE
      }
    };
  }

  return {
    oxc: false as const,
    build: {
      rollupOptions: {
        tsconfig
      }
    }
  };
}

/**
 * Reads a module of a server as the bundler of a build does.
 *
 * @param options - The module's code, its file and the configuration of `classFieldsTsconfig`.
 * @returns The JavaScript with its source map and warnings, or nothing for a file that is JavaScript already.
 * @example
 *   const read = await readTypeScript({ code: source, filename: "C:/todo/notes.ts", tsconfig });
 */
export async function readTypeScript({
  code,
  filename,
  tsconfig
}: {
  code: string;
  filename: string;
  tsconfig: string;
}) {
  return TYPESCRIPT.test(filename) ? await transformWithOxc(code, filename, { tsconfig }) : undefined;
}

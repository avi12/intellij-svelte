import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { transformWithOxc } from "vite";

const TYPESCRIPT = /\.(?:[cm]?ts|[jt]sx)$/u;
/** The one kind of file that need not be an ES module, so its own text says what it is. */
const COMMONJS_TYPESCRIPT = ".cts";
const TYPESCRIPT_MODULE = "ts";
const JAVASCRIPT_MODULE = "js";
const ANY_FILE = /./u;
/** Beside Vite's own cache: made again when it is missing, and never committed. */
const OVERLAY_FOLDER = path.join("node_modules", ".intellij-svelte");
const DEFINED_FIELDS = {
  useDefineForClassFields: true
};

type TransformOptions = NonNullable<Parameters<typeof transformWithOxc>[2]>;

/** The configuration a module is read with: a file, or its options when no `tsconfig.json` has a say. */
export type SyntaxConfig = NonNullable<TransformOptions["tsconfig"]>;

/** What Vite's `transformWithOxc` gives: named here, as the declaration files cannot name the bundler's own types. */
export type OxcResult = Awaited<ReturnType<typeof transformWithOxc>>;

/**
 * What a Vite config sets so that this plugin reads TypeScript, in a build and in a server alike: Vite's own step reads
 * no file, and the bundler finds no configuration to read one with. Not `oxc: false`, which would also take away the
 * helpers that decorators and `using` are written with.
 */
export const VITE_READS_NO_TYPESCRIPT = {
  oxc: {
    exclude: ANY_FILE
  },
  build: {
    rollupOptions: {
      tsconfig: false as const
    }
  }
};

/**
 * What the bundler takes a module this plugin has read for, whatever its name ends with: JavaScript, so it is not read
 * as TypeScript once more. A `.cts` file stays what its name says, as the bundler refuses an `export` in it otherwise.
 *
 * @param filename - The module's file.
 * @returns The `moduleType` of a transform's result.
 * @example
 *   moduleTypeOf("C:/todo/notes.ts"); // "js"
 */
export function moduleTypeOf(filename: string) {
  return filename.endsWith(COMMONJS_TYPESCRIPT) ? TYPESCRIPT_MODULE : JAVASCRIPT_MODULE;
}

/** Writes the configuration that extends the project's, unless it is there: another build may be reading it. */
function overlayOf({ root, own }: { root: string; own: string }) {
  const folder = path.resolve(root, OVERLAY_FOLDER);
  const overlay = path.join(folder, `tsconfig.${createHash("sha256").update(own).digest("hex")}.json`);
  const content = JSON.stringify({
    // In the form of the system: with forward slashes, an absolute path of Windows is taken for a package
    extends: own,
    compilerOptions: DEFINED_FIELDS
  });
  const isWritten = existsSync(overlay) && readFileSync(overlay, "utf8") === content;
  if (!isWritten) {
    mkdirSync(folder, { recursive: true });
    writeFileSync(overlay, content);
  }

  return overlay;
}

/**
 * The configuration to read a module with so that a class field is the field JavaScript has, as in the development run.
 * Vite takes a `tsconfig.json` that names no `target` for an old one, drops the fields with no value and assigns the
 * others, which calls a setter of a superclass, and none of its options outweighs the file. So the one that applies to
 * the module (the nearest, or one it refers to) is extended by one that says it.
 *
 * @param options - The project folder and the module's file.
 * @returns The `tsconfig` option of Vite's `transformWithOxc`.
 * @example
 *   const tsconfig = await syntaxConfig({ root: "C:/todo", filename: "C:/todo/notes.ts" });
 */
export async function syntaxConfig({ root, filename }: { root: string; filename: string }): Promise<SyntaxConfig> {
  const isTypeScript = TYPESCRIPT.test(filename);
  // Vite knows which configuration applies to a file, and says it only of a file it reads
  const [own] = isTypeScript ? ((await transformWithOxc("", filename)).tsconfigFilePaths ?? []) : [];
  const config: SyntaxConfig =
    own === undefined
      ? {
          compilerOptions: {
            ...DEFINED_FIELDS,
            // JavaScript runs what it imports, used or not
            verbatimModuleSyntax: !isTypeScript
          }
        }
      : overlayOf({
          root,
          own: path.resolve(own)
        });
  return config;
}

/**
 * Reads a TypeScript module into JavaScript.
 *
 * @param options - The module's code, its file, the configuration of `syntaxConfig`, and the source map of the code
 *   when it is not what the file holds.
 * @returns The JavaScript with its source map and warnings, or nothing for a file that is JavaScript already.
 * @example
 *   const read = await readTypeScript({ code: source, filename: "C:/todo/notes.ts", tsconfig });
 */
export async function readTypeScript({
  code,
  filename,
  tsconfig,
  map
}: {
  code: string;
  filename: string;
  tsconfig: SyntaxConfig;
  map?: object | undefined;
}): Promise<OxcResult | undefined> {
  if (!TYPESCRIPT.test(filename)) {
    return undefined;
  }

  const options: TransformOptions = {
    tsconfig,
    // A module that imports and exports nothing is one too, so its helpers are imported rather than required
    ...(!filename.endsWith(COMMONJS_TYPESCRIPT) && {
      sourceType: "module"
    })
  };
  return await transformWithOxc(code, filename, options, map);
}

import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { FRAMEWORK_ROOT, writeProject } from "./project.ts";
import type { Source } from "./sources.ts";

/** The checkers of a plugin's types, by the script each is. */
export const TypeChecker = {
  /** TypeScript 7, which reads the modules. */
  TSRS: "node_modules/tsrs/bin/tsrs",
  /** TypeScript 6 with Svelte's compiler, which reads the components too. */
  SVELTE_CHECK: "node_modules/svelte-check/bin/svelte-check"
} as const;

/** What `intellij-svelte create` gives a new plugin, and JavaScript's own files read for their syntax. */
const TSCONFIG = {
  compilerOptions: {
    target: "ESNext",
    module: "NodeNext",
    moduleResolution: "NodeNext",
    allowImportingTsExtensions: true,
    allowJs: true,
    verbatimModuleSyntax: true,
    noEmit: true,
    strict: true,
    skipLibCheck: true,
    types: ["node", "vite/client"]
  },
  include: ["**/*"]
};
const DIAGNOSTICS = pathToFileURL(path.join(FRAMEWORK_ROOT, "src", "vite", "diagnostics.ts")).href;
const SVELTE_CONFIG = `import { intellijDiagnostics } from ${JSON.stringify(DIAGNOSTICS)};
const diagnostics = intellijDiagnostics();
export default {
  preprocess: [diagnostics.preprocess],
  compilerOptions: { warningFilter: diagnostics.warningFilter }
};
`;
const POLYFILLS = path.join(FRAMEWORK_ROOT, "src", "polyfills").replaceAll("\\", "/");
/** What a plugin gets with the module its config imports: the declarations as `scripts/pack/build.ts` ships them. */
const LANGUAGE = `/// <reference path="${POLYFILLS}/text-files.ambient.d.ts" />
import type {} from "${POLYFILLS}/globals.ts";
`;
const ERROR = /\berror TS\d|\d ERROR "/u;

/**
 * Checks the types of every source.
 *
 * @returns The lines that say what is wrong.
 */
export function checkTypes({
  files,
  checker,
  extra = {}
}: {
  files: readonly Source[];
  checker: (typeof TypeChecker)[keyof typeof TypeChecker];
  /** More files of the project, by their names. */
  extra?: Readonly<Record<string, string>>;
}) {
  const project = writeProject({ files });
  const texts = {
    "tsconfig.json": JSON.stringify(TSCONFIG),
    "svelte.config.js": SVELTE_CONFIG,
    "language.ts": LANGUAGE,
    ...extra
  };
  for (const [name, text] of Object.entries(texts)) {
    writeFileSync(path.join(project.root, name), text);
  }

  try {
    const given = checker === TypeChecker.SVELTE_CHECK ? ["--tsconfig", "./tsconfig.json", "--output", "machine"] : [];
    const { stdout, stderr } = spawnSync(process.execPath, [path.join(FRAMEWORK_ROOT, checker), ...given], {
      cwd: project.root,
      encoding: "utf8"
    });
    return `${stdout}\n${stderr}`.split("\n").filter(line => ERROR.test(line));
  } finally {
    project.remove();
  }
}

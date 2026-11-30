import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import type { Plugin } from "vite";
import { z } from "zod";

const manifestSchema = z.object({ type: z.string().optional() });
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/u;
const RESERVED_NAMES = new Set(["default", "__esModule"]);

/** The `type` of the nearest `package.json`, which says what a `.js` file beside it is. */
function packageType(file: string) {
  let directory = path.dirname(file);
  while (!existsSync(path.join(directory, "package.json"))) {
    const parent = path.dirname(directory);
    if (parent === directory) {
      return undefined;
    }

    directory = parent;
  }

  return manifestSchema.parse(JSON.parse(readFileSync(path.join(directory, "package.json"), "utf8"))).type;
}

function isCommonJsDependency(file: string) {
  const isDependency = file.includes("/node_modules/");
  if (!isDependency) {
    return false;
  }

  return file.endsWith(".cjs") || (file.endsWith(".js") && packageType(file) !== "module");
}

/**
 * Hands the CommonJS files of dependencies to Node to load. Discovery inlines every module (as the bundle does), but
 * its runner evaluates what it inlines as ES modules, which a CommonJS file is not.
 */
export function commonJsDependencies() {
  return {
    name: "intellij-svelte:commonjs-dependencies",
    enforce: "pre",
    load(id) {
      // A dev server marks a dependency's id with a version query, which is not part of the file's path.
      const [file = id] = id.split("?");
      if (!isCommonJsDependency(file)) {
        return null;
      }

      const required: unknown = createRequire(file)(file);
      // `module.exports` may be a function or a class that carries the named exports as its own properties.
      const names = Object.keys(Object(required)).filter(name => IDENTIFIER.test(name) && !RESERVED_NAMES.has(name));
      return [
        'import { createRequire } from "node:module";',
        `const required = createRequire(${JSON.stringify(file)})(${JSON.stringify(file)});`,
        "export default required;",
        ...names.map((name, index) => `const named${index} = required.${name};\nexport { named${index} as ${name} };`)
      ].join("\n");
    }
  } satisfies Plugin;
}

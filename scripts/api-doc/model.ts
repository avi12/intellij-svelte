import { globSync, readFileSync } from "node:fs";
import path from "node:path";

import typescript from "typescript";
import { z } from "zod";

import { BRIDGE_TYPES_ENTRY } from "./sections.ts";

// What the package exports, as the TypeScript compiler reads dist/: the one source of the generator of API.md and of
// the test that holds API.md to it.

const PACKAGE_FILE = "package.json";
const WILDCARD = "/*";
const SVELTE_SPECIFIER = /\.svelte$/u;
const INDEX_DECLARATION = /[/\\]index\.d\.ts$/u;

const packageSchema = z.object({
  name: z.string(),
  exports: z.record(z.string(), z.union([z.string(), z.object({ types: z.string() })]))
});

/** One name one subpath exports. */
export interface PublicExport {
  /** The key of package.json's `exports`. */
  entry: string;
  name: string;
  /** What the name stands for, past every re-export. */
  symbol: typescript.Symbol;
  /** The source of a component, for a name that is one. */
  componentFile?: string;
}

/** The exports of a built package. */
export interface PublicApi {
  packageName: string;
  checker: typescript.TypeChecker;
  exports: readonly PublicExport[];
}

function modulesOf(exported: z.infer<typeof packageSchema>["exports"]) {
  return Object.entries(exported).flatMap(([entry, target]) => {
    if (typeof target === "string") {
      return [];
    }

    if (!entry.endsWith(WILDCARD)) {
      return [
        {
          entry,
          file: path.resolve(target.types)
        }
      ];
    }

    return globSync(target.types.replace("*", "**/*"))
      .filter(file => !INDEX_DECLARATION.test(file))
      .map(file => ({
        entry: BRIDGE_TYPES_ENTRY,
        file: path.resolve(file)
      }));
  });
}

function componentFileOf(symbol: typescript.Symbol) {
  const declaration = symbol.declarations?.[0];
  if (declaration === undefined || !typescript.isExportSpecifier(declaration)) {
    return undefined;
  }

  const specifier = declaration.parent.parent.moduleSpecifier;
  if (specifier === undefined || !typescript.isStringLiteral(specifier) || !SVELTE_SPECIFIER.test(specifier.text)) {
    return undefined;
  }

  return path.join(path.dirname(declaration.getSourceFile().fileName), specifier.text);
}

/**
 * Reads every export of every subpath of package.json from the built declarations.
 *
 * @example
 * const { exports } = readPublicApi();
 * console.log(exports.map(({ entry, name }) => `${entry} ${name}`));
 *
 * @returns The exports, each once per subpath that has it.
 * @throws {Error} When dist/ lacks a declaration file; `bun run build` writes them.
 */
export function readPublicApi() {
  const { name: packageName, exports: exported } = packageSchema.parse(JSON.parse(readFileSync(PACKAGE_FILE, "utf8")));
  const modules = modulesOf(exported);
  const program = typescript.createProgram(
    modules.map(({ file }) => file),
    {
      module: typescript.ModuleKind.NodeNext,
      moduleResolution: typescript.ModuleResolutionKind.NodeNext,
      target: typescript.ScriptTarget.ESNext,
      strict: true,
      skipLibCheck: true
    }
  );
  const checker = program.getTypeChecker();
  const seen = new Set<string>();
  const found = modules.flatMap(({ entry, file }) => {
    const source = program.getSourceFile(file);
    const module = source && checker.getSymbolAtLocation(source);
    if (module === undefined) {
      throw new Error(`${file} is missing or exports nothing: run bun run build`);
    }

    return checker.getExportsOfModule(module).flatMap(exportSymbol => {
      const name = exportSymbol.getName();
      const key = `${entry} ${name}`;
      if (seen.has(key)) {
        return [];
      }

      seen.add(key);
      const isAlias = (exportSymbol.flags & typescript.SymbolFlags.Alias) !== 0;
      const componentFile = componentFileOf(exportSymbol);
      return [
        {
          entry,
          name,
          symbol: isAlias ? checker.getAliasedSymbol(exportSymbol) : exportSymbol,
          ...(componentFile === undefined ? {} : { componentFile })
        }
      ];
    });
  });
  const api: PublicApi = {
    packageName,
    checker,
    exports: found
  };
  return api;
}

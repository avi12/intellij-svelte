// Reads which classes of the Kotlin host the build names in plugin.xml, and what those classes extend, from the
// sources of both: a class added to a kind is found without anyone listing it.
import { globSync, readFileSync } from "node:fs";

import { REPOSITORY, withoutComments } from "./host-sources.ts";
import type { KotlinFile } from "./host-sources.ts";

/** What names classes of the host for plugin.xml: every entrypoint kind, the grammars, and the development opener. */
const NAMING_MODULES = ["src/pipeline/kinds/**/*.ts", "src/shims/grammar.ts", "src/pipeline/host/host-contract.ts"];
const HOST_EXTENSION = "HostExtension";

/** A class or object of the host at the top level of its file. */
export interface HostClass {
  /** The package below the host's own, as `hostClass` takes it (`run.before`). */
  readonly packageName: string;
  readonly simpleName: string;

  /** The simple names of what it extends and implements. */
  readonly supertypes: readonly string[];
}

/** The full name of a class as a kind gives it to `hostClass`. */
export function nameOf({ packageName, simpleName }: HostClass) {
  return `${packageName}.${simpleName}`;
}

const PARENTHESES = String.raw`\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)`;
// Up to the body, or to the blank line after a class that has none
const DECLARATION = new RegExp(
  String.raw`^(?:(?:public|internal|private|abstract|open|sealed|data|final) )*(?:class|object) (?<simpleName>\w+)(?<head>(?:[^{(\n]|${PARENTHESES}|\n(?!\n))*)`,
  "gmu"
);

function supertypesOf(head: string) {
  const bare = head.replaceAll(new RegExp(PARENTHESES, "gu"), "").replaceAll(/<[^:]*>/gu, "");
  const [, supertypes = ""] = bare.split(":");
  return supertypes.split(",").flatMap(supertype => /\w+/u.exec(supertype)?.[0] ?? []);
}

/** The package of a Kotlin file below the host's own; empty for one that is not the host's. */
export function packageOf(kotlin: string) {
  const { packageName = "" } =
    /^package com\.avi12\.intellijsvelte\.(?<packageName>\S+)/mu.exec(kotlin)?.groups ?? {};
  return packageName;
}

/** The top-level classes a Kotlin file of the host declares. */
export function hostClassesIn(kotlin: string) {
  const packageName = packageOf(kotlin);
  const declared = packageName === "" ? [] : [...kotlin.matchAll(DECLARATION)];
  return declared.map(({ groups: { simpleName = "", head = "" } = {} }) => {
    const found: HostClass = {
      packageName,
      simpleName,
      supertypes: supertypesOf(head)
    };
    return found;
  });
}

/** Every top-level class of the host, in whatever source folder a build picks it from (`main`, `json`, `mcp`). */
export function hostClassesOf(sources: readonly KotlinFile[]) {
  return sources.flatMap(({ kotlin }) => hostClassesIn(kotlin));
}

/** Whether a class is a `HostExtension`, itself or through a class of the host it extends. */
export function isHostExtension({ named, classes }: { named: HostClass; classes: readonly HostClass[] }) {
  const supertypes = new Set(named.supertypes);
  // A Set goes on to what is added to it on the way, so this climbs to the top
  for (const supertype of supertypes) {
    for (const above of classes.filter(({ simpleName }) => simpleName === supertype)) {
      for (const name of above.supertypes) {
        supertypes.add(name);
      }
    }
  }

  return supertypes.has(HOST_EXTENSION);
}

/** What one module asks of `hostClass`: each argument, with `*` for a part that is known only as the build runs. */
function argumentsOf(source: string) {
  const constants = new Map(
    [...source.matchAll(/^const (?<name>\w+) = "(?<value>[^"]*)"/gmu)].map(
      ({ groups: { name = "", value = "" } = {} }) => [name, value]
    )
  );
  return [
    ...source.matchAll(/(?<!function )\bhostClass\(\s*(?:(?<quote>["`])(?<argument>[^"`]*)\k<quote>)?/gu)
  ].map(({ groups: { argument } = {} }) =>
    argument?.replaceAll(/\$\{(?<name>\w+)\}/gu, (_whole, name: string) => constants.get(name) ?? "*")
  );
}

/** One module of the build that names classes of the host. */
interface NamingModule {
  readonly file: string;

  /** The classes it names that can stand in plugin.xml: those that extend something. */
  readonly classes: readonly HostClass[];

  /** What it gives `hostClass` that is neither a class nor a package of the host. */
  readonly unknown: readonly string[];
}

/**
 * The classes of the host each module of the build names. One names a class whole
 * (`hostClass("hover.HostDocumentationTargetProvider")`), or its package there and the class beside it (a class the
 * build writes a subclass of), so a class counts when the module names its package and says its name anywhere.
 */
export function readNamingModules(classes: readonly HostClass[]) {
  const packages = [...new Set(classes.map(one => one.packageName))];
  const byName = new Map(classes.map(one => [nameOf(one), one]));

  function packagesOf(argument: string) {
    const known = byName.get(argument)?.packageName;
    const pattern = new RegExp(
      String.raw`^${argument.replace(/\.\*$/u, "").replaceAll(".", String.raw`\.`).replaceAll("*", String.raw`\w+`)}$`,
      "u"
    );
    return known === undefined ? packages.filter(name => pattern.test(name)) : [known];
  }

  return NAMING_MODULES.flatMap(pattern => globSync(pattern, { cwd: REPOSITORY }))
    .map(file => file.replaceAll("\\", "/"))
    .filter(file => !file.endsWith(".test.ts") && !file.includes("fixtures"))
    .map(file => ({
      file,
      // The kinds' types and an import name no class
      source: withoutComments(readFileSync(new URL(file, REPOSITORY), "utf8"))
    }))
    .filter(({ source }) => source.includes("hostClass("))
    .map(({ file, source }) => {
      const named = argumentsOf(source).map((argument = "an argument that is not a literal") => ({
        argument,
        packages: packagesOf(argument)
      }));
      const ownPackages = new Set(named.flatMap(one => one.packages));
      const words = new Set(source.match(/\b[A-Z]\w+/gu));
      const module: NamingModule = {
        file,
        classes: classes.filter(
          ({ packageName, simpleName, supertypes }) =>
            supertypes.length > 0 && ownPackages.has(packageName) && words.has(simpleName)
        ),
        unknown: named.filter(one => one.packages.length === 0).map(({ argument }) => argument)
      };
      return module;
    });
}

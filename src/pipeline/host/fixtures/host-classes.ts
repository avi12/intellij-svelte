// Reads which classes of the Kotlin host the entrypoint kinds name in plugin.xml, and what those classes extend, from
// the sources of both: a class added to a kind is found without anyone listing it.
import { globSync, readFileSync } from "node:fs";

const REPOSITORY = new URL("../../../../", import.meta.url);
const KINDS_FOLDER = new URL("src/pipeline/kinds/", REPOSITORY);
const HOST_SOURCES = new URL("host/src/", REPOSITORY);
const MARK = "DumbAware";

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

/** The top-level classes a Kotlin file of the host declares. */
export function hostClassesIn(kotlin: string) {
  const { packageName = "" } =
    /^package com\.avi12\.intellijsvelte\.(?<packageName>\S+)/mu.exec(kotlin)?.groups ?? {};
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
export function readHostClasses() {
  return globSync("**/*.kt", { cwd: HOST_SOURCES })
    .map(file => file.replaceAll("\\", "/"))
    .filter(file => !file.startsWith("test/"))
    .flatMap(file => hostClassesIn(readFileSync(new URL(file, HOST_SOURCES), "utf8").replaceAll("\r\n", "\n")));
}

/** Whether a class carries the platform's `DumbAware` mark, itself or through a class of the host it extends. */
export function isDumbAware({ named, classes }: { named: HostClass; classes: readonly HostClass[] }) {
  const supertypes = new Set(named.supertypes);
  // A Set goes on to what is added to it on the way, so this climbs to the top
  for (const supertype of supertypes) {
    for (const above of classes.filter(({ simpleName }) => simpleName === supertype)) {
      for (const name of above.supertypes) {
        supertypes.add(name);
      }
    }
  }

  return supertypes.has(MARK);
}

// A whole line of one: a glob in a string holds `/*` and `*/` too
const COMMENT_LINE = /^\s*(?:\/\/|\/?\*).*$/gmu;

/** What one module of the kinds asks of `hostClass`: each argument, or undefined for one that is not a literal. */
function argumentsOf(source: string) {
  const constants = new Map(
    [...source.matchAll(/^const (?<name>\w+) = "(?<value>[^"]*)"/gmu)].map(
      ({ groups: { name = "", value = "" } = {} }) => [name, value]
    )
  );
  return [...source.matchAll(/(?<!function )\bhostClass\(\s*(?:["`](?<argument>[^"`]*)["`])?/gu)].map(({ groups: { argument } = {} }) =>
    argument?.replaceAll(/\$\{(?<name>\w+)\}/gu, (_whole, name: string) => constants.get(name) ?? "*")
  );
}

/** One module of the kinds that names classes of the host. */
interface KindModule {
  readonly file: string;

  /** The classes it names that can stand in plugin.xml: those that extend something. */
  readonly classes: readonly HostClass[];

  /** What it gives `hostClass` that is neither a class nor a package of the host. */
  readonly unknown: readonly string[];
}

/**
 * The classes of the host each module under `src/pipeline/kinds` names. A kind names a class whole
 * (`hostClass("hover.HostDocumentationTargetProvider")`), or its package there and the class beside it (a class the
 * build writes a subclass of), so a class counts when the module names its package and says its name anywhere.
 */
export function readKindModules(classes: readonly HostClass[]) {
  const packages = new Set(classes.map(one => one.packageName));
  const byName = new Map(classes.map(one => [nameOf(one), one]));
  return globSync("**/*.ts", { cwd: KINDS_FOLDER })
    .map(file => file.replaceAll("\\", "/"))
    .filter(file => !file.endsWith(".test.ts") && !file.includes("fixtures"))
    .map(file => ({
      file,
      source: readFileSync(new URL(file, KINDS_FOLDER), "utf8").replaceAll(COMMENT_LINE, "")
    }))
    .filter(({ source }) => source.includes("hostClass("))
    .map(({ file, source }) => {
      const named = argumentsOf(source).map((argument = "an argument that is not a literal") => ({
        argument,
        packageName: byName.get(argument)?.packageName ?? argument.replace(/\.\*$/u, "")
      }));
      const ownPackages = new Set(named.map(({ packageName }) => packageName));
      const words = new Set(source.match(/\b[A-Z]\w+/gu));
      const module: KindModule = {
        file,
        classes: classes.filter(
          ({ packageName, simpleName, supertypes }) =>
            supertypes.length > 0 && ownPackages.has(packageName) && words.has(simpleName)
        ),
        unknown: named.filter(({ packageName }) => !packages.has(packageName)).map(({ argument }) => argument)
      };
      return module;
    });
}

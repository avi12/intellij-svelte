// The `java/` folder of a project: its `.java` and `.kt` files compile into the plugin with no config, and its
// `plugin.xml` registers their classes, written as the IntelliJ Platform SDK writes it.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { childrenOf } from "#src/pipeline/descriptor/descriptor-spans.js";

import { type JavaConfig, javaSchema, SOURCE_FILE } from "./config.ts";

/** The folder `java.sources` names when the config does not. */
const JAVA_FOLDER = "java";
const FRAGMENT_FILE = "plugin.xml";
const COMMENT = /<!--[\s\S]*?-->/gu;
const PROLOG = /<\?[\s\S]*?\?>/gu;

/** The elements of `plugin.xml` the file may hold: those that name a class. */
const CONTAINERS: ReadonlySet<string> = new Set([
  "extensions",
  "extensionPoints",
  "actions",
  "applicationListeners",
  "projectListeners"
]);

/**
 * The `java` block as the build uses it: a `java/` folder with sources counts without being named.
 *
 * @example
 * const java = resolveJava({ root: ".", java: config.java });
 *
 * @param options - The project folder and the config's `java`.
 * @returns The block, with `sources` filled in when the folder holds any; undefined when there is nothing.
 */
export function resolveJava({ root, java }: { root: string; java: JavaConfig | undefined }) {
  const folder = path.join(root, JAVA_FOLDER);
  const isImplied =
    java?.sources === undefined &&
    existsSync(folder) &&
    readdirSync(folder, {
      recursive: true,
      encoding: "utf8"
    }).some(file => SOURCE_FILE.test(file));
  if (!isImplied) {
    return java;
  }

  return {
    ...(java ?? javaSchema.parse({})),
    sources: JAVA_FOLDER
  };
}

/**
 * Reads `java/plugin.xml` (or `<java.sources>/plugin.xml`): the elements of it that go into the plugin's descriptor.
 *
 * @example
 * const elements = readDescriptorElements({ root: ".", java });
 *
 * @param options - The project folder and the resolved `java` block.
 * @returns The text of each element; empty when there is no such file.
 * @throws {Error} When the file holds something it may not, naming where that belongs.
 */
export function readDescriptorElements({ root, java }: { root: string; java: JavaConfig | undefined }) {
  const file = path.join(root, java?.sources ?? JAVA_FOLDER, FRAGMENT_FILE);
  if (!existsSync(file)) {
    return [];
  }

  const text = readFileSync(file, "utf8").replaceAll(COMMENT, "").replaceAll(PROLOG, "");
  const [rootElement] = childrenOf({
    text,
    from: 0,
    to: text.length
  });
  if (rootElement?.name !== "idea-plugin") {
    throw new Error(`${file}: wrap the elements in <idea-plugin>...</idea-plugin>, as plugin.xml does`);
  }

  return childrenOf({
    text,
    from: rootElement.bodyStart,
    to: rootElement.bodyEnd
  }).map(element => {
    if (!CONTAINERS.has(element.name)) {
      const home = element.name === "depends" ? "declarative.depends" : "manifest or declarative";
      throw new Error(
        `${file}: <${element.name}> does not go here, set it in ${home} of intellij-svelte.config.ts. ` +
          `This file holds ${[...CONTAINERS].map(name => `<${name}>`).join(", ")}`
      );
    }

    return text.slice(element.start, element.end);
  });
}

// The Java side of a development run: what `java/plugin.xml` says is registered by the host, never by the jar, so an
// edit of the file or of a class it names applies to the running IDE (`host/.../dev/register/UserCode.kt`).

import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { OPTIONAL_DESCRIPTOR, USER_CLASSPATH_FILE } from "#src/pipeline/host/host-contract.js";

import type { DescriptorFacts } from "./dev-contributions.ts";
import { splitForDevelopment } from "./dev-descriptor.ts";

/** What a development run needs to know about the plugin's own Java code. */
export interface UserCode {
  /** The elements of `java/plugin.xml`. */
  readonly elements: readonly string[];
  readonly pluginId: string;
  readonly hostDirectory: string;
  /** The ids of `declarative.depends`. */
  readonly dependencies: readonly string[];
}

/** Changes whenever the code does: the built jars are named by their content. */
function stampOf(hostDirectory: string) {
  const list = path.join(hostDirectory, USER_CLASSPATH_FILE);
  const text = existsSync(list) ? readFileSync(list, "utf8") : "";
  return createHash("sha256").update(text).digest("hex");
}

/**
 * The elements of `java/plugin.xml` as contributions the host registers, each stamped with the code it names.
 *
 * @example
 * const contributions = userContributions({ userCode, facts });
 *
 * @param options - The plugin's Java code, and what the IDE says about the points and topics it names.
 * @returns One contribution per element; none is left to the jar.
 */
export function userContributions({ userCode, facts }: { userCode: UserCode; facts: DescriptorFacts }) {
  const { elements, pluginId, hostDirectory } = userCode;
  if (elements.length === 0) {
    return [];
  }

  const userStamp = stampOf(hostDirectory);
  const { contributions } = splitForDevelopment({
    pluginXml: `<idea-plugin>\n<id>${pluginId}</id>\n${elements.join("\n")}\n</idea-plugin>\n`,
    facts
  });
  return contributions.map(contribution => ({
    ...contribution,
    isStatic: false,
    userStamp
  }));
}

/**
 * Makes each required dependency on a plugin optional, so the plugin loads into a running IDE that does not have it
 * yet: the host then loads it (`host/.../dev/register/UserCode.kt`).
 *
 * @example
 * const jarXml = withOptionalPlugins({ pluginXml, plugins: ["Pythonid"] });
 *
 * @param options - The jar's descriptor and the ids of `declarative.depends`.
 * @returns The descriptor.
 */
export function withOptionalPlugins({ pluginXml, plugins }: { pluginXml: string; plugins: readonly string[] }) {
  let text = pluginXml;
  for (const id of plugins.filter(plugin => !plugin.startsWith("com.intellij.modules."))) {
    text = text.replace(
      `<depends>${id}</depends>`,
      `<depends optional="true" config-file="${OPTIONAL_DESCRIPTOR}">${id}</depends>`
    );
  }
  return text;
}

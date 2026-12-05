import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

import { USER_CODE_FOLDER, UserCodeEntry } from "#src/pipeline/host/host-contract.js";

import type { JavaConfig } from "./config.ts";

const SOURCE_FILE = /\.(?:java|kt)$/u;

function copySources({ from, to }: { from: string; to: string }) {
  const isFolder = existsSync(from) && statSync(from).isDirectory();
  if (!isFolder) {
    throw new Error(`java.sources: there is no folder ${from}. It is relative to the project folder.`);
  }

  const files = readdirSync(from, {
    recursive: true,
    encoding: "utf8"
  }).filter(file => SOURCE_FILE.test(file));
  if (files.length === 0) {
    throw new Error(`java.sources: ${from} has no .java or .kt file. Add one, or remove the key.`);
  }

  for (const file of files) {
    cpSync(path.join(from, file), path.join(to, file), { recursive: true });
  }
}

function copyJars({ root, jars, to }: { root: string; jars: readonly string[]; to: string }) {
  const names = new Set<string>();
  mkdirSync(to, { recursive: true });
  for (const jar of jars) {
    const from = path.resolve(root, jar);
    if (!existsSync(from)) {
      throw new Error(`java.jars: there is no file "${jar}". Paths are relative to the project folder.`);
    }

    const name = path.basename(from);
    if (names.has(name)) {
      throw new Error(`java.jars: two jars are named ${name}. Rename one: they share a folder in the plugin.`);
    }

    names.add(name);
    cpSync(from, path.join(to, name));
  }
}

/**
 * Copies the plugin's own Java and Kotlin code into the host project, where its Gradle build reads it.
 *
 * @example
 * writeUserCode({ root: ".", hostDirectory: ".intellij-svelte/host", java });
 *
 * @param options - The project folder, the host project and the checked `java` block.
 */
export function writeUserCode({
  root,
  hostDirectory,
  java
}: {
  root: string;
  hostDirectory: string;
  java: JavaConfig;
}) {
  const folder = path.join(hostDirectory, USER_CODE_FOLDER);
  mkdirSync(folder, { recursive: true });
  const lists = {
    [UserCodeEntry.DEPENDENCIES]: java.dependencies,
    [UserCodeEntry.REPOSITORIES]: java.repositories
  };
  for (const [file, lines] of Object.entries(lists)) {
    writeFileSync(path.join(folder, file), lines.map(line => `${line}\n`).join(""));
  }

  if (java.jars.length > 0) {
    copyJars({
      root,
      jars: java.jars,
      to: path.join(folder, UserCodeEntry.JARS)
    });
  }

  if (java.sources !== undefined) {
    copySources({
      from: path.resolve(root, java.sources),
      to: path.join(folder, UserCodeEntry.SOURCES)
    });
  }
}

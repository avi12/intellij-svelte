import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

import { writeTypings } from "#src/bridge/generate/project-types.js";
import { IDE_HOME_VARIABLE, loadModel } from "#src/metadata/loader.js";
import { modelSchema } from "#src/metadata/model.js";
import {
  PLUGIN_DEPENDENCIES_PROPERTY,
  USER_CLASSPATH_FILE,
  USER_CODE_FAILURE,
  USER_CODE_FOLDER,
  USER_OUTPUT_FOLDER,
  UserOutput
} from "#src/pipeline/host/host-contract.js";
import { copyHostTemplate, DUMPER_PROJECT, GradleTask, runGradle } from "#src/pipeline/host/host-project.js";

import { hasUserCode, type JavaConfig, javaSchema } from "./config.ts";
import { writeUserCode } from "./host-files.ts";

/** Where in the build folder the typings of the plugin's own Java code go. */
const TYPINGS_FOLDER = "java";

function stampOf({
  hostDirectory,
  ideHome,
  plugins
}: {
  hostDirectory: string;
  ideHome: string;
  plugins: readonly string[];
}) {
  const folder = path.join(hostDirectory, USER_CODE_FOLDER);
  const hash = createHash("sha256").update(ideHome).update(plugins.join(","));
  const files = readdirSync(folder, {
    recursive: true,
    encoding: "utf8"
  }).toSorted();
  for (const file of files) {
    const full = path.join(folder, file);
    if (statSync(full).isFile()) {
      hash.update(file).update(readFileSync(full));
    }
  }

  return hash.digest("hex");
}

async function writeUserTypings({ typings, output, ideHome }: { typings: string; output: string; ideHome: string }) {
  const dump = path.resolve(output, UserOutput.MODEL);
  await runGradle({
    hostDirectory: DUMPER_PROJECT,
    task: GradleTask.RUN,
    ideHome,
    properties: {
      jars: path.resolve(output, UserOutput.TYPED_JARS).replaceAll(path.sep, "/"),
      out: dump.replaceAll(path.sep, "/")
    }
  });
  const user = modelSchema.parse(JSON.parse(readFileSync(dump, "utf8")));
  const ide = await loadModel({ ideHome });
  writeTypings({
    model: {
      ...ide,
      types: [...ide.types, ...user.types]
    },
    classes: user.types.map(type => type.name),
    folder: typings,
    // The classes change while `dev` runs, and the running modules must not hold their old signatures
    isOverloadPinned: false
  });
}

async function compile({
  typings,
  hostDirectory,
  plugins,
  isTyped
}: {
  typings: string;
  hostDirectory: string;
  plugins: readonly string[];
  /** Whether there are classes of the plugin's own to write typings for. */
  isTyped: boolean;
}) {
  const ideHome = process.env[IDE_HOME_VARIABLE];
  if (ideHome === undefined) {
    throw new Error(`java: compiling needs an IDE: pass --ide <IDE folder> or set ${IDE_HOME_VARIABLE}`);
  }

  const output = path.join(hostDirectory, USER_OUTPUT_FOLDER);
  const stampFile = path.join(output, UserOutput.STAMP);
  const stamp = stampOf({
    hostDirectory,
    ideHome,
    plugins
  });
  const isBuilt =
    existsSync(stampFile) &&
    readFileSync(stampFile, "utf8") === stamp &&
    existsSync(path.join(hostDirectory, USER_CLASSPATH_FILE)) &&
    (!isTyped || existsSync(typings));
  if (isBuilt) {
    return;
  }

  rmSync(stampFile, { force: true });
  copyHostTemplate({
    hostDirectory,
    isBuildOnly: true
  });
  await runGradle({
    hostDirectory,
    task: GradleTask.USER_CLASS_PATH,
    ideHome,
    properties: {
      ideHome: ideHome.replaceAll(path.sep, "/"),
      ...(plugins.length > 0 && {
        [PLUGIN_DEPENDENCIES_PROPERTY]: plugins.join(",")
      })
    }
  });

  if (isTyped) {
    await writeUserTypings({
      typings,
      output,
      ideHome
    });
  }

  writeFileSync(stampFile, stamp);
}

/**
 * Puts the plugin's own Java code into the host project, compiles and resolves it, which a running development host
 * picks up at once, and writes its typings into `<outDir>/java`. Nothing compiles when the code is what it was, and
 * a config that declares none drops what an earlier one left. `plugins` are the plugins the code compiles against; a
 * development run with none of its own code still resolves them, so one added while the IDE runs can be loaded.
 *
 * @example
 * await buildUserCode({ root: ".", outDir: ".intellij-svelte", hostDirectory: ".intellij-svelte/host", java });
 *
 * @param options - The project folder, the build folder, the host project and the checked `java` block.
 * @returns A promise that rejects when the code does not compile or a dependency does not resolve.
 */
export async function buildUserCode({
  root,
  outDir,
  hostDirectory,
  java,
  plugins = [],
  isDevelopment = false
}: {
  root: string;
  outDir: string;
  hostDirectory: string;
  java: JavaConfig | undefined;
  plugins?: readonly string[];
  isDevelopment?: boolean;
}) {
  const typings = path.resolve(root, outDir, TYPINGS_FOLDER);
  rmSync(path.join(hostDirectory, USER_CODE_FOLDER), {
    recursive: true,
    force: true
  });

  const isPluginResolved = isDevelopment && plugins.length > 0 && process.env[IDE_HOME_VARIABLE] !== undefined;
  const isTyped = hasUserCode(java);
  if (isTyped || isPluginResolved) {
    writeUserCode({
      root,
      hostDirectory,
      java: java ?? javaSchema.parse({})
    });

    if (!isTyped) {
      rmSync(typings, {
        recursive: true,
        force: true
      });
    }

    try {
      await compile({
        typings,
        hostDirectory,
        plugins,
        isTyped
      });
    } catch (error) {
      // `dev` knows a failure of the developer's own code by this line, and says it in the IDE
      throw new Error(`${USER_CODE_FAILURE}: ${String(error)}`, { cause: error });
    }

    return;
  }

  const left = [
    path.join(hostDirectory, USER_CLASSPATH_FILE),
    path.join(hostDirectory, USER_OUTPUT_FOLDER, UserOutput.STAMP),
    typings
  ];
  for (const file of left) {
    rmSync(file, {
      recursive: true,
      force: true
    });
  }
}

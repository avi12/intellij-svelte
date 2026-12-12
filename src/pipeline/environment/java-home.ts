import { z } from "zod";

import { runStep, toolchain } from "#src/toolchain/addon.js";

/**
 * The major release of the Java installed in a folder, read from its `release` file.
 *
 * @param home - A Java's folder, as `JAVA_HOME` names it.
 * @returns The release (`21`), or `undefined` when the folder holds no Java.
 * @example
 *   javaRelease("C:/Program Files/Java/jdk-21"); // 21
 *   javaRelease("C:/no-java-here"); // undefined
 */
export function javaRelease(home: string) {
  const release = runStep({
    step: toolchain().javaRelease,
    input: home,
    schema: z.number().nullable()
  });
  return release ?? undefined;
}

/**
 * The Java to run Gradle on: the one the IDE ships, whatever `JAVA_HOME` is, so every build of an IDE shares one Gradle
 * daemon (a daemon serves one Java) and a machine with no JDK, or an old one, still builds the plugin.
 *
 * @param options - `ideHome` is the IDE being built against.
 * @returns The folder to set as `JAVA_HOME`, or `undefined` to leave the environment as it is.
 * @example
 *   gradleJavaHome({ ideHome: "C:/WebStorm" }); // "C:/WebStorm/jbr"
 *   gradleJavaHome({ ideHome: undefined }); // undefined
 */
export function gradleJavaHome({ ideHome }: { ideHome: string | undefined }) {
  const folder = runStep({
    step: toolchain().gradleJavaHome,
    input: {
      ideHome
    },
    schema: z.string().nullable()
  });
  return folder ?? undefined;
}

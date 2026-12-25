import { z } from "zod";

import { runStep, toolchain } from "#src/toolchain/addon.js";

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

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

/** The oldest Java that the host's Gradle runs on. */
const OLDEST_GRADLE_JAVA = 17;
const JAVA_VERSION = /^JAVA_VERSION="(\d+)/mu;
/** Where an IDE keeps the Java it ships (JetBrains Runtime): beside its `bin` on Windows and Linux, in the bundle on macOS. */
const BUNDLED_JAVA_FOLDERS = ["jbr", path.join("Contents", "jbr", "Contents", "Home")] as const;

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
  const release = path.join(home, "release");
  if (!existsSync(release)) {
    return undefined;
  }

  const version = Number(JAVA_VERSION.exec(readFileSync(release, "utf8"))?.[1]);
  return Number.isInteger(version) ? version : undefined;
}

/**
 * The Java to run Gradle on: `JAVA_HOME` when Gradle runs on it, else the Java the IDE ships, so a machine with no
 * JDK, or an old one, still builds the plugin.
 *
 * @param options - `javaHome` is the current `JAVA_HOME`; `ideHome` the IDE being built against.
 * @returns The folder to set as `JAVA_HOME`, or `undefined` to leave the environment as it is.
 * @example
 *   gradleJavaHome({ javaHome: "C:/Java/jdk-11", ideHome: "C:/WebStorm" }); // "C:/WebStorm/jbr"
 *   gradleJavaHome({ javaHome: "C:/Java/jdk-21", ideHome: "C:/WebStorm" }); // undefined
 */
export function gradleJavaHome({ javaHome, ideHome }: { javaHome: string | undefined; ideHome: string | undefined }) {
  const isUsable = javaHome !== undefined && (javaRelease(javaHome) ?? 0) >= OLDEST_GRADLE_JAVA;
  if (isUsable || ideHome === undefined) {
    return undefined;
  }

  return BUNDLED_JAVA_FOLDERS.map(folder => path.join(ideHome, folder)).find(
    folder => (javaRelease(folder) ?? 0) >= OLDEST_GRADLE_JAVA
  );
}

import { z } from "zod";

const MOVING_VERSION = /[+[\](),]|-SNAPSHOT$|^latest\./u;
const COORDINATE = /^[\w.-]+:[\w.-]+:[^:\s]+(?::[\w.-]+)?$/u;
const coordinateSchema = z
  .string()
  .regex(COORDINATE, "a dependency is group:artifact:version, like com.google.code.gson:gson:2.13.2")
  .refine(
    value => !MOVING_VERSION.test(value.split(":")[2] ?? ""),
    "pin the version: no +, ranges, latest.* or -SNAPSHOT, so every build packs the same code"
  );

/**
 * `java` in `intellij-svelte.config.ts`: Java and Kotlin code the plugin calls through `intellij-svelte/bridge`.
 *
 * - `dependencies`: Maven coordinates with exact versions.
 * - `jars`: jar files of the project.
 * - `sources`: a folder of the plugin's own `.java` and `.kt` files.
 * - `repositories`: Maven repositories beyond Maven Central.
 */
export const javaSchema = z.strictObject({
  dependencies: z.array(coordinateSchema).readonly().default([]),
  jars: z.array(z.string().endsWith(".jar", "a jar is a .jar file, like lib/acme.jar")).readonly().default([]),
  sources: z.string().min(1).optional(),
  repositories: z.array(z.url()).readonly().default([])
});

/** The `java` block once checked. */
export type JavaConfig = z.infer<typeof javaSchema>;

/** Whether the block names any code at all: one that does not costs a build nothing. */
export function hasUserCode(java: JavaConfig | undefined): java is JavaConfig {
  return java !== undefined && (java.dependencies.length > 0 || java.jars.length > 0 || java.sources !== undefined);
}

import { z } from "zod";

import { IDE_HOME_VARIABLE } from "#src/metadata/loader.js";
import { runStep, toolchain } from "#src/toolchain/addon.js";
import { thisMachine } from "#src/toolchain/machine.js";

import { fetchIde, ideFetchSchema } from "./ide-fetch.ts";

const foundIdeSchema = z.strictObject({
  home: z.string(),
  name: z.string(),
  buildNumber: z.string()
});

const fetchAnswerSchema = z.strictObject({ fetch: ideFetchSchema });

function lookUp<Schema extends z.ZodType>({
  flag,
  canFetch,
  schema
}: {
  flag: string | undefined;
  canFetch: boolean;
  schema: Schema;
}) {
  return runStep({
    step: toolchain().resolveIdeHome,
    input: {
      flag,
      variable: IDE_HOME_VARIABLE,
      machine: thisMachine(),
      arch: process.arch,
      canFetch
    },
    schema
  });
}

/**
 * The IDE a plugin is built against and run in: `--ide`, then the `INTELLIJ_SVELTE_IDE_HOME` and `WEBSTORM_HOME`
 * variables, then the best IDE installed in the usual places, then the one fetched earlier into the IDE cache. Fails
 * naming the flag and the variable.
 *
 * @example
 * const ide = resolveIdeHome({ flag: values.ide });
 * console.log(`Using ${ide.name} at ${ide.home}`);
 *
 * @param options - The `--ide` value.
 */
export function resolveIdeHome({ flag }: { flag?: string | undefined }) {
  return lookUp({
    flag,
    canFetch: false,
    schema: foundIdeSchema
  });
}

/**
 * `resolveIdeHome`, and when no IDE is given or installed, the pinned one downloaded into `~/.intellij-svelte/ides`
 * (or `INTELLIJ_SVELTE_IDE_CACHE`) first, so a build on a CI runner needs no IDE installed. Set
 * `INTELLIJ_SVELTE_IDE_DISCOVERY=off` to skip the installed IDEs.
 *
 * @example
 * const ide = await obtainIdeHome({ flag: values.ide });
 *
 * @param options - The `--ide` value.
 */
export async function obtainIdeHome({ flag }: { flag?: string | undefined }) {
  const answer = lookUp({
    flag,
    canFetch: true,
    schema: foundIdeSchema.or(fetchAnswerSchema)
  });
  if (!("fetch" in answer)) {
    return answer;
  }

  await fetchIde({ ide: answer.fetch });
  return resolveIdeHome({ flag });
}

/** `resolveIdeHome`, or nothing when no IDE can be found: for commands that can go without one. */
export function tryResolveIdeHome(flag?: string) {
  try {
    return resolveIdeHome({ flag });
  } catch {
    return undefined;
  }
}

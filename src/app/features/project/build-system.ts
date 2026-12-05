import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import type { BuildSystemOptions } from "#src/pipeline/kinds/project/build-system.js";
import { buildProjectSchema, BuildSystemMessageType } from "#src/protocol/areas/project/build-system.js";

type Resolvers = Readonly<Record<string, Pick<BuildSystemOptions, "resolve">>>;

async function resolveProject({
  providers,
  provider,
  projectPath
}: {
  providers: Resolvers;
  provider: string;
  projectPath: string;
}) {
  const found = providers[provider];
  if (found === undefined) {
    return { error: `The build system "${provider}" is not part of the running plugin: build it again` };
  }

  try {
    const parsed = buildProjectSchema.safeParse(await found.resolve({ projectPath }));
    return parsed.success
      ? { project: parsed.data }
      : { error: `resolve() of "${provider}" returned an invalid project:\n${z.prettifyError(parsed.error)}` };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * Answers the host's `resolveBuildProject` with a build system entrypoint's project. A failure is answered, not
 * thrown, so the IDE's sync view says why.
 *
 * @example
 * runPlugin({ features: [buildSystemFeature({ notes: buildSystem })] });
 * @param providers - The build system entrypoints, by name.
 * @returns The feature `runPlugin` attaches.
 */
export function buildSystemFeature(providers: Resolvers) {
  return ({ link, connected }: PluginFeatureContext) =>
    link.onMessage(BuildSystemMessageType.RESOLVE_BUILD_PROJECT, async ({ data }) => {
      await connected;
      return resolveProject({
        providers,
        ...data
      });
    });
}

import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { LogColumnOptions } from "#src/pipeline/kinds/project/log-column.js";
import { LogColumnMessageType, logColumnValuesSchema } from "#src/protocol/areas/project/log-column.js";

const answerSchema = z.preprocess(
  value => (Array.isArray(value) ? value.map(cell => cell ?? null) : []),
  logColumnValuesSchema
);

/**
 * Answers the host's `logColumnValues` with a column entrypoint's cells.
 *
 * @example
 * runPlugin({ features: [logColumnFeature({ ticket: column })] });
 * @param providers - The column entrypoints, by name.
 * @returns The feature `runPlugin` attaches.
 */
export function logColumnFeature(providers: Readonly<Record<string, Pick<LogColumnOptions, "values">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "column",
      providers
    });
    return link.onMessage(LogColumnMessageType.LOG_COLUMN_VALUES, async ({ data: { provider, commits } }) => {
      await connected;
      return answer({
        provider,
        schema: answerSchema,
        fallback: [],
        call: ({ values }) => values(commits)
      });
    });
  };
}

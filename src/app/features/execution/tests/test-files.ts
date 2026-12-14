import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { TestFilesOptions } from "#src/pipeline/kinds/execution/tests/test-files.js";
import {
  createdTestAnswerSchema,
  relatedTestFilesSchema,
  TestFilesMessageType
} from "#src/protocol/areas/execution/test-files.js";

/**
 * Answers the host's `relatedTestFiles` with a provider's `findTests` (or `findSubject` for a test) and `createTest`
 * with the test it writes.
 *
 * @example
 * runPlugin({ features: [testFilesFeature({ unit: { findTests: path => [path.replace(".ts", ".test.ts")] } })] });
 * @param providers - The tests providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function testFilesFeature(
  providers: Readonly<Record<string, Pick<TestFilesOptions, "findTests" | "findSubject" | "createTest">>>
) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "tests",
      providers
    });
    const stops = [
      link.onMessage(TestFilesMessageType.RELATED_TEST_FILES, async ({ data: { provider, path, isTest } }) => {
        await connected;
        return answer({
          provider,
          schema: relatedTestFilesSchema,
          fallback: [],
          async call({ findTests, findSubject }) {
            const find = isTest ? findSubject : findTests;
            return (await find?.(path)) ?? [];
          }
        });
      }),
      link.onMessage(TestFilesMessageType.CREATE_TEST, async ({ data: { provider, path } }) => {
        await connected;
        return answer({
          provider,
          schema: createdTestAnswerSchema,
          fallback: null,
          async call({ createTest }) {
            return (await createTest?.({ path })) ?? null;
          }
        });
      })
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  };
}

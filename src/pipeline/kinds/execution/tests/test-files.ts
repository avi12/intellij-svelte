import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import {
  filePatternSchema,
  filePatternsSchema,
  providerEntryModule,
  providerProperties
} from "#src/pipeline/kinds/language/language-kind.js";
import type { MaybePromise, PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";
import type { CreatedTest } from "#src/protocol/areas/execution/test-files.js";

type FindFiles = (path: string) => MaybePromise<readonly string[] | null | undefined>;

type CreateTest = (subject: { path: string }) => MaybePromise<CreatedTest | null | undefined>;

function functionSchema<Run>(example: string) {
  return z.custom<Run>(value => typeof value === "function", `a function, as in ${example}`).optional();
}

const DEFAULT_TEST_PATTERNS = ["*.test.*", "*.spec.*"];

const testFilesOptionsSchema = z
  .object({
    /** The files Navigate > Test works in: the subjects and their tests alike. */
    filePatterns: filePatternsSchema,
    /** Which of those files are tests; Navigate > Test Subject works from these. */
    testPatterns: z.array(filePatternSchema).min(1).default(DEFAULT_TEST_PATTERNS),
    /** The tests of a file: absolute paths, or relative to its folder. */
    findTests: functionSchema<FindFiles>('findTests(path) { return [path.replace(".ts", ".test.ts")] }'),
    /** What a test file tests: absolute paths, or relative to its folder. */
    findSubject: functionSchema<FindFiles>('findSubject(path) { return [path.replace(".test.", ".")] }'),
    /** The test Create New Test writes for a file; the IDE opens it, or only opens it when it exists. */
    createTest: functionSchema<CreateTest>(
      'createTest({ path }) { return { path: path.replace(".ts", ".test.ts"), text: "" } }'
    )
  })
  .refine(
    ({ findTests, findSubject, createTest }) =>
      findTests !== undefined || findSubject !== undefined || createTest !== undefined,
    "give at least one of findTests, findSubject or createTest"
  );

/** The options of a tests entrypoint as it writes them. */
export type TestFilesOptions = z.input<typeof testFilesOptionsSchema>;

interface PlannedTestFiles extends PlannedProvider {
  readonly testPatterns: readonly string[];
  readonly canFindTests: boolean;
  readonly canFindSubject: boolean;
  readonly canCreateTest: boolean;
}

/** The host's test finder (Navigate > Test, Test Subject) and test creator (Create New Test), for any language. */
const TEST_FINDER_CLASS = hostClass("run.tests.HostTestFinder");
const TEST_CREATOR_CLASS = hostClass("run.tests.HostTestCreator");

/** The key of `intellij-svelte.properties` the host reads the tests providers from. */
export const TEST_FILES_PROPERTY = "tests";
const EXPORT_NAME = "tests";
const ANY_LANGUAGE = "";

/**
 * `<name>.tests.ts`: which file tests which, for Navigate > Test and Test Subject (`testFinder`), and the test Create
 * New Test writes (`testCreator`).
 */
export const testFilesKind = {
  kind: "tests",
  pattern: /^(?<name>[\w-]+)\.tests$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: testFilesOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { filePatterns, testPatterns, findTests, findSubject, createTest } = await readOptions();
    return {
      name,
      file,
      filePatterns,
      testPatterns,
      canFindTests: findTests !== undefined,
      canFindSubject: findSubject !== undefined,
      canCreateTest: createTest !== undefined
    };
  },
  pluginXml: planned => ({
    extensions:
      planned.length === 0
        ? []
        : [
            ...element({
              name: "testFinder",
              attributes: {
                implementation: TEST_FINDER_CLASS
              }
            }),
            ...element({
              name: "testCreator",
              attributes: {
                language: ANY_LANGUAGE,
                implementationClass: TEST_CREATOR_CLASS
              }
            })
          ]
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "testFilesFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: TEST_FILES_PROPERTY,
      planned,
      describe: ({ testPatterns, canFindTests, canFindSubject, canCreateTest }) => ({
        testPatterns,
        canFindTests,
        canFindSubject,
        canCreateTest
      })
    })
} satisfies EntrypointKindDefinition<typeof testFilesOptionsSchema, PlannedTestFiles>;

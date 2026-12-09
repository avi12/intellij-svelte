import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass, PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";
import { moduleSpecifier } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";

import { IDE_TESTS_ENV, ideTestsSchema } from "./ide-test-definition.ts";

const EXPORT_NAME = "ideTests";
const FEATURE = "ideTestsFeature";
const REPLACE = "replaceIdeTestsInDevelopment";

/** Starts the app with the project, so the tests run without anything of the plugin being opened. */
const STARTUP_CLASS = hostClass("harness.IdeTestStartupActivity");

interface PlannedIdeTests {
  readonly name: string;
  readonly file: string;
  /** False in a build that is not of `intellij-svelte test`, which carries no tests. */
  readonly isIncluded: boolean;
}

/** `<name>.ide-test.ts`: tests that run in a real IDE under `intellij-svelte test`. */
export const ideTestKind = {
  kind: "ideTest",
  pattern: /^(?<name>[\w-]+)\.ide-test$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: ideTestsSchema,
  plan: ({ entrypoint: { name, file } }) => ({
    name,
    file,
    isIncluded: process.env[IDE_TESTS_ENV] !== undefined
  }),
  pluginXml: planned =>
    planned.some(({ isIncluded }) => isIncluded)
      ? {
          extensions: element({
            name: "postStartupActivity",
            attributes: {
              implementation: STARTUP_CLASS
            }
          })
        }
      : {},
  entryModule(planned) {
    const included = planned.filter(({ isIncluded }) => isIncluded);
    if (included.length === 0) {
      return {};
    }

    return {
      imports: [
        `import { ${FEATURE}, ${REPLACE} } from "${PACKAGE_NAME}";`,
        ...included.map(({ file }, i) => `import { ${EXPORT_NAME} as ideTests${i} } from ${moduleSpecifier(file)};`)
      ],
      features: [
        `${FEATURE}({ ${included.map(({ name }, i) => `${JSON.stringify(name)}: ideTests${i}`).join(", ")} })`
      ],
      hotUpdates: included.map(
        ({ name, file }) =>
          `import.meta.hot?.accept(${moduleSpecifier(file)}, module => ${REPLACE}({ name: ${JSON.stringify(name)}, tests: module?.${EXPORT_NAME} }));`
      )
    };
  }
} satisfies EntrypointKindDefinition<typeof ideTestsSchema, PlannedIdeTests>;

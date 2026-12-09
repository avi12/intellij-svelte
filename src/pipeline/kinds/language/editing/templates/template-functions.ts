import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition, HostFile } from "#src/pipeline/kinds/definition.js";
import { providerEntryModule, providerProperties, runSchema } from "#src/pipeline/kinds/language/language-kind.js";
import type { MaybePromise, PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";
import { kotlinString } from "#src/shims/kotlin.js";

/** What a function is given: what the arguments of the expression read, and the file when there is one. */
export interface TemplateFunctionContext {
  readonly args: readonly string[];
  readonly path?: string;
}

type TemplateFunctionRun = (context: TemplateFunctionContext) => MaybePromise<string | null | undefined>;

const functionSchema = z.strictObject({
  /** What the live template editor shows, such as `kebabCase(String)`. */
  signature: z.string().min(1).optional(),
  run: runSchema<TemplateFunctionRun>()
});

const NAME_MESSAGE = 'a function name is what a template\'s expression calls, such as "kebabCase"';

/** What a template functions entrypoint says: the functions by name. */
const templateFunctionsOptionsSchema = z.strictObject({
  functions: z
    .record(z.string().regex(/^[a-z]\w*$/u, NAME_MESSAGE), functionSchema)
    .refine(functions => Object.keys(functions).length > 0, `functions has at least one entry; ${NAME_MESSAGE}`)
});

/** The options of a template functions entrypoint as it writes them. */
export type TemplateFunctionsOptions = z.input<typeof templateFunctionsOptionsSchema>;

/** The key of `intellij-svelte.properties` the host reads the template functions from. */
export const TEMPLATE_FUNCTIONS_PROPERTY = "templateFunctions";
const EXPORT_NAME = "templateFunctions";
const PACKAGE = hostClass("livetemplates");
const GENERATED_PACKAGE = `${PACKAGE}.generated`;
const GENERATED_FOLDER = `src/main/kotlin/${GENERATED_PACKAGE.replaceAll(".", "/")}`;
const BASE_CLASS = "HostTemplateFunction";

interface PlannedTemplateFunctions extends PlannedProvider {
  readonly functions: readonly {
    name: string;
    signature: string;
  }[];
}

// The platform makes one instance of a class per registration, so each function is a class of its own
function className(name: string) {
  return `TemplateFunction_${name}`;
}

function classSource(name: string) {
  return [
    `package ${GENERATED_PACKAGE}`,
    "",
    `import ${PACKAGE}.${BASE_CLASS}`,
    "",
    `/** Written by the build for the template function ${name}: do not edit. */`,
    `class ${className(name)} : ${BASE_CLASS}(${kotlinString(name)})`,
    ""
  ].join("\n");
}

function namesOf(planned: readonly PlannedTemplateFunctions[]) {
  return planned.flatMap(({ functions }) => functions.map(({ name }) => name));
}

/**
 * `<name>.template-functions.ts`: functions a live template's variables call, as
 * `expression="kebabCase(NAME)"` (`liveTemplateMacro`).
 */
export const templateFunctionsKind = {
  kind: "template-functions",
  pattern: /^(?<name>[\w-]+)\.template-functions$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: templateFunctionsOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { functions } = await readOptions();
    return {
      name,
      file,
      filePatterns: ["*"],
      functions: Object.entries(functions).map(([functionName, { signature }]) => ({
        name: functionName,
        signature: signature ?? `${functionName}()`
      }))
    };
  },
  pluginXml(planned) {
    const names = namesOf(planned);
    const twice = names.find((name, i) => names.indexOf(name) !== i);
    if (twice !== undefined) {
      throw new Error(`two *.template-functions.ts files declare "${twice}": give each function its own name`);
    }

    return {
      extensions: names.flatMap(name =>
        element({
          name: "liveTemplateMacro",
          attributes: {
            implementation: `${GENERATED_PACKAGE}.${className(name)}`
          }
        })
      )
    };
  },
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "templateFunctionsFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: TEMPLATE_FUNCTIONS_PROPERTY,
      planned,
      describe: ({ functions }) => ({ functions })
    }),
  hostFiles(planned) {
    const files: Record<string, HostFile> = {};
    for (const name of namesOf(planned)) {
      files[`${GENERATED_FOLDER}/${className(name)}.kt`] = { content: classSource(name) };
    }

    return files;
  }
} satisfies EntrypointKindDefinition<typeof templateFunctionsOptionsSchema, PlannedTemplateFunctions>;

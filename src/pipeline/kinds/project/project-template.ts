import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass, PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";
import { moduleSpecifier } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKindDefinition, HostFile } from "#src/pipeline/kinds/definition.js";
import { iconHostFiles, planIcon } from "#src/pipeline/kinds/icon-resource.js";
import { kotlinString } from "#src/pipeline/kinds/views/settings.js";

import { TemplateKind, templateSchema } from "./template.ts";

/** The key of `intellij-svelte.properties` the host reads each template's title, description and icon from. */
const PROJECT_TEMPLATES_PROPERTY = "projectTemplates";
const EXPORT_NAME = "projectTemplate";
const FEATURE = "projectTemplatesFeature";
const PACKAGE = hostClass("templates");
const GENERATED_PACKAGE = `${PACKAGE}.generated`;
const GENERATED_FOLDER = `src/main/kotlin/${GENERATED_PACKAGE.replaceAll(".", "/")}`;
const BASE_CLASS = "HostProjectGenerator";

interface PlannedProjectTemplate {
  readonly name: string;
  readonly file: string;
  readonly title: string;
  readonly description: string | undefined;
  readonly icon: string | undefined;
  readonly iconFile: string | undefined;
}

// The class is named by the entrypoint, never by its position: adding or removing a template leaves the others alone.
function className(name: string) {
  return `ProjectTemplate_${name.replaceAll("-", "_")}`;
}

function classSource(name: string) {
  return [
    `package ${GENERATED_PACKAGE}`,
    "",
    `import ${PACKAGE}.${BASE_CLASS}`,
    "",
    `/** Written by the build for the project template ${name}: do not edit. */`,
    `class ${className(name)} : ${BASE_CLASS}(${kotlinString(name)})`,
    ""
  ].join("\n");
}

/**
 * `<name>.projecttemplate.svelte`: a template of the New Project wizard (`directoryProjectGenerator`), whose step is
 * the component and whose files `generate` returns.
 */
export const projectTemplateKind = {
  kind: TemplateKind.PROJECT,
  pattern: /^(?<name>[\w-]+)\.projecttemplate$/u,
  indexFile: "index.svelte",
  exportName: EXPORT_NAME,
  optionsSchema: templateSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { title, description, icon } = await readOptions();
    return {
      name,
      file,
      title,
      description,
      ...planIcon({
        icon,
        name,
        file
      })
    };
  },
  pluginXml: planned => ({
    extensions: planned.flatMap(({ name }) =>
      element({
        name: "directoryProjectGenerator",
        attributes: {
          implementation: `${GENERATED_PACKAGE}.${className(name)}`
        }
      })
    )
  }),
  entryModule: planned =>
    planned.length === 0
      ? {}
      : {
          imports: [
            `import { ${FEATURE} } from "${PACKAGE_NAME}";`,
            ...planned.map(
              ({ file }, i) =>
                `import ProjectTemplate${i}, { ${EXPORT_NAME} as projectTemplate${i} } from ${moduleSpecifier(file)};`
            )
          ],
          features: [
            `${FEATURE}({ ${planned.map(({ name }, i) => `${JSON.stringify(name)}: { component: ProjectTemplate${i}, options: projectTemplate${i} }`).join(", ")} })`
          ]
        },
  hostProperties(planned) {
    const properties: Record<string, string> = {};
    if (planned.length > 0) {
      properties[PROJECT_TEMPLATES_PROPERTY] = JSON.stringify(
        planned.map(({ name, title, description, icon }) => ({
          provider: name,
          title,
          description,
          icon
        }))
      );
    }

    return properties;
  },
  hostFiles(planned) {
    const files: Record<string, HostFile> = Object.assign({}, ...planned.map(iconHostFiles));
    for (const { name } of planned) {
      files[`${GENERATED_FOLDER}/${className(name)}.kt`] = { content: classSource(name) };
    }

    return files;
  }
} satisfies EntrypointKindDefinition<typeof templateSchema, PlannedProjectTemplate>;

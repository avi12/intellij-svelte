import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass, PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";
import { exportOf, moduleSpecifier } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKindDefinition, HostFile } from "#src/pipeline/kinds/definition.js";
import { iconHostFiles, planIcon } from "#src/pipeline/kinds/icon-resource.js";
import { kotlinString } from "#src/shims/kotlin.js";

import { TemplateKind, templateSchema } from "./template.ts";

/** The key of `intellij-svelte.properties` the host reads each template's title, description and icon from. */
const PROJECT_TEMPLATES_PROPERTY = "projectTemplates";
const EXPORT_NAME = "projectTemplate";
const FEATURE = "projectTemplatesFeature";
const PACKAGE = hostClass("templates");
const GENERATED_PACKAGE = `${PACKAGE}.generated`;
const GENERATED_FOLDER = `src/main/kotlin/${GENERATED_PACKAGE.replaceAll(".", "/")}`;
const BASE_CLASS = "HostProjectGenerator";
const MODULE_TYPE_BASE_CLASS = "HostModuleType";

interface PlannedProjectTemplate {
  readonly name: string;
  /** The module type of what the template creates, which the IDE keeps in the project's files. */
  readonly moduleTypeId: string;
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

function moduleTypeClassName(name: string) {
  return `${className(name)}_ModuleType`;
}

function classSource({ name, moduleTypeId }: { name: string; moduleTypeId: string }) {
  return [
    `package ${GENERATED_PACKAGE}`,
    "",
    `import ${PACKAGE}.${MODULE_TYPE_BASE_CLASS}`,
    `import ${PACKAGE}.${BASE_CLASS}`,
    "",
    `/** Written by the build for the project template ${name}: do not edit. */`,
    `class ${className(name)} : ${BASE_CLASS}(${kotlinString(name)})`,
    "",
    `class ${moduleTypeClassName(name)} : ${MODULE_TYPE_BASE_CLASS}(${kotlinString(moduleTypeId)}, ${kotlinString(name)})`,
    ""
  ].join("\n");
}

/**
 * `<name>.project-template.svelte`: a template of the New Project wizard (`directoryProjectGenerator`), whose step is
 * the component and whose files `generate` returns. Small IDEs list it through that generator; IntelliJ IDEA lists the
 * builder of the template's `moduleType`.
 */
export const projectTemplateKind = {
  kind: TemplateKind.PROJECT,
  pattern: /^(?<name>[\w-]+)\.project-template$/u,
  indexFile: "index.svelte",
  exportName: EXPORT_NAME,
  optionsSchema: templateSchema,
  async plan({ entrypoint: { name, file }, config, readOptions }) {
    const { title, description, icon } = await readOptions();
    return {
      name,
      moduleTypeId: `${config.manifest.id}.${name}`,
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
    extensions: planned.flatMap(({ name, moduleTypeId }) => [
      ...element({
        name: "directoryProjectGenerator",
        attributes: {
          implementation: `${GENERATED_PACKAGE}.${className(name)}`
        }
      }),
      ...element({
        name: "moduleType",
        attributes: {
          id: moduleTypeId,
          implementationClass: `${GENERATED_PACKAGE}.${moduleTypeClassName(name)}`
        }
      })
    ])
  }),
  entryModule: planned =>
    planned.length === 0
      ? {}
      : {
          imports: [
            `import { ${FEATURE} } from "${PACKAGE_NAME}";`,
            ...planned.map(
              (one, i) =>
                `import ProjectTemplate${i}, { ${exportOf({
                  planned: one,
                  fallback: EXPORT_NAME
                })} as projectTemplate${i} } from ${moduleSpecifier(one.file)};`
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
    for (const { name, moduleTypeId } of planned) {
      files[`${GENERATED_FOLDER}/${className(name)}.kt`] = {
        content: classSource({
          name,
          moduleTypeId
        })
      };
    }

    return files;
  }
} satisfies EntrypointKindDefinition<typeof templateSchema, PlannedProjectTemplate>;

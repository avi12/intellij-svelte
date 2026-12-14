import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { iconHostFiles, planIcon } from "#src/pipeline/kinds/icon-resource.js";
import { providerEntryModule, providerProperties } from "#src/pipeline/kinds/language/language-kind.js";

import { fileRulesKind } from "./file-rules.ts";
import type { PlannedRules } from "./file-rules.ts";
import { ICON_PROVIDERS_PROPERTY, iconProviderSchema } from "./icon-provider.ts";
import type { PlannedIconProvider } from "./icon-provider.ts";

/** The icon of the files a pattern matches: a field of the IDE's icons or an `.svg`/`.png` file of the project. */
const fileIconSchema = z.string().min(1, 'name an icon: "AllIcons.FileTypes.Text" or a file such as "icons/toy.svg"');

/** What a file icons entrypoint exports: file-name patterns, each mapped to an icon; the first match wins. */
export type FileIconsOptions = Readonly<Record<string, z.input<typeof fileIconSchema>>>;

/** The host's provider of icons for files, which looks the name of the file up in the table. */
export const FILE_ICON_PROVIDER_CLASS = hostClass("cosmetics.HostFileIconProvider");

/** The key of `intellij-svelte.properties` the host reads the file icons from. */
export const FILE_ICONS_PROPERTY = "fileIcons";

const tableKind = fileRulesKind({
  kind: "fileIcons",
  suffix: "file-icons",
  exportName: "icons",
  property: FILE_ICONS_PROPERTY,
  providers: {
    fileIconProvider: FILE_ICON_PROVIDER_CLASS
  },
  ruleSchema: fileIconSchema,
  planRule({ rule, resourceName, file }) {
    const planned = planIcon({
      icon: rule,
      name: resourceName,
      file
    });
    return {
      row: {
        icon: planned.icon
      },
      files: iconHostFiles({
        ...planned,
        file
      })
    };
  }
});

const EXPORT_NAME = "icons";

type IconsExport =
  | {
      readonly isComputed: true;
      readonly provider: z.output<typeof iconProviderSchema>;
    }
  | {
      readonly isComputed: false;
      readonly table: Record<string, string>;
    };

/** The export is a computed provider when it has a `run`, else a table of patterns. */
const optionsSchema = z.unknown().transform((value, context) => {
  const isProvider = typeof value === "object" && value !== null && "run" in value && typeof value.run === "function";
  const parsed = isProvider ? iconProviderSchema.safeParse(value) : tableKind.optionsSchema.safeParse(value);
  if (!parsed.success) {
    for (const { message, path } of parsed.error.issues) {
      context.addIssue({
        code: "custom",
        message,
        path
      });
    }

    return z.NEVER;
  }

  const exported: IconsExport = isProvider
    ? {
        isComputed: true,
        provider: iconProviderSchema.parse(value)
      }
    : {
        isComputed: false,
        table: tableKind.optionsSchema.parse(value)
      };
  return exported;
});

type PlannedIcons = PlannedRules | PlannedIconProvider;

function isTable(planned: PlannedIcons) {
  return "rows" in planned;
}

function isComputed(planned: PlannedIcons) {
  return "filePatterns" in planned;
}

/**
 * `<name>.file-icons.ts`: the icons of files, in the project view, tabs and search. A table of patterns is data the host
 * reads itself; a `defineIconProvider` is asked in Node and painted from a cache.
 */
export const fileIconsKind = {
  kind: tableKind.kind,
  pattern: tableKind.pattern,
  indexFile: tableKind.indexFile,
  exportName: EXPORT_NAME,
  optionsSchema,
  async plan({ entrypoint, config, readOptions }) {
    const options = await readOptions();
    if (!options.isComputed) {
      return tableKind.plan({
        entrypoint,
        config,
        readOptions: () => Promise.resolve(options.table)
      });
    }

    return {
      name: entrypoint.name,
      file: entrypoint.file,
      filePatterns: options.provider.filePatterns
    };
  },
  pluginXml: planned => ({
    extensions:
      planned.length === 0
        ? []
        : element({
            name: "fileIconProvider",
            attributes: {
              implementation: FILE_ICON_PROVIDER_CLASS
            }
          })
  }),
  entryModule: planned =>
    providerEntryModule({
      planned: planned.filter(isComputed),
      exportName: EXPORT_NAME,
      feature: "iconProviderFeature"
    }),
  hostProperties(planned) {
    const properties: Record<string, string> = {};
    Object.assign(
      properties,
      tableKind.hostProperties(planned.filter(isTable)),
      providerProperties({
        key: ICON_PROVIDERS_PROPERTY,
        planned: planned.filter(isComputed)
      })
    );
    return properties;
  },
  hostFiles: planned => tableKind.hostFiles(planned.filter(isTable))
} satisfies EntrypointKindDefinition<typeof optionsSchema, PlannedIcons>;

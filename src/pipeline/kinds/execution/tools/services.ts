import { z } from "zod";

import { HostPlace } from "#src/manifest/files.js";
import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { providerEntryModule } from "#src/pipeline/kinds/language/language-kind.js";
import type { MaybePromise } from "#src/pipeline/kinds/language/language-kind.js";
import type { ServiceItem } from "#src/protocol/areas/execution/services.js";
import { generatedClass, kotlinFile, kotlinString, pascalCase } from "#src/shims/kotlin.js";

type Items = () => MaybePromise<readonly ServiceItem[] | null | undefined>;

type OnOpen = (item: ServiceItem) => MaybePromise<void>;

const servicesOptionsSchema = z.strictObject({
  /** The group's name in the Services tool window. */
  title: z.string().min(1),
  /** The items of the group, asked when it shows and again after `refreshProviders("services")`. */
  items: z.custom<Items>(
    value => typeof value === "function",
    'items is a function: items() { return [{ id: "web", label: "Web server" }] }'
  ),
  /** Runs on a double click or Jump to Source of an item that has no `path`. */
  onOpen: z
    .custom<OnOpen>(value => typeof value === "function", "onOpen is a function: onOpen(item) { ... }")
    .optional()
});

/** The options of a services entrypoint as it writes them. */
export type ServicesOptions = z.input<typeof servicesOptionsSchema>;

const BASE_NAME = "HostServiceViewContributor";
const BASE_CLASS = hostClass(`services.${BASE_NAME}`);

/** The key of `intellij-svelte.properties` the host reads the services groups from. */
export const SERVICES_PROPERTY = "services";
const EXPORT_NAME = "services";

interface PlannedServices {
  readonly name: string;
  readonly file: string;
  readonly title: string;
  readonly canOpen: boolean;
  readonly className: string;
}

// The Services view takes one root group per class, so each entrypoint has a class of its own; what it shows is read
// from the properties, so an edited title applies without a new class
function groupClass({ name, className }: PlannedServices) {
  return kotlinFile({
    name: className,
    imports: [BASE_CLASS],
    declaration: [
      "/** A group of the Services tool window, generated from its `.services` entrypoint; do not edit. */",
      `class ${className} : ${BASE_NAME}(${kotlinString(name)})`
    ]
  });
}

/** `<name>.services.ts`: a group of items in the Services tool window (`serviceViewContributor`). */
export const servicesKind = {
  kind: "services",
  pattern: /^(?<name>[\w-]+)\.services$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: servicesOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { title, onOpen } = await readOptions();
    return {
      name,
      file,
      title,
      canOpen: onOpen !== undefined,
      className: `${pascalCase(name)}Services`
    };
  },
  pluginXml: planned => ({
    extensions: planned.flatMap(({ className }) =>
      element({
        name: "serviceViewContributor",
        attributes: {
          implementation: generatedClass(className)
        }
      })
    )
  }),
  entryModule: planned =>
    providerEntryModule({
      planned: planned.map(group => ({
        ...group,
        filePatterns: []
      })),
      exportName: EXPORT_NAME,
      feature: "servicesFeature"
    }),
  hostProperties(planned) {
    const properties: Record<string, string> = {};
    if (planned.length > 0) {
      properties[SERVICES_PROPERTY] = JSON.stringify(
        planned.map(({ name, title, canOpen }) => ({
          provider: name,
          title,
          canOpen
        }))
      );
    }

    return properties;
  },
  hostFiles: planned =>
    Object.fromEntries(
      planned.map(group => {
        const { path, text } = groupClass(group);
        return [`${HostPlace.KOTLIN}/${path}`, { content: text }] as const;
      })
    )
} satisfies EntrypointKindDefinition<typeof servicesOptionsSchema, PlannedServices>;

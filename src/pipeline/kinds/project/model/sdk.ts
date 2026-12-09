import { z } from "zod";

import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { planIcon } from "#src/pipeline/kinds/icon-resource.js";
import { pascalCase } from "#src/shims/kotlin.js";

import { modelClass, modelHostFiles, modelProperties, registration } from "./data-kind.ts";
import type { PlannedModelEntry } from "./data-kind.ts";

/** The key of `intellij-svelte.properties` that says what every SDK type is. */
export const SDKS_PROPERTY = "sdks";
const DEFAULT_VERSION_ARGUMENTS = ["--version"];

const sdkSchema = z.strictObject({
  name: z.string().min(1),
  executable: z.string().min(1),
  homes: z.array(z.string().min(1)).default([]),
  versionArguments: z.array(z.string()).default(DEFAULT_VERSION_ARGUMENTS),
  icon: z.string().min(1).optional()
});

/** What an SDK type says of itself: how the IDE recognizes an installation folder and reads its version. */
export interface SdkOptions {
  /** The name the IDE lists the SDK under: `"Deno"`. */
  name: string;
  /** The program inside an SDK folder, without `.exe`: `"bin/deno"`. A folder that holds it is an SDK. */
  executable: string;
  /** Folders to suggest, `~` being the user's home: `["~/.deno"]`. */
  homes?: string[];
  /** What makes the program print its version; the first version number it prints is the SDK's. */
  versionArguments?: string[];
  /** An icon of the IDE (`"AllIcons.Nodes.PpJdk"`) or an `.svg`/`.png` file of the project. */
  icon?: string;
}

type PlannedSdk = PlannedModelEntry & Omit<z.output<typeof sdkSchema>, "icon"> & { readonly entry: string };

const BASE_CLASS = hostClass("sdk.HostSdkType");

/** `<name>.sdk.ts`: an SDK type (`sdkType`), which the host answers from what the file says, never waiting on Node. */
export const sdkKind = {
  kind: "sdk",
  pattern: /^(?<name>[\w-]+)\.sdk$/u,
  indexFile: "index.ts",
  exportName: "sdk",
  optionsSchema: sdkSchema,
  async plan({ entrypoint: { name, file }, config, readOptions }) {
    const { icon, ...options } = await readOptions();
    return {
      ...options,
      entry: name,
      file,
      id: `${config.manifest.id}.${name}`,
      className: `${pascalCase(name)}SdkType`,
      ...planIcon({
        icon,
        name,
        file
      })
    };
  },
  pluginXml: planned => ({
    extensions: planned.flatMap(({ className }) =>
      registration({
        point: "sdkType",
        className
      })
    )
  }),
  entryModule: () => ({}),
  hostProperties: planned =>
    modelProperties({
      key: SDKS_PROPERTY,
      entries: planned.map(({ entry, name, executable, homes, versionArguments, icon }) => ({
        provider: entry,
        title: name,
        executable,
        homes,
        versionArguments,
        icon
      }))
    }),
  hostFiles: planned =>
    modelHostFiles({
      planned,
      classesOf: ({ className, id, entry }) => [
        modelClass({
          className,
          base: BASE_CLASS,
          values: [id, entry]
        })
      ]
    })
} satisfies EntrypointKindDefinition<typeof sdkSchema, PlannedSdk>;

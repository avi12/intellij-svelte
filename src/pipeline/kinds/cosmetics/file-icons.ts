import { z } from "zod";

import { hostClass } from "#src/pipeline/host/host-contract.js";
import { iconHostFiles, planIcon } from "#src/pipeline/kinds/icon-resource.js";

import { fileRulesKind } from "./file-rules.ts";

/** The icon of the files a pattern matches: a field of the IDE's icons or an `.svg`/`.png` file of the project. */
const fileIconSchema = z.string().min(1, 'name an icon: "AllIcons.FileTypes.Text" or a file such as "icons/toy.svg"');

/** What a file icons entrypoint exports: file-name patterns, each mapped to an icon; the first match wins. */
export type FileIconsOptions = Readonly<Record<string, z.input<typeof fileIconSchema>>>;

/** The host's provider of icons for files, which looks the name of the file up in the table. */
export const FILE_ICON_PROVIDER_CLASS = hostClass("cosmetics.HostFileIconProvider");

/** The key of `intellij-svelte.properties` the host reads the file icons from. */
export const FILE_ICONS_PROPERTY = "fileIcons";

/** `<name>.icons.ts`: the icon of the files whose name matches a pattern, in the project view, tabs and search. */
export const fileIconsKind = fileRulesKind({
  kind: "fileIcons",
  suffix: "icons",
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

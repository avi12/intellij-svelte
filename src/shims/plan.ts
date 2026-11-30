import path from "node:path";

import { HostPlace } from "#src/manifest/files.js";
import type { PlannedFile } from "#src/manifest/files.js";
import { element } from "#src/pipeline/descriptor/xml.js";

import { iconResource, renderLanguageClasses } from "./language-classes.ts";
import type { Language } from "./language.ts";
import { LSP_FOLDER, planLanguageServers } from "./lsp.ts";
import { nameLanguages } from "./names.ts";
import { planTextMateBundle, renderBundleProvider, TEXTMATE_FOLDER, TEXTMATE_PLUGIN } from "./textmate.ts";

/** The folders of the host project the shims own: each build clears them, so a removed language leaves nothing. */
export const SHIM_FOLDERS: readonly string[] = [TEXTMATE_FOLDER, LSP_FOLDER];

/**
 * Plans everything `languages` adds to a build: the generated classes, the
 * TextMate bundles and shipped servers, and the lines of plugin.xml.
 *
 * @param options - The checked `languages` of the config and the project folder their paths are relative to.
 * @returns The files, the extra children of `<idea-plugin>`, and the bundled plugins the classes compile against;
 *   all empty when the plugin declares no language.
 */
export function planLanguages({ languages, root }: { languages: readonly Language[]; root: string }) {
  if (languages.length === 0) {
    return {
      files: [],
      lines: [],
      bundledPlugins: []
    };
  }

  const named = nameLanguages(languages);
  const classes = named.map(renderLanguageClasses);
  const provider = renderBundleProvider(named);
  const servers = planLanguageServers({
    languages: named,
    root
  });
  const kotlin = [...classes.flatMap(rendered => rendered.kotlin), provider.kotlin, ...servers.kotlin];
  const icons: PlannedFile[] = named.flatMap(language =>
    language.language.icon === undefined
      ? []
      : [
          {
            from: path.resolve(root, language.language.icon),
            to: `${HostPlace.RESOURCES}/${iconResource(language)}`
          }
        ]
  );
  const bundles = named.flatMap(language =>
    planTextMateBundle({
      named: language,
      root,
      key: `languages ("${language.language.id}")`
    })
  );
  const files: PlannedFile[] = [
    ...kotlin.map(file => ({
      to: `${HostPlace.KOTLIN}/${file.path}`,
      text: file.text
    })),
    ...icons,
    ...bundles,
    ...servers.files
  ];
  return {
    files,
    lines: [
      ...element({
        name: "depends",
        attributes: {},
        body: TEXTMATE_PLUGIN
      }),
      ...servers.lines,
      ...element({
        name: "extensions",
        attributes: {
          defaultExtensionNs: "com.intellij"
        },
        body: [...classes.flatMap(rendered => rendered.extensions), ...provider.extensions]
      })
    ],
    bundledPlugins: [TEXTMATE_PLUGIN]
  };
}

import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass, PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";
import { moduleSpecifier } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKindDefinition, HostFile } from "#src/pipeline/kinds/definition.js";
import { filePatternsSchema, providerProperties } from "#src/pipeline/kinds/language/language-kind.js";
import { kotlinString } from "#src/shims/kotlin.js";

/**
 * How a custom editor stands next to the text editor of a file.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/editors.html
 */
export const EditorPlacement = {
  /** The component takes the whole tab: the text editor is hidden. */
  REPLACE: "replace",
  /** The component sits beside the text editor, with the toggles for text, split and preview. */
  BESIDE: "beside"
} as const;

/** One of `EditorPlacement`'s values. */
export type EditorPlacement = (typeof EditorPlacement)[keyof typeof EditorPlacement];

/** What a custom editor says about itself: only the files it opens are required. */
const editorOptionsSchema = z.object(
  {
    /**
     * The name of the editor, shown on its tab (the file's name when left out).
     *
     * @see https://plugins.jetbrains.com/docs/intellij/editors.html
     */
    title: z.string().min(1).optional(),
    /**
     * Globs on the name of the files the editor opens, for example `["*.csv"]`.
     *
     * @see https://plugins.jetbrains.com/docs/intellij/editors.html
     */
    filePatterns: filePatternsSchema,
    /**
     * Whether the component replaces the text editor or sits beside it (`beside` when left out).
     *
     * @see https://plugins.jetbrains.com/docs/intellij/editors.html
     */
    placement: z.enum(EditorPlacement).default(EditorPlacement.BESIDE)
  },
  'export options from the module script: export const editor = defineEditor({ filePatterns: ["*.csv"] })'
);

/** The options of a custom editor as an entrypoint writes them. */
export type EditorOptions = z.input<typeof editorOptionsSchema>;

/** The document of the file a custom editor shows, as the IDE holds it, unsaved changes included. */
export interface EditorDocument {
  /** The absolute path of the file: what `applyEdits` and `scrollTo` of `intellij-svelte/ide` take. */
  readonly path: string;
  /** The whole text; empty for a file that has none (a binary one). */
  readonly text: string;
  /** Changes with every change of the text; pass it to `applyEdits` so edits counted in an old text are refused. */
  readonly version: number;
  /** The IDE's id of the file's language; empty for a file that has no text. */
  readonly languageId: string;
}

/** The props of a custom editor's component. */
export interface EditorProps {
  /** The document of the tab's file; it changes in place as the text does. */
  readonly document: EditorDocument;
}

/** A custom editor as plugin.xml declares it, the host class made for it opens it, and the bundle mounts it. */
interface PlannedEditor {
  readonly name: string;
  readonly typeId: string;
  readonly title: string;
  readonly filePatterns: readonly string[];
  readonly placement: EditorPlacement;
  readonly file: string;
}

/** The host's class every editor's provider extends, and the package the build writes one subclass per editor into. */
const PROVIDER_CLASS = "HostFileEditorProvider";
const PROVIDER_PACKAGE = hostClass("customeditor");
const EDITORS_PACKAGE = `${PROVIDER_PACKAGE}.editors`;
const EDITORS_FOLDER = `src/main/kotlin/${EDITORS_PACKAGE.replaceAll(".", "/")}`;
/** The key of `intellij-svelte.properties` the host reads the editors from. */
export const EDITOR_PROPERTY = "customEditor";
const FEATURE = "customEditorsFeature";

// Named after the editor, not its place in the list, so adding or removing one leaves the other classes alone
function providerClass(name: string) {
  return `CustomEditor_${name.replaceAll("_", "__").replaceAll("-", "_d")}`;
}

// A plugin.xml entry cannot tell a shared class which editor it is, so each gets a subclass that only says so. The
// options are not in it: the host reads them from its settings, so an edit of them keeps the registration
function providerSource({ name, typeId }: PlannedEditor) {
  return [
    `package ${EDITORS_PACKAGE}`,
    "",
    `import ${PROVIDER_PACKAGE}.${PROVIDER_CLASS}`,
    "",
    `/** Written by the build for the editor ${name}: do not edit. */`,
    `class ${providerClass(name)} : ${PROVIDER_CLASS}(${kotlinString(name)}, ${kotlinString(typeId)})`,
    ""
  ].join("\n");
}

/** `<name>.editor.svelte`: a component the IDE shows as an editor tab of the files it names. */
export const editorKind = {
  kind: "editor",
  pattern: /^(?<name>[\w-]+)\.editor$/u,
  indexFile: "index.svelte",
  exportName: "editor",
  optionsSchema: editorOptionsSchema,
  async plan({ entrypoint: { name, file }, config, readOptions }) {
    const { title, filePatterns, placement } = await readOptions();
    return {
      name,
      typeId: `${config.manifest.id}.editor.${name}`,
      title: title ?? name,
      filePatterns,
      placement,
      file
    };
  },
  pluginXml: planned => ({
    extensions: planned.flatMap(({ name }) =>
      element({
        name: "fileEditorProvider",
        attributes: {
          implementation: `${EDITORS_PACKAGE}.${providerClass(name)}`
        }
      })
    )
  }),
  entryModule: planned => ({
    imports: [
      ...planned.slice(0, 1).map(() => `import { ${FEATURE} } from "${PACKAGE_NAME}";`),
      ...planned.map(({ file }, i) => `import CustomEditor${i} from ${moduleSpecifier(file)};`)
    ],
    features: planned
      .slice(0, 1)
      .map(
        () => `${FEATURE}({ ${planned.map(({ name }, i) => `${JSON.stringify(name)}: CustomEditor${i}`).join(", ")} })`
      )
  }),
  hostProperties: planned =>
    providerProperties({
      key: EDITOR_PROPERTY,
      planned,
      describe: ({ title, placement }) => ({
        title,
        placement
      })
    }),
  hostFiles(planned) {
    const files: Record<string, HostFile> = {};
    for (const editor of planned) {
      files[`${EDITORS_FOLDER}/${providerClass(editor.name)}.kt`] = {
        content: providerSource(editor)
      };
    }

    return files;
  }
} satisfies EntrypointKindDefinition<typeof editorOptionsSchema, PlannedEditor>;

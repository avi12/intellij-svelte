import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass, PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";
import { moduleSpecifier } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKindDefinition, HostFile } from "#src/pipeline/kinds/definition.js";
import { kotlinString } from "#src/shims/kotlin.js";

/**
 * The section of the Settings dialog a page appears under: the `parentId` of the configurable.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/settings-guide.html
 */
export const SettingsParent = {
  /** The super parent of every group; the SDK says not to place settings here. */
  ROOT: "root",
  /** The Appearance & Behavior group. */
  APPEARANCE: "appearance",
  /** The Editor group. */
  EDITOR: "editor",
  /** The SDK says the IntelliJ Platform no longer uses this group; prefer another. */
  PROJECT: "project",
  /** The Build, Execution, Deployment group. */
  BUILD: "build",
  /** The Build Integration group. */
  BUILD_TOOLS: "build.tools",
  /** The Languages and Frameworks group. */
  LANGUAGES: "language",
  /** The 3rd Party Settings group. */
  TOOLS: "tools"
} as const;

/** One of `SettingsParent`'s values. */
export type SettingsParent = (typeof SettingsParent)[keyof typeof SettingsParent];

/** What a settings page may say about itself; all of it optional. */
const settingsPageOptionsSchema = z.object({
  /**
   * The `displayName` of the page: its name in the Settings tree (the file's name when left out).
   *
   * @see https://plugins.jetbrains.com/docs/intellij/settings-guide.html
   */
  title: z.string().min(1).optional(),
  /**
   * The `parentId` of the page: the section it appears under (Tools when left out).
   *
   * @see https://plugins.jetbrains.com/docs/intellij/settings-guide.html
   */
  parent: z.enum(SettingsParent).default(SettingsParent.TOOLS),
  /**
   * Whether the page is a `projectConfigurable` (settings of the open project) instead of an `applicationConfigurable` (the IDE's).
   *
   * @see https://plugins.jetbrains.com/docs/intellij/settings-guide.html
   */
  isProjectLevel: z.boolean().default(false),
  /**
   * Words the Settings search finds the page by, besides its title, for example `["theme", "colors"]`. Hits on them
   * open the page; they are not shown on it.
   *
   * @see https://plugins.jetbrains.com/docs/intellij/settings-guide.html
   */
  searchableKeywords: z.array(z.string().min(1, "a searchable keyword is a word, not an empty text")).default([]),
  /**
   * Whether the page holds changes until the user presses Apply or OK, instead of saving as they are made. The page
   * then calls `useApplyButton` of `intellij-svelte/settings`.
   *
   * @see https://plugins.jetbrains.com/docs/intellij/settings-guide.html
   */
  hasApplyButton: z.boolean().default(false)
});

// A component with no module script exports no options: every one has a default.
const settingsPageExportSchema = settingsPageOptionsSchema.prefault({});

/**
 * The options of a settings page as an entrypoint writes them; all optional.
 *
 * - `title`: the name in the Settings tree (the file's name when left out)
 * - `parent`: the section it appears under, a `SettingsParent` (Tools when left out)
 * - `isProjectLevel`: marks the page as holding settings of the open project instead of the IDE's
 * - `searchableKeywords`: words the Settings search finds the page by, besides its title
 * - `hasApplyButton`: changes wait for Apply or OK (the page calls `useApplyButton`)
 */
export type SettingsPageOptions = z.input<typeof settingsPageOptionsSchema>;

/** A settings page as plugin.xml declares it, the host class made for it shows it, and the bundle mounts it. */
interface PlannedSettingsPage {
  readonly id: string;

  /** The surface the host opens when the page is shown and closes with it. */
  readonly surface: string;
  readonly title: string;
  readonly parent: string;
  readonly isProjectLevel: boolean;
  readonly searchableKeywords: readonly string[];
  readonly hasApplyButton: boolean;
  readonly file: string;
}

/** The host's class every settings page extends, and the package the build writes one subclass per page into. */
const CONFIGURABLE_CLASS = "HostConfigurable";
const CONFIGURABLE_PACKAGE = hostClass("settings");
const PAGES_PACKAGE = `${CONFIGURABLE_PACKAGE}.pages`;
const PAGES_FOLDER = `src/main/kotlin/${PAGES_PACKAGE.replaceAll(".", "/")}`;
const SEARCH_OPTIONS_CLASS = `${PAGES_PACKAGE}.SettingsSearchOptions`;
const SURFACE_PREFIX = "settings:";
const FEATURE = "settingsPagesFeature";

function pageClass(iPage: number) {
  return `SettingsPage${iPage}`;
}

/** The surface of the settings page an entrypoint name makes. */
export function settingsSurface(name: string) {
  return `${SURFACE_PREFIX}${name}`;
}

/** The full name of the class the build writes for the page at an index; `plugin.xml` names it. */
export function settingsPageClass(iPage: number) {
  return `${PAGES_PACKAGE}.${pageClass(iPage)}`;
}

// A plugin.xml entry cannot tell a shared class which page it is, so each page gets a subclass that only says so.
function pageSource({
  page: { surface, isProjectLevel, hasApplyButton },
  iPage
}: {
  page: PlannedSettingsPage;
  iPage: number;
}) {
  const constructor = isProjectLevel ? "(project: Project)" : "";
  const project = isProjectLevel ? "project" : "null";
  return [
    `package ${PAGES_PACKAGE}`,
    "",
    `import ${CONFIGURABLE_PACKAGE}.${CONFIGURABLE_CLASS}`,
    ...(isProjectLevel ? ["import com.intellij.openapi.project.Project"] : []),
    "",
    `/** Written by the build for the settings page ${surface}: do not edit. */`,
    `class ${pageClass(iPage)}${constructor} : ${CONFIGURABLE_CLASS}(${kotlinString(surface)}, ${project}, ${hasApplyButton})`,
    ""
  ].join("\n");
}

// One contributor for the whole plugin: it tells the Settings search which words open which page.
function searchOptionsSource(pages: readonly PlannedSettingsPage[]) {
  const entries = pages.map(
    ({ id, title, searchableKeywords }) =>
      `    SearchedPage(${kotlinString(id)}, ${kotlinString(title)}, listOf(${searchableKeywords.map(kotlinString).join(", ")}))`
  );
  return [
    `package ${PAGES_PACKAGE}`,
    "",
    `import ${CONFIGURABLE_PACKAGE}.SearchedPage`,
    `import ${CONFIGURABLE_PACKAGE}.HostSearchableOptions`,
    "",
    "/** Written by the build for the `searchableKeywords` of the settings pages: do not edit. */",
    "class SettingsSearchOptions : HostSearchableOptions(",
    "  listOf(",
    entries.join(",\n"),
    "  )",
    ")",
    ""
  ].join("\n");
}

/** `<name>.settings.svelte`: a component the IDE shows as a page of its Settings dialog. */
export const settingsKind = {
  kind: "settings",
  pattern: /^(?<name>[\w-]+)\.settings$/u,
  indexFile: "index.svelte",
  exportName: "settingsPage",
  optionsSchema: settingsPageExportSchema,
  async plan({ entrypoint: { name, file }, config, readOptions }) {
    const { title, parent, isProjectLevel, searchableKeywords, hasApplyButton } = await readOptions();
    return {
      id: `${config.manifest.id}.settings.${name}`,
      surface: settingsSurface(name),
      title: title ?? name,
      parent,
      isProjectLevel,
      searchableKeywords,
      hasApplyButton,
      file
    };
  },
  pluginXml: planned => ({
    extensions: [
      ...planned.flatMap(({ id, title, parent, isProjectLevel }, iPage) =>
        element({
          name: isProjectLevel ? "projectConfigurable" : "applicationConfigurable",
          attributes: {
            id,
            parentId: parent,
            displayName: title,
            instance: settingsPageClass(iPage),
            nonDefaultProject: isProjectLevel ? "true" : undefined
          }
        })
      ),
      ...(planned.some(({ searchableKeywords }) => searchableKeywords.length > 0)
        ? element({
            name: "search.optionContributor",
            attributes: {
              implementation: SEARCH_OPTIONS_CLASS
            }
          })
        : [])
    ]
  }),
  entryModule: planned => ({
    imports: [
      ...planned.slice(0, 1).map(() => `import { ${FEATURE} } from "${PACKAGE_NAME}";`),
      ...planned.map(({ file }, iPage) => `import ${pageClass(iPage)} from ${moduleSpecifier(file)};`)
    ],
    features: planned
      .slice(0, 1)
      .map(
        () =>
          `${FEATURE}({ ${planned.map(({ surface }, iPage) => `${JSON.stringify(surface)}: ${pageClass(iPage)}`).join(", ")} })`
      )
  }),
  hostFiles(planned) {
    const files: Record<string, HostFile> = {};
    for (const [iPage, page] of planned.entries()) {
      files[`${PAGES_FOLDER}/${pageClass(iPage)}.kt`] = {
        content: pageSource({
          page,
          iPage
        })
      };
    }

    const searched = planned.filter(({ searchableKeywords }) => searchableKeywords.length > 0);
    if (searched.length > 0) {
      files[`${PAGES_FOLDER}/SettingsSearchOptions.kt`] = { content: searchOptionsSource(searched) };
    }

    return files;
  }
} satisfies EntrypointKindDefinition<typeof settingsPageExportSchema, PlannedSettingsPage>;

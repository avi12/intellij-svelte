import type { BuildSystemOptions } from "#src/pipeline/kinds/project/build-system.js";
import type { BuildToolOptions } from "#src/pipeline/kinds/project/build-tool.js";
import type { CheckinOptions } from "#src/pipeline/kinds/project/checkin.js";
import type { LogColumnOptions } from "#src/pipeline/kinds/project/log-column.js";
import type { FacetOptions } from "#src/pipeline/kinds/project/model/facet.js";
import type { SdkOptions } from "#src/pipeline/kinds/project/model/sdk.js";
import type { TemplateOptions } from "#src/pipeline/kinds/project/template.js";
import type { VcsOptions } from "#src/pipeline/kinds/project/vcs.js";

// Each helper returns what it is given: it exists for the types, so an entrypoint is checked as it is written.

/**
 * A template of the New Project wizard, from the module script of `<name>.projecttemplate.svelte`, in every IDE:
 * IntelliJ IDEA lists it among its generators and gives the module a type of its own. The component is
 * the wizard step; it gets `values` to bind to (`TemplateProps<typeof projectTemplate>`).
 *
 * @example
 * export const projectTemplate = defineProjectTemplate({
 *   title: "Todo app", values: { name: "todo" }, generate: ({ values }) => ({ "README.md": `# ${values.name}` })
 * });
 * @see https://plugins.jetbrains.com/docs/intellij/new-project-wizard.html
 */
export function defineProjectTemplate<Values extends object>(options: TemplateOptions<Values>) {
  return options;
}

/**
 * A new-file wizard, from the module script of `<name>.filetemplate.svelte`: an entry of the New menu that asks for
 * values in a dialog and creates the files `generate` returns in the chosen folder.
 *
 * @example
 * export const fileTemplate = defineFileTemplate({
 *   title: "Svelte store", values: { name: "" }, generate: ({ values }) => ({ [`${values.name}.ts`]: "export {};" })
 * });
 * @see https://plugins.jetbrains.com/docs/intellij/using-file-templates.html
 */
export function defineFileTemplate<Values extends object>(options: TemplateOptions<Values>) {
  return options;
}

/**
 * A check-in handler, from `<name>.checkin.ts`: it can stop a commit with a reason, and hear how it ended.
 *
 * @example
 * export const checkin = defineCheckinHandler({
 *   beforeCheckin: ({ message }) => (message.length > 72 ? "The message is too long" : null)
 * });
 * @see https://plugins.jetbrains.com/docs/intellij/vcs-integration-for-plugins.html
 */
export function defineCheckinHandler(options: CheckinOptions) {
  return options;
}

/**
 * A build tool, from `<name>.buildtool.ts`: the IDE watches its files and offers to reload the project when one
 * changes.
 *
 * @example
 * export const buildTool = defineBuildTool({
 *   name: "Make", settingsFiles: ["Makefile"], reload: ({ projectPath }) => readTargets(projectPath)
 * });
 * @see https://plugins.jetbrains.com/docs/intellij/external-system-integration.html
 */
export function defineBuildTool(options: BuildToolOptions) {
  return options;
}

/**
 * A column of the VCS Log, from `<name>.column.ts`. `values` is given the commits the Log is about to show and returns
 * one cell for each, in their order; the host keeps them until `refreshProviders("column")` or an edit.
 *
 * @example
 * export const column = defineLogColumn({
 *   title: "Ticket",
 *   values: commits => commits.map(({ subject }) => /[A-Z]+-\d+/.exec(subject)?.[0])
 * });
 * @param options - The header, the cells and whether it shows by default.
 * @returns The options.
 */
export function defineLogColumn(options: LogColumnOptions) {
  return options;
}

/**
 * A build system, from `<name>.buildsystem.ts`: the IDE offers to load a folder that holds `projectFile`, and imports
 * the modules, folders, libraries and tasks `resolve` returns, again when the file changes. `run` runs those tasks
 * from the IDE's tool window and run configurations.
 *
 * @example
 * export const buildSystem = defineBuildSystem({
 *   name: "Notes", projectFile: "notes.json",
 *   resolve: () => ({ name: "notes", modules: [{ name: "notes" }], tasks: [{ name: "count" }] }),
 *   run: ({ task, write }) => write(`Ran ${task}\n`)
 * });
 * @param options - The name, the file that marks a project and how to read it.
 * @returns The options.
 */
export function defineBuildSystem(options: BuildSystemOptions) {
  return options;
}

/**
 * A version control, from `<name>.vcs.ts`: a folder that holds `rootMarker` is a root, whose `changes` show in the
 * Commit tool window, the gutter and the diff against `contentBefore`, and whose commits `commit` makes.
 * `refreshProviders("vcs")` has the IDE ask again after the state changed outside the IDE.
 *
 * @example
 * export const vcs = defineVcs({
 *   name: "Snapshots", rootMarker: ".snapshots",
 *   changes: root => compare(root), contentBefore: path => readSnapshot(path), commit: save
 * });
 * @param options - The name, the marker and what reads and writes the repository.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/vcs-integration-for-plugins.html
 */
export function defineVcs(options: VcsOptions) {
  return options;
}

/**
 * An SDK type, from `<name>.sdk.ts`: the IDE lists it where SDKs are added, takes a folder that holds `executable` as
 * one, and names it with the version the program prints. Everything is data, so the IDE never waits on the app.
 *
 * @example
 * export const sdk = defineSdk({
 *   name: "Deno", executable: "bin/deno", homes: ["~/.deno"]
 * });
 * @param options - The name, the program that marks an SDK folder and where to look for one.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/sdk.html
 */
export function defineSdk(options: SdkOptions) {
  return options;
}

/**
 * A facet, from `<name>.facet.ts`: a mark on a module that says it uses your framework. With `detect`, the IDE offers
 * to add it to a module that holds a file of that name. `settings` names a `<name>.settings.svelte` page to show as
 * the facet's tab. Read a module's facets with `intellij-svelte/bridge`.
 *
 * @example
 * export const facet = defineFacet({
 *   name: "Deno", detect: "deno.json"
 * });
 * @param options - The name and the file that marks a module.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/facet.html
 */
export function defineFacet(options: FacetOptions) {
  return options;
}

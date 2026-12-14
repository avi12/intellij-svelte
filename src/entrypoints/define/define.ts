import type { Config } from "#src/entrypoints/options.js";
import { createStatusBarWidget } from "#src/ide/ui/status-bar.js";
import type { ActionOptions } from "#src/pipeline/kinds/actions/action.js";
import type { BackgroundMain } from "#src/pipeline/kinds/background.js";
import type { ErrorReporterOptions } from "#src/pipeline/kinds/error-reporter.js";
import type { EditorOptions } from "#src/pipeline/kinds/views/editor.js";
import type { SettingsPageOptions } from "#src/pipeline/kinds/views/settings.js";
import type { StatusBarWidgetOptions } from "#src/pipeline/kinds/views/status-bar.js";
import type { ToolWindowOptions } from "#src/pipeline/kinds/views/tool-window.js";
import type { ToolbarWidgetOptions } from "#src/pipeline/kinds/views/toolbar.js";
import type { ThemeOptions, ThemePalette } from "#src/theme/types.js";

// Each helper returns what it is given: it exists for the types, so an
// entrypoint is checked as it is written. The build validates the values.

/**
 * The config of the project: `export const config = defineConfig({ manifest: { ... } })` in `intellij-svelte.config.ts`.
 * It keeps the ids of `actionGroups` as written, so registering the config (see `Register`) types every action's `group`.
 *
 * The IntelliJ Platform reads the plugin's identity from `plugin.xml`; the manifest here is what it is generated from.
 *
 * @example
 *   export const config = defineConfig({ manifest: { id: "com.example.todo", name: "Todo", vendor: { name: "Me" }, description: "Todos in the IDE" } });
 * @see https://plugins.jetbrains.com/docs/intellij/plugin-configuration-file.html
 */
export function defineConfig<const Options extends Config>(config: Options) {
  return config;
}

/**
 * Options of a tool window, from the module script of `<name>.toolwindow.svelte`:
 * `export const toolWindow = defineToolWindow({ title: "Todo", anchor: ToolWindowAnchor.RIGHT })`.
 *
 * @example
 *   export const toolWindow = defineToolWindow({ title: "Todo", anchor: ToolWindowAnchor.RIGHT });
 * @see https://plugins.jetbrains.com/docs/intellij/tool-windows.html
 */
export function defineToolWindow(options: ToolWindowOptions) {
  return options;
}

/**
 * An action, from `<name>.action.ts`; only `text` and `run` are required.
 *
 * @example
 * export const action = defineAction({
 *   text: "Copy Path",
 *   run: ({ path }) => navigator.clipboard.writeText(path ?? "")
 * });
 * @see https://plugins.jetbrains.com/docs/intellij/action-system.html
 */
export function defineAction(options: ActionOptions) {
  return options;
}

/**
 * Options of a custom editor tab, from the module script of `<name>.editor.svelte`. The component gets the file's
 * document as its `document` prop (see `EditorProps`) and edits it with `applyEdits` of `intellij-svelte/ide`.
 *
 * @example
 * <script lang="ts" module>
 *   export const editor = defineEditor({ title: "Table", filePatterns: ["*.csv"] });
 * </script>
 * @see https://plugins.jetbrains.com/docs/intellij/editors.html
 */
export function defineEditor(options: EditorOptions) {
  return options;
}

/**
 * Options of a settings page, from the module script of `<name>.settings.svelte`; all optional. The component
 * saves as the user changes things (see `defineSettings` in `intellij-svelte/settings`), unless `hasApplyButton` is
 * set: then it calls `useApplyButton` and saves when the user presses Apply or OK. `searchableKeywords` are words the
 * Settings search finds the page by besides its title.
 *
 * @example
 * <script lang="ts" module>
 *   export const settingsPage = defineSettingsPage({
 *     title: "Todo",
 *     parent: SettingsParent.TOOLS,
 *     searchableKeywords: ["tasks", "reminders"],
 *     hasApplyButton: true
 *   });
 * </script>
 * @see https://plugins.jetbrains.com/docs/intellij/settings-guide.html
 */
export function defineSettingsPage(options: SettingsPageOptions) {
  return options;
}

/**
 * What runs once when a project opens, from `background.ts`: `export const background = defineBackground(() => { ... })`.
 * It is a `ProjectActivity`, which the platform registers in the `com.intellij.postStartupActivity` extension point.
 *
 * @example
 *   export const background = defineBackground(() => console.log("project opened"));
 * @see https://plugins.jetbrains.com/docs/intellij/plugin-components.html
 */
export function defineBackground(main: BackgroundMain) {
  return main;
}

/**
 * A status bar widget, from `<name>.statusbar.ts` or the module script of `<name>.statusbar.svelte`; every option is
 * optional. The returned widget has `update`, which changes what the user sees at once (no polling).
 *
 * @example
 * export const statusBar = defineStatusBarWidget({ text: "Todo: 0", onClick: () => sidePanel.open({ id: "Todo" }) });
 * statusBar.update({ text: "Todo: 3", tooltip: "3 open" });
 *
 * @see https://plugins.jetbrains.com/docs/intellij/status-bar-widgets.html
 * @param options - The text, tooltip and icon it starts with, where it sits and what a click does.
 * @returns The widget the build connects to the IDE.
 */
export function defineStatusBarWidget(options: StatusBarWidgetOptions) {
  return createStatusBarWidget(options);
}

/**
 * A widget of the IDE's top bar, from the module script of `<name>.toolbar.svelte`; every option is optional. The
 * component is the widget, sized by its own CSS.
 *
 * @example
 * <script lang="ts" module>
 *   export const toolbar = defineToolbarWidget({ placement: ToolbarPlacement.CENTER, text: "Pomodoro" });
 * </script>
 * @see https://plugins.jetbrains.com/docs/intellij/action-system.html
 * @param options - Where in the top bar it sits, its name and what it is for.
 * @returns The options the build reads.
 */
export function defineToolbarWidget(options: ToolbarWidgetOptions) {
  return options;
}

/**
 * A theme of the IDE, from `<name>.theme.ts`; only `name` is required. The build writes the `.theme.json`, the editor
 * colour scheme and the `plugin.xml` lines. Leave `isDark` out and the file makes a light and a dark theme, each
 * taking its side of every `light-dark(#light, #dark)` colour. Under `dev` an edit applies live.
 * `<name>.theme.svelte` writes the look as CSS instead.
 *
 * @example
 * export const theme = defineTheme({
 *   name: "Dusk",
 *   colors: { accent: "light-dark(#3574f0, #548af7)" },
 *   ui: { "Button.default.startBackground": "accent" }
 * });
 * @see https://plugins.jetbrains.com/docs/intellij/themes-getting-started.html
 */
export function defineTheme<const Palette extends ThemePalette = ThemePalette>(options: ThemeOptions<Palette>) {
  return options;
}

/**
 * The IDE's report button for errors of this plugin, from `error-reporter.ts`: `submit` is given the error, its stack,
 * the user's comment and the versions, runs while the IDE shows progress, and may return the report's `url` and a
 * `message` the IDE shows. A throw tells the user the report failed.
 *
 * @example
 * export const errorReporter = defineErrorReporter({
 *   submit: async report => ({ url: (await (await fetch(ISSUES, { method: "POST", body: JSON.stringify(report) })).json()).url })
 * });
 * @param options - The button's text, a privacy notice and the sending.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/ide-infrastructure.html#error-reporting
 */
export function defineErrorReporter(options: ErrorReporterOptions) {
  return options;
}

import type { Selection } from "./select.ts";

/**
 * The classes whose typings are checked in (`src/bridge/generated`), chosen for what a plugin author reaches for first.
 * `*` is one package, `**` a package and everything under it. Everything else in the IDE is still callable
 * untyped through `bridge.call`, or typed for exactly the classes a project names in `bridge: { classes }`.
 *
 * - `openapi.project`: the project, its manager and the tasks that wait for indexing.
 * - `openapi.editor`: editors, documents, carets, selections and markup, the text of the IDE.
 * - `openapi.fileEditor`: which files are open, selected and in which editor, and the listener for it.
 * - `openapi.vfs`: virtual files, the file system's change events and listeners.
 * - `openapi.application`: the application, read and write actions, modality.
 * - `openapi.actionSystem`: actions, groups, events and presentations.
 * - `openapi.wm`: tool windows, the status bar, the project's frame.
 * - `openapi.progress`: progress indicators and tasks.
 * - `openapi.roots`: modules' content roots and libraries, the project's SDK.
 * - `openapi.module`: modules.
 * - `psi`: the syntax tree: files, elements, references, the PSI manager, search.
 * - `notification`: notification groups and the manager that shows them.
 * - `util.messages`: the message bus and its topics.
 */
export const CURATED_SELECTION: Selection = {
  packages: [
    "com.intellij.notification.*",
    "com.intellij.openapi.project.*",
    "com.intellij.openapi.editor.*",
    "com.intellij.openapi.editor.event.*",
    "com.intellij.openapi.editor.markup.*",
    "com.intellij.openapi.fileEditor.*",
    "com.intellij.openapi.vfs.*",
    "com.intellij.openapi.vfs.newvfs.*",
    "com.intellij.openapi.vfs.newvfs.events.*",
    "com.intellij.openapi.application.*",
    "com.intellij.openapi.actionSystem.*",
    "com.intellij.openapi.wm.*",
    "com.intellij.openapi.progress.*",
    "com.intellij.openapi.roots.*",
    "com.intellij.openapi.module.*",
    "com.intellij.psi.*",
    "com.intellij.psi.search.*",
    "com.intellij.util.messages.*"
  ],
  classes: ["com.intellij.openapi.util.TextRange"]
};

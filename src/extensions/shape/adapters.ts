import { ShapeKind } from "./shape.ts";
import type { Shape } from "./shape.ts";

// Base types whose methods hand back an object of the IDE that TypeScript
// cannot make (a status bar widget, a commit check). Each gets an adapter:
// the generated class builds the object from a runtime class of the host,
// and the extension answers a few plain questions in its place.

/** A method the extension implements in place of the ones the adapter replaces. */
export interface AdapterMethod {
  readonly name: string;
  /** The parameters as TypeScript, `project: Handle<"...">`. */
  readonly parameters: string;
  /** What it returns, as TypeScript, without the promise. */
  readonly result: string;
  readonly shape: Shape;
  readonly isRequired: boolean;
}

/** What one base type's adapter replaces, asks of the extension, and adds to the generated class. */
export interface Adapter {
  /** Names of the base type's methods the adapter implements itself. */
  readonly replaces: readonly string[];
  readonly methods: readonly AdapterMethod[];
  /** Kotlin members of the generated class, given the extension's id. */
  members(extensionId: string): readonly string[];
}

const PROJECT = 'Handle<"com.intellij.openapi.project.Project">';
const NULLABLE_TEXT: Shape = {
  kind: ShapeKind.STRING,
  isNullable: true
};
const TEXT: Shape = {
  kind: ShapeKind.STRING,
  isNullable: false
};
const CURATED = "com.avi12.intellijsvelte.shims.curated";

/** The adapters, by the base type they are for. */
export const ADAPTERS: Readonly<Record<string, Adapter>> = {
  "com.intellij.openapi.wm.StatusBarWidgetFactory": {
    replaces: ["createWidget"],
    methods: [
      {
        name: "widgetText",
        parameters: `project: ${PROJECT}`,
        result: "string",
        shape: TEXT,
        isRequired: true
      },
      {
        name: "widgetTooltip",
        parameters: `project: ${PROJECT}`,
        result: "string | null",
        shape: NULLABLE_TEXT,
        isRequired: false
      }
    ],
    members: id => [
      "  override fun createWidget(p0: com.intellij.openapi.project.Project): com.intellij.openapi.wm.StatusBarWidget =",
      `    ${CURATED}.TextStatusBarWidget(p0, getId(), "${id}")`,
      "  override fun createWidget(",
      "    p0: com.intellij.openapi.project.Project,",
      "    p1: kotlinx.coroutines.CoroutineScope",
      "  ): com.intellij.openapi.wm.StatusBarWidget = createWidget(p0)"
    ]
  },
  "com.intellij.openapi.vcs.checkin.CheckinHandlerFactory": {
    replaces: ["createHandler"],
    methods: [
      {
        name: "beforeCheckin",
        parameters:
          "commit: { readonly commitMessage: string; readonly name: string; readonly basePath: string | null }",
        result: "string | null",
        shape: NULLABLE_TEXT,
        isRequired: true
      }
    ],
    members: id => [
      "  override fun createHandler(",
      "    p0: com.intellij.openapi.vcs.CheckinProjectPanel,",
      "    p1: com.intellij.openapi.vcs.changes.CommitContext",
      `  ): com.intellij.openapi.vcs.checkin.CheckinHandler = ${CURATED}.NodeCheckinHandler(p0, "${id}")`
    ]
  }
};

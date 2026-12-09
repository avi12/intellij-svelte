// The points proven end to end: each is planned and its class compiled by the
// host's Gradle build (`scripts/extensions/compile-sample.ts`), and the test
// of this folder checks that its status here is what the planner says.

/** How a point can be used from TypeScript. */
export const CatalogStatus = {
  /** Every method crosses by value, or is answered from a constant. */
  WORKS: "works",
  /** Works, but a method waits under a policy of the table, or an adapter stands in for an object of the IDE. */
  WORKS_WITH_POLICY: "works with policy",
  /** Cannot be done from TypeScript; the note says what to use. */
  REFUSED: "refused"
} as const;

/** One of `CatalogStatus`'s values. */
export type CatalogStatus = (typeof CatalogStatus)[keyof typeof CatalogStatus];

/** One point of the catalog. */
export interface CatalogEntry {
  readonly point: string;
  readonly status: CatalogStatus;
  readonly note: string;
}

/** The catalog, as `API.md` lists it. */
export const CATALOG: readonly CatalogEntry[] = [
  {
    point: "com.intellij.postStartupActivity",
    status: CatalogStatus.WORKS,
    note: "execute(project) is a suspend method: Node is awaited, nothing blocks"
  },
  {
    point: "com.intellij.backgroundPostStartupActivity",
    status: CatalogStatus.WORKS,
    note: "the same, after the IDE is idle"
  },
  {
    point: "com.intellij.editorFactoryListener",
    status: CatalogStatus.WORKS,
    note: "editorCreated and editorReleased notify Node; the event arrives as a handle"
  },
  {
    point: "com.intellij.spellchecker.bundledDictionaryProvider",
    status: CatalogStatus.WORKS,
    note: "getBundledDictionaries answers a list of strings"
  },
  {
    point: "com.intellij.toolWindow",
    status: CatalogStatus.WORKS_WITH_POLICY,
    note: "shouldBeAvailable and isApplicable are cached; createToolWindowContent notifies; `id` is an attribute"
  },
  {
    point: "com.intellij.statusBarWidgetFactory",
    status: CatalogStatus.WORKS_WITH_POLICY,
    note: "an adapter builds a text widget: give getId, getDisplayName and widgetText(project), cached and refreshed every 2 s"
  },
  {
    point: "com.intellij.checkinHandlerFactory",
    status: CatalogStatus.WORKS_WITH_POLICY,
    note: "an adapter builds the handler: beforeCheckin(commit) answers the reason to stop a commit, waited for 2 s on the UI thread"
  },
  {
    point: "com.intellij.errorHandler",
    status: CatalogStatus.WORKS_WITH_POLICY,
    note: "submit waits cancellably and answers a boolean; the callback it is given is a handle until the bridge can call it"
  },
  {
    point: "com.intellij.fileEditorProvider",
    status: CatalogStatus.WORKS_WITH_POLICY,
    note: "createEditor is waited for and answers a handle of a FileEditor, which the bridge makes"
  },
  {
    point: "com.intellij.configurationType",
    status: CatalogStatus.WORKS_WITH_POLICY,
    note: "getIcon and getConfigurationFactories are waited for and answer handles of objects the bridge makes"
  },
  {
    point: "com.intellij.fileBasedIndex",
    status: CatalogStatus.REFUSED,
    note: "indexers run on indexing threads over every file: keep the index in Node behind a language server"
  },
  {
    point: "com.intellij.typedHandler",
    status: CatalogStatus.REFUSED,
    note: "called on every keystroke: use the `languages` data shims for pairs and quotes"
  },
  {
    point: "com.intellij.iconProvider",
    status: CatalogStatus.REFUSED,
    note: "painting never crosses to Node: use SVG or PNG icons"
  }
];

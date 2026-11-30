import { Wait } from "./wait.ts";
import type { CuratedPolicy } from "./wait.ts";

// The one data file behind the wait policies: what the generator cannot read
// from a method's signature. A method that is not here is decided by its
// signature (`resolvePolicy`). Keys are `<base type>#<method>`.

const TOOL_WINDOW_FACTORY = "com.intellij.openapi.wm.ToolWindowFactory";
const STATUS_BAR_FACTORY = "com.intellij.openapi.wm.StatusBarWidgetFactory";

/** Answers read on the UI thread over and over come from the last answer of Node, and ask again behind it. */
export const CURATED_POLICIES: Readonly<Record<string, CuratedPolicy>> = {
  [`${TOOL_WINDOW_FACTORY}#shouldBeAvailable`]: {
    wait: Wait.CACHED,
    defaultAnswer: "true"
  },
  [`${TOOL_WINDOW_FACTORY}#isApplicable`]: {
    wait: Wait.CACHED,
    defaultAnswer: "true"
  },
  [`${TOOL_WINDOW_FACTORY}#isDoNotActivateOnStart`]: {
    wait: Wait.CACHED,
    defaultAnswer: "false"
  },
  [`${STATUS_BAR_FACTORY}#isAvailable`]: {
    wait: Wait.CACHED,
    defaultAnswer: "true"
  },
  [`${STATUS_BAR_FACTORY}#canBeEnabledOn`]: {
    wait: Wait.CACHED,
    defaultAnswer: "true"
  },
  [`${STATUS_BAR_FACTORY}#isEnabledByDefault`]: {
    wait: Wait.CACHED,
    defaultAnswer: "true"
  },
  "com.intellij.openapi.vcs.checkin.CheckinHandler#beforeCheckin": {
    wait: Wait.WAIT_EDT_BOUNDED,
    timeoutMs: 2000
  }
};

/**
 * Base types whose methods the platform calls per keystroke, per token or per
 * element, so a round trip to Node on each would stall the editor
 * (`docs/intellij-surface.md` section 7); a point with such a base type is
 * refused outright, with what to use instead.
 */
export const HOT_BASE_TYPES: readonly {
  readonly pattern: RegExp;
  readonly substitute: string;
}[] = [
  {
    pattern: /Lexer|SyntaxHighlighter|ParserDefinition|PsiParser/u,
    substitute:
      "a TextMate grammar or a language server (`languages`), whose tokens the IDE reads without a call per token"
  },
  {
    pattern: /Annotator|HighlightVisitor|LineMarkerProvider|LocalInspectionTool|InspectionProfileEntry/u,
    substitute: "a `<name>.diagnostics.ts` entrypoint, which answers once per file"
  },
  {
    pattern: /FileBasedIndex|StubIndex|StubElement|IdIndexer|DataIndexer/u,
    substitute: "no bridge: indexes run on indexing threads; keep the index in Node behind a language server"
  },
  {
    pattern: /TypedHandler|EnterHandler|CharFilter|BraceMatcher|QuoteHandler|BackspaceHandler/u,
    substitute: "the `languages` data shims for brackets and quotes; per-keystroke handlers cannot wait for Node"
  },
  {
    pattern: /IconProvider|FileIconProvider|ElementPresentation|ColoredTreeCellRenderer|CellRenderer/u,
    substitute: "an SVG or PNG icon in the manifest, or a native widget; painting and icons never cross to Node"
  },
  {
    pattern: /FormattingModelBuilder|ElementManipulator|ASTFactory|VirtualFileSystem/u,
    substitute: "a language server's formatting, or a host-side generic implementation built from one JSON answer"
  },
  {
    pattern: /ChooseByNameContributor|Weigher|Comparator|(?:^|\.)CompletionContributor$|CompletionConfidence/u,
    substitute: "a `<name>.completion.ts` entrypoint, which answers once per request"
  }
];

/**
 * What to use instead of answering a method from TypeScript when it cannot
 * be (`docs/intellij-surface.md` section 7): the hot paths above, and the
 * objects that are screens, not answers.
 */
export const SUBSTITUTES: readonly {
  readonly pattern: RegExp;
  readonly substitute: string;
}[] = [
  ...HOT_BASE_TYPES,
  {
    pattern: /\.Icon(?!\w)|Painter|paint/u,
    substitute: "an SVG or PNG icon in the manifest, or a native widget; painting and icons never cross to Node"
  },
  {
    pattern: /javax\.swing\.|java\.awt\./u,
    substitute: "a tool window with native widgets or a web view: Swing components are made in the IDE, never in Node"
  },
  {
    pattern: /Configurable/u,
    substitute: "a `<name>.settings.svelte` entrypoint"
  },
  {
    pattern: /FileEditor|EditorProvider/u,
    substitute: "a tool window with a web view (`<name>.toolwindow.svelte`)"
  }
];

/**
 * Members that are Kotlin extension functions (`fun Sink.remoteApis()`): the model marks neither the receiver nor
 * the function, so each is listed here once the compile test finds it. Keys are `<type>#<method>`.
 */
export const KOTLIN_EXTENSION_MEMBERS: ReadonlySet<string> = new Set([
  "com.intellij.platform.rpc.backend.RemoteApiProvider#remoteApis",
  "com.intellij.execution.process.CommandLineEnvCustomizer#customizeEnv"
]);

/**
 * Getters of Kotlin types that are properties (`val isEdtRequired`), which the model cannot tell from `fun isX()`; each is
 * listed once the compile test finds it. Keys are `<type>#<method>`.
 */
export const KOTLIN_PROPERTY_MEMBERS: ReadonlySet<string> = new Set([
  "com.intellij.platform.DirectoryProjectConfigurator#isEdtRequired",
  "com.intellij.profiler.PerformanceHintsManagerListener#isAvailable",
  "com.intellij.projectImport.ProjectOpenProcessor#isStrongProjectInfoHolder",
  "com.intellij.openapi.wm.ToolWindowFactory#isDoNotActivateOnStart",
  "com.intellij.openapi.application.ApplicationStarter#isHeadless"
]);

/** Base types the model cannot show are unusable (Kotlin `internal` compiles to public); each is listed once the compile test finds it. */
export const UNUSABLE_BASE_TYPES: ReadonlyMap<string, string> = new Map([
  [
    "com.intellij.platform.vcs.impl.frontend.changes.FrontendChangesViewContentProvider",
    "is a Kotlin internal type of the platform, which no plugin may extend"
  ]
]);

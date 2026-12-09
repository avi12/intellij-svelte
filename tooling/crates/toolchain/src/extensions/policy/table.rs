//! The one data file behind the wait policies: what the generator cannot read
//! from a method's signature. A method that is not here is decided by its
//! signature (`resolve_policy`).

use crate::extensions::policy::wait::{CuratedPolicy, Wait};

const TOOL_WINDOW_FACTORY: &str = "com.intellij.openapi.wm.ToolWindowFactory";
const STATUS_BAR_FACTORY: &str = "com.intellij.openapi.wm.StatusBarWidgetFactory";

const fn cached(default_answer: &'static str) -> CuratedPolicy {
    CuratedPolicy {
        wait: Wait::Cached,
        timeout_ms: None,
        default_answer: Some(default_answer),
    }
}

/// Answers read on the UI thread over and over come from the last answer of Node, and ask again behind it.
const CURATED_POLICIES: [(&str, &str, CuratedPolicy); 7] = [
    (TOOL_WINDOW_FACTORY, "shouldBeAvailable", cached("true")),
    (TOOL_WINDOW_FACTORY, "isApplicable", cached("true")),
    (
        TOOL_WINDOW_FACTORY,
        "isDoNotActivateOnStart",
        cached("false"),
    ),
    (STATUS_BAR_FACTORY, "isAvailable", cached("true")),
    (STATUS_BAR_FACTORY, "canBeEnabledOn", cached("true")),
    (STATUS_BAR_FACTORY, "isEnabledByDefault", cached("true")),
    (
        "com.intellij.openapi.vcs.checkin.CheckinHandler",
        "beforeCheckin",
        CuratedPolicy {
            wait: Wait::EdtBounded,
            timeout_ms: Some(2000.0),
            default_answer: None,
        },
    ),
];

/// The curated policy of `owner#name`.
pub(crate) fn curated_policy(owner: &str, name: &str) -> Option<CuratedPolicy> {
    CURATED_POLICIES
        .iter()
        .find(|(base, method, _)| *base == owner && *method == name)
        .map(|(_, _, policy)| *policy)
}

/// One alternative of a rule's pattern.
#[derive(Debug, Clone, Copy)]
enum Needle {
    /// The text contains it.
    Contains(&'static str),
    /// The text ends with it, alone or after a dot (`(?:^|\.)X$`).
    LastSegment(&'static str),
    /// The text contains it not followed by a word character (`X(?!\w)`).
    Word(&'static str),
}

impl Needle {
    fn is_found_in(self, text: &str) -> bool {
        match self {
            Self::Contains(part) => text.contains(part),
            Self::LastSegment(part) => text
                .strip_suffix(part)
                .is_some_and(|head| head.is_empty() || head.ends_with('.')),
            Self::Word(part) => text.match_indices(part).any(|(start, _)| {
                let next = text
                    .get(start + part.len()..)
                    .and_then(|rest| rest.chars().next());
                !next.is_some_and(|character| character.is_ascii_alphanumeric() || character == '_')
            }),
        }
    }
}

/// A pattern of names and what to use instead when it matches.
#[derive(Debug)]
pub(crate) struct Rule {
    needles: &'static [Needle],
    pub(crate) substitute: &'static str,
}

impl Rule {
    /// Whether the pattern matches the text.
    pub(crate) fn matches(&self, text: &str) -> bool {
        self.needles.iter().any(|needle| needle.is_found_in(text))
    }
}

use Needle::{Contains, LastSegment, Word};

const ICONS: &str = "an SVG or PNG icon in the manifest, or a native widget; painting and icons never cross to Node";

/// Base types whose methods the platform calls per keystroke, per token or per element (`docs/intellij-surface.md`
/// section 7); a point with such a base type is refused outright, with what to use instead.
pub(crate) const HOT_BASE_TYPES: [Rule; 7] = [
    Rule {
        needles: &[Contains("Lexer"), Contains("SyntaxHighlighter"), Contains("ParserDefinition"), Contains("PsiParser")],
        substitute: "a TextMate grammar or a language server (`languages`), whose tokens the IDE reads without a call per token",
    },
    Rule {
        needles: &[
            Contains("Annotator"),
            Contains("HighlightVisitor"),
            Contains("LineMarkerProvider"),
            Contains("LocalInspectionTool"),
            Contains("InspectionProfileEntry"),
        ],
        substitute: "a `<name>.diagnostics.ts` entrypoint, which answers once per file",
    },
    Rule {
        needles: &[
            Contains("FileBasedIndex"),
            Contains("StubIndex"),
            Contains("StubElement"),
            Contains("IdIndexer"),
            Contains("DataIndexer"),
            Contains("IndexingHandler"),
            Contains("IndexableFileNames"),
        ],
        substitute: "no bridge: indexes run on indexing threads; keep the index in Node behind a language server",
    },
    Rule {
        needles: &[
            Contains("TypedHandler"),
            Contains("EnterHandler"),
            Contains("CharFilter"),
            Contains("BraceMatcher"),
            Contains("QuoteHandler"),
            Contains("BackspaceHandler"),
        ],
        substitute: "the `languages` data shims for brackets and quotes; per-keystroke handlers cannot wait for Node",
    },
    Rule {
        needles: &[
            Contains("IconProvider"),
            Contains("FileIconProvider"),
            Contains("ElementPresentation"),
            Contains("ColoredTreeCellRenderer"),
            Contains("CellRenderer"),
        ],
        substitute: ICONS,
    },
    Rule {
        needles: &[
            Contains("FormattingModelBuilder"),
            Contains("ElementManipulator"),
            Contains("ASTFactory"),
            Contains("VirtualFileSystem"),
        ],
        substitute: "a language server's formatting, or a host-side generic implementation built from one JSON answer",
    },
    Rule {
        needles: &[
            Contains("ChooseByNameContributor"),
            Contains("Weigher"),
            Contains("Comparator"),
            LastSegment("CompletionContributor"),
            Contains("SmartCompletionContributor"),
            Contains("CompletionConfidence"),
        ],
        substitute: "a `<name>.completion.ts` entrypoint, which answers once per request",
    },
];

/// What to use instead of answering a method from TypeScript besides the hot paths: the objects that are screens,
/// not answers.
const SCREEN_SUBSTITUTES: [Rule; 4] = [
    Rule { needles: &[Word(".Icon"), Contains("Painter"), Contains("paint")], substitute: ICONS },
    Rule {
        needles: &[Contains("javax.swing."), Contains("java.awt.")],
        substitute: "a tool window with native widgets or a web view: Swing components are made in the IDE, never in Node",
    },
    Rule { needles: &[Contains("Configurable")], substitute: "a `<name>.settings.svelte` entrypoint" },
    Rule {
        needles: &[Contains("FileEditor"), Contains("EditorProvider")],
        substitute: "a tool window with a web view (`<name>.toolwindow.svelte`)",
    },
];

/// Every substitute rule, the hot paths first.
pub(crate) fn substitutes() -> impl Iterator<Item = &'static Rule> {
    HOT_BASE_TYPES.iter().chain(SCREEN_SUBSTITUTES.iter())
}

/// Members that are Kotlin extension functions, which the model marks neither the receiver nor the function of.
const KOTLIN_EXTENSION_MEMBERS: [(&str, &str); 3] = [
    (
        "com.intellij.httpClient.http.request.dynamicVariables.HttpClientDynamicVariables$DynamicVariablesProvider",
        "provideDynamicVariables",
    ),
    (
        "com.intellij.platform.rpc.backend.RemoteApiProvider",
        "remoteApis",
    ),
    (
        "com.intellij.execution.process.CommandLineEnvCustomizer",
        "customizeEnv",
    ),
];

/// Getters of Kotlin types that are properties, which the model cannot tell from `fun isX()`.
const KOTLIN_PROPERTY_MEMBERS: [(&str, &str); 9] = [
    (
        "com.intellij.ml.llm.nextEdits.backend.settings.lang.NextEditLanguageSettings",
        "isEnabledByDefault",
    ),
    (
        "com.intellij.ml.llm.nextEdits.backend.settings.lang.NextEditLanguageSettings",
        "isExperimental",
    ),
    (
        "com.jetbrains.javascript.debugger.JavaScriptDebugAware",
        "isOnlySourceMappedBreakpoints",
    ),
    (
        "com.jetbrains.performancePlugin.remotedriver.xpath.XpathDataModelExtension",
        "isRemDevExtension",
    ),
    (
        "com.intellij.platform.DirectoryProjectConfigurator",
        "isEdtRequired",
    ),
    (
        "com.intellij.profiler.PerformanceHintsManagerListener",
        "isAvailable",
    ),
    (
        "com.intellij.projectImport.ProjectOpenProcessor",
        "isStrongProjectInfoHolder",
    ),
    (
        "com.intellij.openapi.wm.ToolWindowFactory",
        "isDoNotActivateOnStart",
    ),
    (
        "com.intellij.openapi.application.ApplicationStarter",
        "isHeadless",
    ),
];

fn is_listed(table: &[(&str, &str)], owner: &str, name: &str) -> bool {
    table
        .iter()
        .any(|(base, method)| *base == owner && *method == name)
}

/// Whether `owner#name` is a Kotlin extension function.
pub(crate) fn is_kotlin_extension_member(owner: &str, name: &str) -> bool {
    is_listed(&KOTLIN_EXTENSION_MEMBERS, owner, name)
}

/// Whether `owner#name` is the getter of a Kotlin property.
pub(crate) fn is_kotlin_property_member(owner: &str, name: &str) -> bool {
    is_listed(&KOTLIN_PROPERTY_MEMBERS, owner, name)
}

const KOTLIN_INTERNAL: &str = "is a Kotlin internal type, which no plugin may extend";
const UNSHOWN_SIGNATURE: &str =
    "has a Kotlin signature the model cannot show (a value class, a suspend lambda or a raw generic)";

/// Base types the model reads as usable and the compiler does not (Kotlin `internal` compiles to public).
const UNUSABLE_BASE_TYPES: [(&str, &str); 14] = [
    ("com.intellij.platform.vcs.impl.frontend.changes.FrontendChangesViewContentProvider", KOTLIN_INTERNAL),
    ("com.intellij.platform.problemsView.frontend.FrontendProblemsViewContentProvider", KOTLIN_INTERNAL),
    ("com.intellij.httpClient.http.request.codeInsight.HttpClientHandlerScriptInitializer", KOTLIN_INTERNAL),
    ("com.intellij.air.backend.session.launch.AgentThreadLaunchContributor", UNSHOWN_SIGNATURE),
    ("com.intellij.air.backend.session.launch.AgentThreadLaunchSpecAugmenter", UNSHOWN_SIGNATURE),
    ("com.intellij.ml.llm.completion.cloud.inline.CloudCompletionDebounceResolver", UNSHOWN_SIGNATURE),
    ("com.intellij.junie.rpc.ide.core.search.JunieSearchEx", UNSHOWN_SIGNATURE),
    ("com.intellij.ml.llm.nextEdits.agent.delegation.backend.language.classifier.DelegateLLMClassifier", UNSHOWN_SIGNATURE),
    ("com.intellij.javascript.debugger.RunnerContentProvider", UNSHOWN_SIGNATURE),
    ("com.jetbrains.rdserver.lux.local.LuxBackendLocalBinder", KOTLIN_INTERNAL),
    ("com.intellij.httpClient.http.request.environment.HttpClientCustomVariableDeclarationProvider", KOTLIN_INTERNAL),
    ("com.intellij.swagger.core.diff.collectors.SwFileHistoryCollector", KOTLIN_INTERNAL),
    ("com.intellij.docker.connection.DockerConnectionConfigurator", UNSHOWN_SIGNATURE),
    ("com.intellij.platform.ijent.community.impl.nio.IjentUnavailableHandler", UNSHOWN_SIGNATURE),
];

/// Why a base type the model cannot show is unusable.
pub(crate) fn unusable_base_type(name: &str) -> Option<&'static str> {
    UNUSABLE_BASE_TYPES
        .iter()
        .find(|(base, _)| *base == name)
        .map(|(_, reason)| *reason)
}

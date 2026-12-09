package com.avi12.intellijsvelte.wire

/**
 * Mirrors `MessageType` and `PROTOCOL_VERSION` in `src/protocol/message-type.ts`: one group per file of
 * `src/protocol/areas`, in the order that file merges them. The areas of `areas/web` name theirs in
 * `wire/web/<Area>Wire.kt`, as `<Area>Message` and `<Area>Field` objects, so each is edited on its own.
 */
internal object MessageType {
  const val PROTOCOL_VERSION = 33

  const val HELLO = "hello"
  const val THEME_CHANGED = "themeChanged"
  const val ENVIRONMENT_CHANGED = "environmentChanged"
  const val SHUTDOWN = "shutdown"

  const val COMMIT = "commit"
  const val EVENT = "event"
  const val SURFACE_OPENED = "surfaceOpened"
  const val SURFACE_CLOSED = "surfaceClosed"
  const val FOCUS_ELEMENT = "focusElement"

  const val ACTION_PERFORMED = "actionPerformed"
  const val SET_ACTION_STATE = "setActionState"
  const val RUN_ACTION = "runAction"
  const val SET_ACTION_UPDATERS = "setActionUpdaters"
  const val UPDATE_ACTION = "updateAction"

  const val NOTIFY = "notify"
  const val CLOSE_NOTIFICATION = "closeNotification"
  const val NOTIFICATION_EVENT = "notificationEvent"

  const val SHOW_MESSAGE = "showMessage"
  const val SHOW_INPUT = "showInput"

  const val OPEN_FILE = "openFile"
  const val READ_EDITOR = "readEditor"
  const val REPLACE_SELECTION = "replaceSelection"
  const val READ_PROJECT_INFO = "readProjectInfo"
  const val IS_PROJECT_ACTIVE = "isProjectActive"

  const val READ_DOCUMENT = "readDocument"
  const val APPLY_EDITS = "applyEdits"
  const val SCROLL_TO = "scrollTo"
  const val WATCH_DOCUMENTS = "watchDocuments"
  const val DOCUMENT_CHANGED = "documentChanged"
  const val EDITOR_CLOSED = "editorClosed"

  const val ADD_HIGHLIGHTERS = "addHighlighters"
  const val REMOVE_HIGHLIGHTERS = "removeHighlighters"
  const val HIGHLIGHTER_CLICKED = "highlighterClicked"

  const val POST_WEB_VIEW_MESSAGE = "postWebViewMessage"
  const val DRAW_CANVAS = "drawCanvas"
  const val MEASURE_CANVAS_TEXT = "measureCanvasText"
  const val READ_CANVAS_PIXELS = "readCanvasPixels"
  const val PRESENT_CANVAS_FRAME = "presentCanvasFrame"
  const val COPY_CANVAS = "copyCanvas"

  const val CUSTOM_EDITOR_FILE = "customEditorFile"
  const val EMBED_SURFACE = "embedSurface"
  const val DISPOSE_EMBED = "disposeEmbed"
  const val MOVE_EMBED = "moveEmbed"

  const val READ_SYNTAX_TREE = "readSyntaxTree"

  const val READ_CLIPBOARD = "readClipboard"
  const val READ_CLIPBOARD_ITEMS = "readClipboardItems"
  const val WRITE_CLIPBOARD = "writeClipboard"

  const val READ_PROPERTY = "readProperty"
  const val WRITE_PROPERTY = "writeProperty"
  const val PROPERTY_CHANGED = "propertyChanged"

  const val IS_PROJECT_TRUSTED = "isProjectTrusted"
  const val PROJECT_TRUSTED = "projectTrusted"

  const val READ_SECRET = "readSecret"
  const val WRITE_SECRET = "writeSecret"

  const val LIST_FONTS = "listFonts"
  const val READ_THEME_COLORS = "readThemeColors"
  const val RESOLVE_REFERENCES = "resolveReferences"
  const val SEND_KEYS = "sendKeys"
  const val OPEN_IN_BROWSER = "openInBrowser"

  const val START_PROGRESS = "startProgress"
  const val REPORT_PROGRESS = "reportProgress"
  const val END_PROGRESS = "endProgress"
  const val PROGRESS_CANCELLED = "progressCancelled"

  const val UPDATE_STATUS_BAR_WIDGET = "updateStatusBarWidget"
  const val STATUS_BAR_WIDGET_CLICKED = "statusBarWidgetClicked"
  const val SET_STATUS_BAR_MESSAGE = "setStatusBarMessage"
  const val SHOW_HINT = "showHint"

  const val DIAGNOSE = "diagnose"

  const val INLAYS = "inlays"

  const val COMPLETE = "complete"
  const val TYPED = "typed"
  const val FILE_ICON = "fileIcon"

  const val INLINE_COMPLETE = "inlineComplete"
  const val NEXT_INLINE_COMPLETION = "nextInlineCompletion"
  const val CANCEL_INLINE_COMPLETION = "cancelInlineCompletion"

  const val HOVER = "hover"

  const val INTENTIONS = "intentions"
  const val SIGNATURE_HELP = "signatureHelp"
  const val HIERARCHY = "hierarchy"
  const val TEMPLATE_FUNCTION = "templateFunction"
  const val CODE_VISION = "codeVision"
  const val CODE_VISION_CLICK = "codeVisionClick"
  const val CONSOLE_LINKS = "consoleLinks"
  const val CONSOLE_LINK_CLICK = "consoleLinkClick"
  const val BEFORE_RUN_TASK = "beforeRunTask"
  const val SHOW_DIFF = "showDiff"
  const val SHOW_MERGE = "showMerge"
  const val RUN_GUTTER = "runGutter"
  const val READ_TEST_OUTPUT = "readTestOutput"
  const val IDE_TEST_STEP = "ideTestStep"

  const val REFERENCES = "references"

  const val REFRESH_PROVIDERS = "refreshProviders"

  const val BRIDGE_CALL = "bridgeCall"
  const val BRIDGE_BATCH = "bridgeBatch"
  const val BRIDGE_CANCEL = "bridgeCancel"
  const val BRIDGE_RELEASE = "bridgeRelease"
  const val BRIDGE_SUBSCRIBE = "bridgeSubscribe"
  const val BRIDGE_UNSUBSCRIBE = "bridgeUnsubscribe"
  const val BRIDGE_EVENT = "bridgeEvent"
  const val BRIDGE_CALLBACK = "bridgeCallback"

  const val EXTENSION_CALL = "extensionCall"
  const val EXTENSION_NOTIFY = "extensionNotify"

  const val READ_ICON = "readIcon"
  const val READ_IMAGE = "readImage"

  const val OPEN_AUDIO_OUTPUT = "openAudioOutput"
  const val WRITE_AUDIO_OUTPUT = "writeAudioOutput"
  const val CONTROL_AUDIO_OUTPUT = "controlAudioOutput"
  const val AUDIO_OUTPUT_STATUS = "audioOutputStatus"
  const val CLOSE_AUDIO = "closeAudio"
  const val OPEN_AUDIO_INPUT = "openAudioInput"
  const val AUDIO_INPUT_EVENT = "audioInputEvent"

  const val EXPAND_POSTFIX = "expandPostfix"
  const val EXPAND_SURROUND = "expandSurround"
  const val PREPARE_RENAME = "prepareRename"
  const val RENAME_EDITS = "renameEdits"
  const val REFACTOR = "refactor"
  const val LOG_COLUMN_VALUES = "logColumnValues"

  const val RESOLVE_BUILD_PROJECT = "resolveBuildProject"
  const val RUN_BUILD_TASKS = "runBuildTasks"
  const val CANCEL_BUILD_TASKS = "cancelBuildTasks"
  const val BUILD_TASK_OUTPUT = "buildTaskOutput"
  const val BUILD_TASK_STEP = "buildTaskStep"
  const val BUILD_TASK_PROBLEM = "buildTaskProblem"
  const val FORMAT_DOCUMENT = "formatDocument"
  const val FOLDING_RANGES = "foldingRanges"

  const val LINE_MARKERS = "lineMarkers"

  const val TREE_DECORATIONS = "treeDecorations"
  const val BANNER = "banner"
  const val BANNER_ACTION_CLICKED = "bannerActionClicked"
  const val DOCUMENT_COLORS = "documentColors"
  const val COLOR_PRESENTATION = "colorPresentation"

  const val DOCUMENT_SYMBOLS = "documentSymbols"

  const val WORKSPACE_SYMBOLS = "workspaceSymbols"
  const val QUERY_INDEX = "queryIndex"
  const val ALL_INDEX_KEYS = "allIndexKeys"

  const val SEARCH = "search"
  const val GENERATE_TEMPLATE = "generateTemplate"
  const val TEMPLATE_STATE = "templateState"
  const val WRITE_TEMPLATE_FILES = "writeTemplateFiles"

  const val BEFORE_CHECKIN = "beforeCheckin"
  const val CHECKIN_FINISHED = "checkinFinished"

  const val VCS_CHANGES = "vcsChanges"
  const val VCS_CONTENT_BEFORE = "vcsContentBefore"
  const val VCS_COMMIT = "vcsCommit"
  const val VCS_UPDATE = "vcsUpdate"
  const val VCS_HISTORY = "vcsHistory"
  const val VCS_ROLLBACK = "vcsRollback"
  const val VCS_ANNOTATE = "vcsAnnotate"
  const val VCS_LOG = "vcsLog"
  const val VCS_LOG_CHANGES = "vcsLogChanges"

  const val GET_LICENSE = "getLicense"
  const val REQUEST_LICENSE = "requestLicense"

  const val SET_BUILD_TOOLS = "setBuildTools"
  const val RELOAD_BUILD_TOOL = "reloadBuildTool"
  const val RUN_COMMAND = "runCommand"
  const val PRODUCE_RUN_CONFIGURATION = "produceRunConfiguration"
  const val READ_RUN_EDITOR = "readRunEditor"
  const val RESET_RUN_EDITOR = "resetRunEditor"
  const val CHANGE_RUN_EDITOR = "changeRunEditor"

  const val START_DEBUG_SESSION = "startDebugSession"
  const val SET_DEBUG_BREAKPOINTS = "setDebugBreakpoints"
  const val CONTROL_DEBUG_SESSION = "controlDebugSession"
  const val READ_DEBUG_FRAMES = "readDebugFrames"
  const val READ_DEBUG_SCOPES = "readDebugScopes"
  const val READ_DEBUG_VARIABLES = "readDebugVariables"
  const val EVALUATE_IN_DEBUG_SESSION = "evaluateInDebugSession"
  const val DEBUG_OUTPUT = "debugOutput"
  const val DEBUG_STOPPED = "debugStopped"
  const val DEBUG_CONTINUED = "debugContinued"
  const val DEBUG_ENDED = "debugEnded"
}

import { CUSTOM_EDITORS_SCHEMAS } from "#src/protocol/areas/editor/custom-editors.js";
import { DIFF_SCHEMAS } from "#src/protocol/areas/editor/diff.js";
import { DOCUMENTS_SCHEMAS } from "#src/protocol/areas/editor/documents.js";
import { EDITOR_SCHEMAS } from "#src/protocol/areas/editor/editor.js";
import { EMBEDS_SCHEMAS } from "#src/protocol/areas/editor/embeds.js";
import { BANNER_SCHEMAS } from "#src/protocol/areas/editor/markers/banner.js";
import { DECORATIONS_SCHEMAS } from "#src/protocol/areas/editor/markers/decorations.js";
import { FOLDING_SCHEMAS } from "#src/protocol/areas/editor/markers/folding.js";
import { GUTTER_TEXT_SCHEMAS } from "#src/protocol/areas/editor/markers/gutter-text.js";
import { GUTTER_SCHEMAS } from "#src/protocol/areas/editor/markers/gutter.js";
import { LINE_MARKERS_SCHEMAS } from "#src/protocol/areas/editor/markers/line-markers.js";
import { SYNTAX_TREE_SCHEMAS } from "#src/protocol/areas/editor/syntax-tree.js";
import { WORKSPACE_SCHEMAS } from "#src/protocol/areas/editor/workspace.js";
import { BEFORE_RUN_SCHEMAS } from "#src/protocol/areas/execution/before-run.js";
import { CONSOLE_LINKS_SCHEMAS } from "#src/protocol/areas/execution/console-links.js";
import { DEBUG_SCHEMAS } from "#src/protocol/areas/execution/debug.js";
import { RUN_ANYTHING_SCHEMAS } from "#src/protocol/areas/execution/run-anything.js";
import { RUN_SCHEMAS } from "#src/protocol/areas/execution/run.js";
import { SERVICES_SCHEMAS } from "#src/protocol/areas/execution/services.js";
import { TEST_FILES_SCHEMAS } from "#src/protocol/areas/execution/test-files.js";
import { TESTING_SCHEMAS } from "#src/protocol/areas/execution/testing.js";
import { COMPLETION_SCHEMAS } from "#src/protocol/areas/language/completion/completion.js";
import { FIXES_SCHEMAS } from "#src/protocol/areas/language/completion/fixes.js";
import { INLINE_COMPLETION_SCHEMAS } from "#src/protocol/areas/language/completion/inline-completion.js";
import { INTENTIONS_SCHEMAS } from "#src/protocol/areas/language/completion/intentions.js";
import { SIGNATURE_HELP_SCHEMAS } from "#src/protocol/areas/language/completion/signature-help.js";
import { TYPING_SCHEMAS } from "#src/protocol/areas/language/completion/typing.js";
import { FILE_ICONS_SCHEMAS } from "#src/protocol/areas/language/document/file-icons.js";
import { PROVIDERS_SCHEMAS } from "#src/protocol/areas/language/document/providers.js";
import { EDITOR_ACTIONS_SCHEMAS } from "#src/protocol/areas/language/editing/editor-actions.js";
import { FORMATTER_SCHEMAS } from "#src/protocol/areas/language/editing/formatter.js";
import { POSTFIX_SCHEMAS } from "#src/protocol/areas/language/editing/postfix.js";
import { REFACTORING_SCHEMAS } from "#src/protocol/areas/language/editing/refactoring.js";
import { RENAME_SCHEMAS } from "#src/protocol/areas/language/editing/rename.js";
import { TEMPLATE_FUNCTION_SCHEMAS } from "#src/protocol/areas/language/editing/template-functions.js";
import { CODE_VISION_SCHEMAS } from "#src/protocol/areas/language/insight/code-vision.js";
import { COLORS_SCHEMAS } from "#src/protocol/areas/language/insight/colors.js";
import { DIAGNOSTICS_SCHEMAS } from "#src/protocol/areas/language/insight/diagnostics.js";
import { HIERARCHY_SCHEMAS } from "#src/protocol/areas/language/insight/hierarchy.js";
import { HIGHLIGHTING_SCHEMAS } from "#src/protocol/areas/language/insight/highlighting.js";
import { HOVER_SCHEMAS } from "#src/protocol/areas/language/insight/hover.js";
import { INLAYS_SCHEMAS } from "#src/protocol/areas/language/insight/inlays.js";
import { PREVIEWS_SCHEMAS } from "#src/protocol/areas/language/insight/previews.js";
import { REFERENCES_SCHEMAS } from "#src/protocol/areas/language/insight/references.js";
import { SPELLING_SCHEMAS } from "#src/protocol/areas/language/insight/spelling.js";
import { DOCUMENT_SYMBOLS_SCHEMAS } from "#src/protocol/areas/navigation/document-symbols.js";
import { INDEXES_SCHEMAS } from "#src/protocol/areas/navigation/indexes.js";
import { SEARCH_SCHEMAS } from "#src/protocol/areas/navigation/search.js";
import { TREE_DECORATIONS_SCHEMAS } from "#src/protocol/areas/navigation/tree-decorations.js";
import { WORKSPACE_SYMBOLS_SCHEMAS } from "#src/protocol/areas/navigation/workspace-symbols.js";
import { AUDIO_SCHEMAS } from "#src/protocol/areas/platform/audio.js";
import { BRIDGE_SCHEMAS } from "#src/protocol/areas/platform/bridge.js";
import { CLIPBOARD_SCHEMAS } from "#src/protocol/areas/platform/clipboard.js";
import { ERROR_REPORTS_SCHEMAS } from "#src/protocol/areas/platform/error-reports.js";
import { EXTENSIONS_SCHEMAS } from "#src/protocol/areas/platform/extensions.js";
import { LANGUAGE_MODEL_TOOLS_SCHEMAS } from "#src/protocol/areas/platform/language-model-tools.js";
import { LICENSING_SCHEMAS } from "#src/protocol/areas/platform/licensing.js";
import { PROPERTIES_SCHEMAS } from "#src/protocol/areas/platform/properties.js";
import { SECRETS_SCHEMAS } from "#src/protocol/areas/platform/secrets.js";
import { SESSION_SCHEMAS } from "#src/protocol/areas/platform/session.js";
import { TRUST_SCHEMAS } from "#src/protocol/areas/platform/trust.js";
import { URI_HANDLER_SCHEMAS } from "#src/protocol/areas/platform/uri-handler.js";
import { BUILD_SYSTEM_SCHEMAS } from "#src/protocol/areas/project/build-system.js";
import { BUILD_TOOL_SCHEMAS } from "#src/protocol/areas/project/build-tool.js";
import { CAPABILITIES_SCHEMAS } from "#src/protocol/areas/project/capabilities.js";
import { CHECKIN_SCHEMAS } from "#src/protocol/areas/project/checkin.js";
import { LOG_COLUMN_SCHEMAS } from "#src/protocol/areas/project/log-column.js";
import { TEMPLATES_SCHEMAS } from "#src/protocol/areas/project/templates.js";
import { VCS_SCHEMAS } from "#src/protocol/areas/project/vcs.js";
import { ACTIONS_SCHEMAS } from "#src/protocol/areas/ui/actions.js";
import { CANVAS_SCHEMAS } from "#src/protocol/areas/ui/canvas.js";
import { DIALOGS_SCHEMAS } from "#src/protocol/areas/ui/dialogs.js";
import { ICONS_SCHEMAS } from "#src/protocol/areas/ui/icons.js";
import { NOTIFICATIONS_SCHEMAS } from "#src/protocol/areas/ui/notifications.js";
import { PROGRESS_SCHEMAS } from "#src/protocol/areas/ui/progress.js";
import { RENDERING_SCHEMAS } from "#src/protocol/areas/ui/rendering.js";
import { SETTINGS_SCHEMAS } from "#src/protocol/areas/ui/settings.js";
import { STATUS_BAR_SCHEMAS } from "#src/protocol/areas/ui/status-bar.js";
import { TERMINAL_SCHEMAS } from "#src/protocol/areas/ui/terminal.js";
import { WEB_VIEW_SCHEMAS } from "#src/protocol/areas/ui/web-view.js";
import { BOOKMARKS_SCHEMAS } from "#src/protocol/areas/web/data/bookmarks.js";
import { DOWNLOADS_SCHEMAS } from "#src/protocol/areas/web/data/downloads.js";
import { FILES_SCHEMAS } from "#src/protocol/areas/web/data/files.js";
import { STORAGE_SCHEMAS } from "#src/protocol/areas/web/data/storage.js";
import { MEDIA_SCHEMAS } from "#src/protocol/areas/web/runtime/media.js";
import { RUNTIME_SCHEMAS } from "#src/protocol/areas/web/runtime/runtime.js";
import { BADGE_SCHEMAS } from "#src/protocol/areas/web/windows/badge.js";
import { COMMANDS_SCHEMAS } from "#src/protocol/areas/web/windows/commands.js";
import { OFFSCREEN_SCHEMAS } from "#src/protocol/areas/web/windows/offscreen.js";
import { PANELS_SCHEMAS } from "#src/protocol/areas/web/windows/panels.js";
import { PICTURE_IN_PICTURE_SCHEMAS } from "#src/protocol/areas/web/windows/picture-in-picture.js";
import { PRINTING_SCHEMAS } from "#src/protocol/areas/web/windows/printing.js";
import { SCREENS_SCHEMAS } from "#src/protocol/areas/web/windows/screens.js";
import { TABS_SCHEMAS } from "#src/protocol/areas/web/windows/tabs.js";
import type { IdeProtocolMap } from "#src/protocol/protocol-map.js";

import type { MessageSchemas } from "./message-schemas.ts";

/**
 * What each message carries and answers with, as schemas. Both ends parse
 * every inbound message and every answer with these before any other code
 * sees them, so the wire is never trusted; `IdeProtocolMap` is the same
 * contract as types.
 */
export const MESSAGE_SCHEMAS = {
  ...SESSION_SCHEMAS,
  ...RENDERING_SCHEMAS,
  ...ACTIONS_SCHEMAS,
  ...NOTIFICATIONS_SCHEMAS,
  ...SETTINGS_SCHEMAS,
  ...CANVAS_SCHEMAS,
  ...DIALOGS_SCHEMAS,
  ...EDITOR_SCHEMAS,
  ...DOCUMENTS_SCHEMAS,
  ...SYNTAX_TREE_SCHEMAS,
  ...DECORATIONS_SCHEMAS,
  ...WEB_VIEW_SCHEMAS,
  ...CUSTOM_EDITORS_SCHEMAS,
  ...EMBEDS_SCHEMAS,
  ...CLIPBOARD_SCHEMAS,
  ...PROPERTIES_SCHEMAS,
  ...TRUST_SCHEMAS,
  ...SECRETS_SCHEMAS,
  ...ERROR_REPORTS_SCHEMAS,
  ...URI_HANDLER_SCHEMAS,
  ...LANGUAGE_MODEL_TOOLS_SCHEMAS,
  ...WORKSPACE_SCHEMAS,
  ...DIAGNOSTICS_SCHEMAS,
  ...HIGHLIGHTING_SCHEMAS,
  ...INLAYS_SCHEMAS,
  ...PREVIEWS_SCHEMAS,
  ...COMPLETION_SCHEMAS,
  ...INLINE_COMPLETION_SCHEMAS,
  ...HOVER_SCHEMAS,
  ...INTENTIONS_SCHEMAS,
  ...FIXES_SCHEMAS,
  ...DIFF_SCHEMAS,
  ...BEFORE_RUN_SCHEMAS,
  ...CONSOLE_LINKS_SCHEMAS,
  ...TEST_FILES_SCHEMAS,
  ...RUN_ANYTHING_SCHEMAS,
  ...SERVICES_SCHEMAS,
  ...CODE_VISION_SCHEMAS,
  ...SIGNATURE_HELP_SCHEMAS,
  ...HIERARCHY_SCHEMAS,
  ...TEMPLATE_FUNCTION_SCHEMAS,
  ...REFERENCES_SCHEMAS,
  ...SPELLING_SCHEMAS,
  ...TYPING_SCHEMAS,
  ...FILE_ICONS_SCHEMAS,
  ...PROVIDERS_SCHEMAS,
  ...BRIDGE_SCHEMAS,
  ...EXTENSIONS_SCHEMAS,
  ...ICONS_SCHEMAS,
  ...PROGRESS_SCHEMAS,
  ...STATUS_BAR_SCHEMAS,
  ...AUDIO_SCHEMAS,
  ...POSTFIX_SCHEMAS,
  ...RENAME_SCHEMAS,
  ...REFACTORING_SCHEMAS,
  ...BUILD_SYSTEM_SCHEMAS,
  ...LOG_COLUMN_SCHEMAS,
  ...FORMATTER_SCHEMAS,
  ...EDITOR_ACTIONS_SCHEMAS,
  ...FOLDING_SCHEMAS,
  ...LINE_MARKERS_SCHEMAS,
  ...GUTTER_SCHEMAS,
  ...GUTTER_TEXT_SCHEMAS,
  ...BANNER_SCHEMAS,
  ...COLORS_SCHEMAS,
  ...DOCUMENT_SYMBOLS_SCHEMAS,
  ...WORKSPACE_SYMBOLS_SCHEMAS,
  ...SEARCH_SCHEMAS,
  ...INDEXES_SCHEMAS,
  ...CAPABILITIES_SCHEMAS,
  ...TREE_DECORATIONS_SCHEMAS,
  ...TEMPLATES_SCHEMAS,
  ...CHECKIN_SCHEMAS,
  ...VCS_SCHEMAS,
  ...LICENSING_SCHEMAS,
  ...BUILD_TOOL_SCHEMAS,
  ...RUN_SCHEMAS,
  ...TESTING_SCHEMAS,
  ...DEBUG_SCHEMAS,
  ...DOWNLOADS_SCHEMAS,
  ...TABS_SCHEMAS,
  ...COMMANDS_SCHEMAS,
  ...STORAGE_SCHEMAS,
  ...FILES_SCHEMAS,
  ...BOOKMARKS_SCHEMAS,
  ...RUNTIME_SCHEMAS,
  ...MEDIA_SCHEMAS,
  ...BADGE_SCHEMAS,
  ...SCREENS_SCHEMAS,
  ...OFFSCREEN_SCHEMAS,
  ...PICTURE_IN_PICTURE_SCHEMAS,
  ...PRINTING_SCHEMAS,
  ...PANELS_SCHEMAS,
  ...TERMINAL_SCHEMAS
} as const satisfies Record<keyof IdeProtocolMap, MessageSchemas>;

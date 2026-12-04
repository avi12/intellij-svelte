package com.avi12.intellijsvelte.ide

import com.avi12.intellijsvelte.actions.actionHandlers
import com.avi12.intellijsvelte.audio.audioHandlers
import com.avi12.intellijsvelte.buildtool.buildToolHandlers
import com.avi12.intellijsvelte.clipboard.clipboardHandlers
import com.avi12.intellijsvelte.debug.debugHandlers
import com.avi12.intellijsvelte.decorations.decorationHandlers
import com.avi12.intellijsvelte.dialogs.dialogHandlers
import com.avi12.intellijsvelte.documents.documentHandlers
import com.avi12.intellijsvelte.editor.editorHandlers
import com.avi12.intellijsvelte.embeds.embedHandlers
import com.avi12.intellijsvelte.icons.iconHandlers
import com.avi12.intellijsvelte.language.providerHandlers
import com.avi12.intellijsvelte.licensing.licensingHandlers
import com.avi12.intellijsvelte.notifications.notificationHandlers
import com.avi12.intellijsvelte.progress.progressHandlers
import com.avi12.intellijsvelte.properties.propertyHandlers
import com.avi12.intellijsvelte.run.runHandlers
import com.avi12.intellijsvelte.secrets.secretHandlers
import com.avi12.intellijsvelte.statusbar.statusBarHandlers
import com.avi12.intellijsvelte.templates.templateHandlers
import com.avi12.intellijsvelte.tree.syntaxTreeHandlers
import com.avi12.intellijsvelte.webview.webViewHandlers
import com.avi12.intellijsvelte.workspace.workspaceHandlers

/** Every IDE message the app can send, by type: each area's handlers come from its own package. A new area is one line. */
internal fun ideHandlers(context: IdeContext): Map<String, IdeHandler> =
  listOf(
    notificationHandlers(context),
    dialogHandlers(context),
    editorHandlers(context),
    documentHandlers(context),
    decorationHandlers(context),
    webViewHandlers(context),
    embedHandlers(context),
    clipboardHandlers(),
    propertyHandlers(context),
    actionHandlers(context),
    secretHandlers(),
    progressHandlers(context),
    statusBarHandlers(context),
    workspaceHandlers(context),
    providerHandlers(context),
    iconHandlers(),
    audioHandlers(context),
    templateHandlers(context),
    licensingHandlers(),
    buildToolHandlers(context),
    runHandlers(context),
    debugHandlers(context),
    syntaxTreeHandlers(context)
  ).fold(emptyMap()) { handlers, area -> handlers + area }

package com.avi12.intellijsvelte.ide

import com.avi12.intellijsvelte.actions.actionHandlers
import com.avi12.intellijsvelte.audio.audioHandlers
import com.avi12.intellijsvelte.buildsystem.buildSystemHandlers
import com.avi12.intellijsvelte.buildtool.buildToolHandlers
import com.avi12.intellijsvelte.capabilities.capabilityHandlers
import com.avi12.intellijsvelte.clipboard.clipboardHandlers
import com.avi12.intellijsvelte.debug.process.debugHandlers
import com.avi12.intellijsvelte.decorations.decorationHandlers
import com.avi12.intellijsvelte.dialogs.dialogHandlers
import com.avi12.intellijsvelte.diff.diffHandlers
import com.avi12.intellijsvelte.documents.documentHandlers
import com.avi12.intellijsvelte.editor.editorHandlers
import com.avi12.intellijsvelte.embeds.embedHandlers
import com.avi12.intellijsvelte.gate.trustHandlers
import com.avi12.intellijsvelte.harness.ideTestHandlers
import com.avi12.intellijsvelte.icons.iconHandlers
import com.avi12.intellijsvelte.indexes.indexHandlers
import com.avi12.intellijsvelte.language.providers.providerHandlers
import com.avi12.intellijsvelte.licensing.licensingHandlers
import com.avi12.intellijsvelte.notifications.notificationHandlers
import com.avi12.intellijsvelte.progress.progressHandlers
import com.avi12.intellijsvelte.properties.propertyHandlers
import com.avi12.intellijsvelte.run.runHandlers
import com.avi12.intellijsvelte.secrets.secretHandlers
import com.avi12.intellijsvelte.settings.settingsHandlers
import com.avi12.intellijsvelte.statusbar.statusBarHandlers
import com.avi12.intellijsvelte.templates.templateHandlers
import com.avi12.intellijsvelte.terminal.terminalHandlers
import com.avi12.intellijsvelte.tree.syntaxTreeHandlers
import com.avi12.intellijsvelte.ui.widgets.canvas.canvasHandlers
import com.avi12.intellijsvelte.web.badge.badgeHandlers
import com.avi12.intellijsvelte.web.bookmarks.bookmarksHandlers
import com.avi12.intellijsvelte.web.commands.commandsHandlers
import com.avi12.intellijsvelte.web.downloads.downloadsHandlers
import com.avi12.intellijsvelte.web.files.filesHandlers
import com.avi12.intellijsvelte.web.media.mediaHandlers
import com.avi12.intellijsvelte.web.offscreen.offscreenHandlers
import com.avi12.intellijsvelte.web.panels.panelsHandlers
import com.avi12.intellijsvelte.web.pictureinpicture.pictureInPictureHandlers
import com.avi12.intellijsvelte.web.printing.printingHandlers
import com.avi12.intellijsvelte.web.runtime.runtimeHandlers
import com.avi12.intellijsvelte.web.screens.screensHandlers
import com.avi12.intellijsvelte.web.storage.storageHandlers
import com.avi12.intellijsvelte.web.tabs.tabsHandlers
import com.avi12.intellijsvelte.webview.webViewHandlers
import com.avi12.intellijsvelte.workspace.referenceHandlers
import com.avi12.intellijsvelte.workspace.workspaceHandlers

/** Every IDE message the app can send, by type: each area's handlers come from its own package. A new area is one line. */
internal fun ideHandlers(context: IdeContext): Map<String, IdeHandler> =
  listOf(
    notificationHandlers(context),
    settingsHandlers(context),
    dialogHandlers(context),
    editorHandlers(context),
    documentHandlers(context),
    decorationHandlers(context),
    webViewHandlers(context),
    canvasHandlers(context),
    embedHandlers(context),
    clipboardHandlers(),
    propertyHandlers(context),
    actionHandlers(context),
    secretHandlers(),
    progressHandlers(context),
    statusBarHandlers(context),
    workspaceHandlers(),
    providerHandlers(context),
    iconHandlers(),
    audioHandlers(context),
    templateHandlers(context),
    licensingHandlers(),
    buildToolHandlers(context),
    runHandlers(context),
    buildSystemHandlers(context),
    debugHandlers(context),
    syntaxTreeHandlers(context),
    diffHandlers(context),
    capabilityHandlers(context),
    ideTestHandlers(context),
    context.downloadsHandlers(),
    context.tabsHandlers(),
    context.commandsHandlers(),
    context.storageHandlers(),
    context.trustHandlers(),
    context.filesHandlers(),
    context.bookmarksHandlers(),
    context.runtimeHandlers(),
    context.mediaHandlers(),
    context.badgeHandlers(),
    context.screensHandlers(),
    context.offscreenHandlers(),
    context.pictureInPictureHandlers(),
    context.printingHandlers(),
    context.panelsHandlers(),
    context.terminalHandlers()
  ).fold(emptyMap()) { handlers, area -> handlers + area }

/**
 * The IDE messages that may wait long for a capability, answered side by side instead of in the queue: in a project
 * that lacks it they take their whole limit, which would hold up every other call of the app. They end when the app
 * gives them up, or with the app that asked.
 */
internal fun concurrentHandlers(context: IdeContext): Map<String, IdeHandler> =
  indexHandlers(context) + referenceHandlers(context)

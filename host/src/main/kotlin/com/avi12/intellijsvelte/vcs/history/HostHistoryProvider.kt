package com.avi12.intellijsvelte.vcs.history

import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.vcs.HostVcs
import com.avi12.intellijsvelte.vcs.requests.VcsRequests
import com.avi12.intellijsvelte.vcs.requests.VcsTimeout
import com.avi12.intellijsvelte.vcs.requests.historyOf
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.vcs.FilePath
import com.intellij.openapi.vcs.ProjectLevelVcsManager
import com.intellij.openapi.vcs.history.DiffFromHistoryHandler
import com.intellij.openapi.vcs.history.VcsAppendableHistorySessionPartner
import com.intellij.openapi.vcs.history.VcsDependentHistoryComponents
import com.intellij.openapi.vcs.history.VcsFileRevision
import com.intellij.openapi.vcs.history.VcsHistoryProvider
import com.intellij.openapi.vcs.history.VcsHistorySession
import com.intellij.openapi.vfs.VirtualFile
import javax.swing.JComponent

/** "Show History" through the app's `history`. */
internal class HostHistoryProvider(
  private val vcs: HostVcs,
  private val requests: VcsRequests
) : VcsHistoryProvider {
  override fun getUICustomization(
    session: VcsHistorySession,
    forShortcutRegistration: JComponent
  ): VcsDependentHistoryComponents = VcsDependentHistoryComponents.createOnlyColumns(emptyArray())

  override fun getAdditionalActions(refresher: Runnable): Array<AnAction> = emptyArray()

  override fun isDateOmittable(): Boolean = false

  override fun getHelpId(): String? = null

  override fun createSessionFor(filePath: FilePath): VcsHistorySession = HostHistorySession(revisionsOf(filePath))

  override fun reportAppendableHistory(
    path: FilePath,
    partner: VcsAppendableHistorySessionPartner
  ) {
    val revisions = revisionsOf(path)
    partner.reportCreatedEmptySession(HostHistorySession(emptyList()))
    revisions.forEach(partner::acceptRevision)
  }

  override fun supportsHistoryForDirectories(): Boolean = false

  override fun getHistoryDiffHandler(): DiffFromHistoryHandler? = null

  override fun canShowHistoryFor(file: VirtualFile): Boolean = !file.isDirectory

  private fun revisionsOf(filePath: FilePath): List<VcsFileRevision> {
    val root = ProjectLevelVcsManager.getInstance(vcs.project).getVcsRootFor(filePath) ?: return emptyList()
    val answer =
      requests.ask(
        MessageType.VCS_HISTORY,
        VcsTimeout.READ,
        Field.ROOT to root.path.toJson(),
        Field.PATH to filePath.path.toJson()
      )
    return historyOf(answer).map(::HostFileRevision)
  }
}

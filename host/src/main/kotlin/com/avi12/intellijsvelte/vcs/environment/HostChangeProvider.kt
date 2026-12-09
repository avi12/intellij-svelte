package com.avi12.intellijsvelte.vcs.environment

import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.vcs.HostVcs
import com.avi12.intellijsvelte.vcs.history.HostBaseRevision
import com.avi12.intellijsvelte.vcs.requests.BaseContents
import com.avi12.intellijsvelte.vcs.requests.FileChange
import com.avi12.intellijsvelte.vcs.requests.FileChangeStatus
import com.avi12.intellijsvelte.vcs.requests.VcsRequests
import com.avi12.intellijsvelte.vcs.requests.VcsTimeout
import com.avi12.intellijsvelte.vcs.requests.fileChangesOf
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.progress.ProgressIndicator
import com.intellij.openapi.vcs.FileStatus
import com.intellij.openapi.vcs.ProjectLevelVcsManager
import com.intellij.openapi.vcs.changes.Change
import com.intellij.openapi.vcs.changes.ChangeListManagerGate
import com.intellij.openapi.vcs.changes.ChangeProvider
import com.intellij.openapi.vcs.changes.ChangelistBuilder
import com.intellij.openapi.vcs.changes.CurrentContentRevision
import com.intellij.openapi.vcs.changes.VcsDirtyScope
import com.intellij.vcsUtil.VcsUtil

private fun filePathOf(path: String) = VcsUtil.getFilePath(path, false)

private fun statusOf(status: FileChangeStatus): FileStatus =
  when (status) {
    FileChangeStatus.ADDED -> FileStatus.ADDED
    FileChangeStatus.DELETED -> FileStatus.DELETED
    FileChangeStatus.MODIFIED, FileChangeStatus.MOVED -> FileStatus.MODIFIED
  }

/** Fills the Commit window with what the app says differs; the IDE calls it off the UI thread. */
internal class HostChangeProvider(
  private val vcs: HostVcs,
  private val requests: VcsRequests,
  private val contents: BaseContents
) : ChangeProvider {
  override fun getChanges(
    dirtyScope: VcsDirtyScope,
    builder: ChangelistBuilder,
    progress: ProgressIndicator,
    addGate: ChangeListManagerGate
  ) {
    contents.clear()
    if (!vcs.isActiveHere) {
      return
    }
    for (root in ProjectLevelVcsManager.getInstance(vcs.project).getRootsUnderVcs(vcs)) {
      progress.checkCanceled()
      val answer = requests.ask(MessageType.VCS_CHANGES, VcsTimeout.READ, Field.ROOT to root.path.toJson())
      fileChangesOf(answer)
        .filter { dirtyScope.belongsTo(filePathOf(it.path)) }
        .forEach { builder.processChange(changeOf(it), vcs.keyInstanceMethod) }
    }
  }

  override fun isModifiedDocumentTrackingRequired(): Boolean = true

  private fun changeOf(change: FileChange): Change {
    val before = change.beforePath?.let { HostBaseRevision(filePathOf(it), contents) }
    val after = change.afterPath?.let { CurrentContentRevision.create(filePathOf(it)) }
    return Change(before, after, statusOf(change.status))
  }
}

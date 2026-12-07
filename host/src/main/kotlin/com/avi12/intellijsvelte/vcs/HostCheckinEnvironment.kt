package com.avi12.intellijsvelte.vcs

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.vcs.FilePath
import com.intellij.openapi.vcs.ProjectLevelVcsManager
import com.intellij.openapi.vcs.VcsException
import com.intellij.openapi.vcs.changes.Change
import com.intellij.openapi.vcs.changes.CommitContext
import com.intellij.openapi.vcs.checkin.CheckinEnvironment
import com.intellij.openapi.vfs.VirtualFile

/** Commits through the app; the IDE calls it in a background task. */
internal class HostCheckinEnvironment(
  private val vcs: HostVcs,
  private val requests: VcsRequests
) : CheckinEnvironment {
  override fun getHelpId(): String? = null

  override fun getCheckinOperationName(): String = "Commit"

  override fun commit(
    changes: List<Change>,
    commitMessage: String,
    commitContext: CommitContext,
    feedback: MutableSet<in String>
  ): List<VcsException> =
    try {
      requests.ask(
        MessageType.VCS_COMMIT,
        VcsTimeout.WRITE,
        Field.MESSAGE to commitMessage.toJson(),
        Field.CHANGES to JsonArray(changes.mapNotNull(::requestOf))
      )
      vcs.readAgain()
      emptyList()
    } catch (failure: VcsException) {
      listOf(failure)
    }

  // No change is reported as missing or unversioned, so there is nothing to schedule
  override fun scheduleMissingFileForDeletion(files: List<FilePath>): List<VcsException> = emptyList()

  override fun scheduleUnversionedFilesForAddition(files: List<VirtualFile>): List<VcsException> = emptyList()

  override fun isRefreshAfterCommitNeeded(): Boolean = true

  private fun requestOf(change: Change): JsonValue? {
    val before = change.beforeRevision?.file
    val after = change.afterRevision?.file
    val file = after ?: before ?: return null
    val root = ProjectLevelVcsManager.getInstance(vcs.project).getVcsRootFor(file) ?: return null
    val status = FileChangeStatus.between(before?.path, after?.path)
    val previousPath = before?.path.takeIf { status == FileChangeStatus.MOVED }
    return FileChange(file.path, status, previousPath).toRequest(root.path)
  }
}

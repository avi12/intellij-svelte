package com.avi12.intellijsvelte.vcs.environment

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.vcs.HostVcs
import com.avi12.intellijsvelte.vcs.readAgain
import com.avi12.intellijsvelte.vcs.requests.VcsRequests
import com.avi12.intellijsvelte.vcs.requests.VcsTimeout
import com.avi12.intellijsvelte.vcs.requests.changeRequestOf
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.vcs.FilePath
import com.intellij.openapi.vcs.VcsException
import com.intellij.openapi.vcs.changes.Change
import com.intellij.openapi.vcs.rollback.RollbackEnvironment
import com.intellij.openapi.vcs.rollback.RollbackProgressListener
import com.intellij.openapi.vfs.VfsUtil
import com.intellij.openapi.vfs.VirtualFile

/** "Rollback" through the app, which the IDE calls in a background task. */
internal class HostRollbackEnvironment(
  private val vcs: HostVcs,
  private val requests: VcsRequests
) : RollbackEnvironment {
  override fun getRollbackOperationName(): String = "Rollback"

  override fun rollbackChanges(
    changes: List<Change>,
    vcsExceptions: MutableList<VcsException>,
    listener: RollbackProgressListener
  ) {
    try {
      requests.ask(
        MessageType.VCS_ROLLBACK,
        VcsTimeout.WRITE,
        Field.CHANGES to JsonArray(changes.mapNotNull { changeRequestOf(vcs.project, it) })
      )
      changes.forEach(listener::accept)
    } catch (failure: VcsException) {
      vcsExceptions += failure
      return
    }
    val folders =
      changes.mapNotNull { (it.afterRevision ?: it.beforeRevision)?.file?.virtualFileParent }.distinct()
    folders.forEach { VfsUtil.markDirtyAndRefresh(false, true, true, it) }
    vcs.readAgain()
  }

  // No file is reported as missing or as edited without a checkout
  override fun rollbackMissingFileDeletion(
    files: List<FilePath>,
    exceptions: MutableList<in VcsException>,
    listener: RollbackProgressListener
  ) = Unit

  override fun rollbackModifiedWithoutCheckout(
    files: List<VirtualFile>,
    exceptions: MutableList<in VcsException>,
    listener: RollbackProgressListener
  ) = Unit
}

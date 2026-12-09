package com.avi12.intellijsvelte.vcs.environment

import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.vcs.HostVcs
import com.avi12.intellijsvelte.vcs.readAgain
import com.avi12.intellijsvelte.vcs.requests.VcsRequests
import com.avi12.intellijsvelte.vcs.requests.VcsTimeout
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.options.Configurable
import com.intellij.openapi.progress.ProgressIndicator
import com.intellij.openapi.util.Ref
import com.intellij.openapi.vcs.FilePath
import com.intellij.openapi.vcs.ProjectLevelVcsManager
import com.intellij.openapi.vcs.VcsException
import com.intellij.openapi.vcs.update.FileGroup
import com.intellij.openapi.vcs.update.SequentialUpdatesContext
import com.intellij.openapi.vcs.update.UpdateEnvironment
import com.intellij.openapi.vcs.update.UpdateSession
import com.intellij.openapi.vcs.update.UpdatedFiles
import com.intellij.openapi.vfs.VirtualFile

private class HostUpdateSession(
  private val failures: List<VcsException>,
  private val onRefreshed: () -> Unit
) : UpdateSession {
  override fun getExceptions(): List<VcsException> = failures

  override fun onRefreshFilesCompleted() = onRefreshed()

  override fun isCanceled(): Boolean = false
}

/** "Update Project" through the app's `update`; the IDE calls it in a background task. */
internal class HostUpdateEnvironment(
  private val vcs: HostVcs,
  private val requests: VcsRequests
) : UpdateEnvironment {
  override fun fillGroups(updatedFiles: UpdatedFiles) = Unit

  override fun updateDirectories(
    contentRoots: Array<FilePath>,
    updatedFiles: UpdatedFiles,
    progressIndicator: ProgressIndicator,
    context: Ref<SequentialUpdatesContext>
  ): UpdateSession {
    val manager = ProjectLevelVcsManager.getInstance(vcs.project)
    val failures = mutableListOf<VcsException>()
    for (root in contentRoots.mapNotNull(manager::getVcsRootFor).distinct()) {
      progressIndicator.checkCanceled()
      update(root, updatedFiles)?.let(failures::add)
    }
    return HostUpdateSession(failures, vcs::readAgain)
  }

  override fun createConfigurable(files: Collection<FilePath>): Configurable? = null

  override fun validateOptions(roots: Collection<FilePath>): Boolean = true

  private fun update(
    root: VirtualFile,
    updatedFiles: UpdatedFiles
  ): VcsException? =
    try {
      val answer = requests.ask(MessageType.VCS_UPDATE, VcsTimeout.WRITE, Field.ROOT to root.path.toJson())
      val group = updatedFiles.getGroupById(FileGroup.UPDATED_ID)
      answer.member(Field.FILES).stringsOrEmpty().forEach { group?.add(it, vcs.keyInstanceMethod, null) }
      null
    } catch (failure: VcsException) {
      failure
    }
}

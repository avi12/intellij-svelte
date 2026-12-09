package com.avi12.intellijsvelte.vcs.history

import com.avi12.intellijsvelte.vcs.requests.FileHistoryEntry
import com.intellij.openapi.vcs.RepositoryLocation
import com.intellij.openapi.vcs.VcsException
import com.intellij.openapi.vcs.history.VcsAbstractHistorySession
import com.intellij.openapi.vcs.history.VcsFileRevision
import com.intellij.openapi.vcs.history.VcsHistorySession
import com.intellij.openapi.vcs.history.VcsRevisionNumber
import java.util.Date

/** One commit of a file's history, with the content the app gave for it. */
internal class HostFileRevision(
  private val entry: FileHistoryEntry
) : VcsFileRevision {
  override fun getRevisionNumber(): VcsRevisionNumber = HostRevision(entry.revision)

  override fun getRevisionDate(): Date = Date(entry.time)

  override fun getAuthor(): String = entry.author

  override fun getCommitMessage(): String = entry.message

  override fun getBranchName(): String? = null

  override fun getChangedRepositoryPath(): RepositoryLocation? = null

  override fun loadContent(): ByteArray =
    entry.content?.toByteArray() ?: throw VcsException("history() gave no content for ${entry.revision}")

  override fun getContent(): ByteArray = loadContent()
}

/** The commits of one file, newest first. */
internal class HostHistorySession(
  revisions: List<VcsFileRevision>
) : VcsAbstractHistorySession(revisions.toMutableList()) {
  override fun calcCurrentRevisionNumber(): VcsRevisionNumber? = revisionList.firstOrNull()?.revisionNumber

  override fun copy(): VcsHistorySession = HostHistorySession(revisionList)

  override fun hasLocalSource(): Boolean = true
}

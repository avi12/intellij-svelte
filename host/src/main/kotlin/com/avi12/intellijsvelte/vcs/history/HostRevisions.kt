package com.avi12.intellijsvelte.vcs.history

import com.avi12.intellijsvelte.vcs.requests.BaseContents
import com.intellij.openapi.vcs.FilePath
import com.intellij.openapi.vcs.VcsException
import com.intellij.openapi.vcs.changes.ContentRevision
import com.intellij.openapi.vcs.history.VcsRevisionNumber

private const val HEX = 16
private const val UNREAD = "base"

/** A revision of the app's version control: its own name of a commit, or a stamp of the content before. */
internal data class HostRevision(
  private val id: String
) : VcsRevisionNumber {
  override fun asString(): String = id

  override fun compareTo(other: VcsRevisionNumber): Int = id.compareTo(other.asString())

  companion object {
    /** Changes with the content, which is how the gutter knows to read the base again. */
    fun ofContent(content: String?): HostRevision = HostRevision(content?.hashCode()?.toUInt()?.toString(HEX) ?: UNREAD)
  }
}

/** A file as of the last commit, read from the app only when the IDE wants it. */
internal class HostBaseRevision(
  private val filePath: FilePath,
  private val contents: BaseContents
) : ContentRevision {
  override fun getContent(): String? = contents.of(filePath.path)

  override fun getFile(): FilePath = filePath

  override fun getRevisionNumber(): VcsRevisionNumber =
    try {
      HostRevision.ofContent(content)
    } catch (_: VcsException) {
      HostRevision.ofContent(null)
    }
}

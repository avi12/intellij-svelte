package com.avi12.intellijsvelte.vcs.history

import com.avi12.intellijsvelte.vcs.requests.BaseContents
import com.intellij.openapi.vcs.FilePath
import com.intellij.openapi.vcs.changes.ContentRevision
import com.intellij.openapi.vcs.diff.DiffProvider
import com.intellij.openapi.vcs.diff.ItemLatestState
import com.intellij.openapi.vcs.history.VcsRevisionNumber
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.vcsUtil.VcsUtil

/** The base of the gutter markers and of "Show Diff": the app's content before. */
internal class HostDiffProvider(
  private val contents: BaseContents
) : DiffProvider {
  override fun getCurrentRevision(file: VirtualFile): VcsRevisionNumber =
    createFileContent(HostRevision.ofContent(null), file).revisionNumber

  override fun getLastRevision(virtualFile: VirtualFile): ItemLatestState =
    getLastRevision(VcsUtil.getFilePath(virtualFile))

  override fun getLastRevision(filePath: FilePath): ItemLatestState =
    ItemLatestState(HostBaseRevision(filePath, contents).revisionNumber, true, false)

  override fun createFileContent(
    revisionNumber: VcsRevisionNumber,
    selectedFile: VirtualFile
  ): ContentRevision = HostBaseRevision(VcsUtil.getFilePath(selectedFile), contents)

  override fun getLatestCommittedRevision(vcsRoot: VirtualFile): VcsRevisionNumber? = null
}

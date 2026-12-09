package com.avi12.intellijsvelte.vcs.history

import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.vcs.HostVcs
import com.avi12.intellijsvelte.vcs.requests.FileHistoryEntry
import com.avi12.intellijsvelte.vcs.requests.VcsRequests
import com.avi12.intellijsvelte.vcs.requests.VcsTimeout
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.vcs.ProjectLevelVcsManager
import com.intellij.openapi.vcs.VcsException
import com.intellij.openapi.vcs.VcsKey
import com.intellij.openapi.vcs.annotate.AnnotationProvider
import com.intellij.openapi.vcs.annotate.FileAnnotation
import com.intellij.openapi.vcs.annotate.LineAnnotationAspect
import com.intellij.openapi.vcs.history.VcsFileRevision
import com.intellij.openapi.vcs.history.VcsRevisionNumber
import com.intellij.openapi.vfs.VirtualFile
import java.util.Date

/** "Annotate with Blame" through the app's `annotate`, one entry per line. */
internal class HostAnnotationProvider(
  private val vcs: HostVcs,
  private val requests: VcsRequests
) : AnnotationProvider {
  override fun annotate(file: VirtualFile): FileAnnotation {
    val root =
      ProjectLevelVcsManager.getInstance(vcs.project).getVcsRootFor(file)
        ?: throw VcsException("${file.path} is under no version control")
    val answer =
      requests.ask(
        MessageType.VCS_ANNOTATE,
        VcsTimeout.READ,
        Field.ROOT to root.path.toJson(),
        Field.PATH to file.path.toJson()
      )
    val lines =
      answer.member(Field.LINES).itemsOrEmpty().map { line ->
        FileHistoryEntry(
          line.member(Field.REVISION).stringOrNull().orEmpty(),
          line.member(Field.AUTHOR).stringOrNull().orEmpty(),
          line.member(Field.TIME).doubleOrNull()?.toLong() ?: 0L,
          line.member(Field.MESSAGE).stringOrNull().orEmpty(),
          null
        )
      }
    val document = FileDocumentManager.getInstance().getDocument(file)
    return HostFileAnnotation(vcs, file, document?.text.orEmpty(), lines)
  }

  // The app annotates the file as it is: it has no content of an older revision to annotate
  override fun annotate(
    file: VirtualFile,
    revision: VcsFileRevision
  ): FileAnnotation = annotate(file)
}

internal class HostFileAnnotation(
  private val owner: HostVcs,
  private val file: VirtualFile,
  private val content: String,
  private val lines: List<FileHistoryEntry>
) : FileAnnotation(owner.project) {
  private val aspects =
    arrayOf(
      aspect(lines, LineAnnotationAspect.REVISION, false) { it.revision },
      aspect(lines, LineAnnotationAspect.DATE, true) { formatDate(Date(it.time)) },
      aspect(lines, LineAnnotationAspect.AUTHOR, true) { it.author }
    )

  override fun getFile(): VirtualFile = file

  override fun getVcsKey(): VcsKey = HostVcs.keyFor(owner.name)

  override fun getAnnotatedContent(): String = content

  override fun getCurrentRevision(): VcsRevisionNumber? = revisions.firstOrNull()?.revisionNumber

  override fun getAspects(): Array<LineAnnotationAspect> = aspects.copyOf()

  override fun getLineCount(): Int = lines.size

  override fun getToolTip(lineNumber: Int): String? =
    lines.getOrNull(lineNumber)?.let { "${it.revision} ${it.author}\n${it.message}" }

  override fun getLineRevisionNumber(lineNumber: Int): VcsRevisionNumber? =
    lines.getOrNull(lineNumber)?.let { HostRevision(it.revision) }

  override fun getLineDate(lineNumber: Int): Date? = lines.getOrNull(lineNumber)?.let { Date(it.time) }

  /** Each commit once, newest first. */
  override fun getRevisions(): List<VcsFileRevision> =
    lines.distinctBy { it.revision }.sortedByDescending { it.time }.map(::HostFileRevision)
}

private fun HostFileAnnotation.aspect(
  lines: List<FileHistoryEntry>,
  aspectId: String,
  isShown: Boolean,
  value: (FileHistoryEntry) -> String
): LineAnnotationAspect {
  val annotation = this
  return object : LineAnnotationAspect {
    override fun getValue(line: Int): String = lines.getOrNull(line)?.let(value).orEmpty()

    override fun getTooltipText(line: Int): String = annotation.getToolTip(line).orEmpty()

    override fun getId(): String = aspectId

    override fun isShowByDefault(): Boolean = isShown
  }
}

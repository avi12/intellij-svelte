package com.avi12.intellijsvelte.rename

import com.avi12.intellijsvelte.documents.findFile
import com.intellij.openapi.editor.Document
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.ui.Messages
import com.intellij.psi.PsiDocumentManager
import com.intellij.usageView.UsageInfo
import com.intellij.usages.Usage
import com.intellij.usages.UsageInfo2UsageAdapter
import com.intellij.usages.UsageTarget
import com.intellij.usages.UsageViewManager
import com.intellij.usages.UsageViewPresentation

/**
 * Shows a rename's places in the IDE's usage view; its button applies them as [applyRename] does, unless a file was
 * edited since. On the UI thread.
 *
 * @return What went wrong, or null.
 */
internal fun previewRename(
  project: Project,
  current: Document,
  edits: List<FileEdit>,
  commandName: String
): String? {
  val documents = mutableMapOf<Document, String>()
  val usages =
    edits.map { (path, edit) ->
      val document =
        path?.let {
          findFile(it)?.let { file -> FileDocumentManager.getInstance().getDocument(file) }
            ?: return "No such file: $it"
        } ?: current
      documents[document] = document.text
      val file = PsiDocumentManager.getInstance(project).getPsiFile(document)
      val isInside = edit.end <= document.textLength
      val shown = file?.takeIf { isInside } ?: return "The edits of ${path ?: "this file"} do not fit it"
      UsageInfo2UsageAdapter(UsageInfo(shown, edit.start, edit.end))
    }
  val presentation =
    UsageViewPresentation().apply {
      tabText = commandName
      codeUsagesString = "Places to rename"
    }
  val view =
    UsageViewManager
      .getInstance(project)
      .showUsages(UsageTarget.EMPTY_ARRAY, usages.toTypedArray<Usage>(), presentation)
  view.addPerformOperationAction({
    val isUnedited = documents.all { (document, text) -> document.text == text }
    val failure =
      if (isUnedited) {
        applyRename(project, current, edits, commandName)
      } else {
        "A file was edited since the preview; rename again"
      }
    failure?.let { Messages.showErrorDialog(project, it, commandName) }
    view.close()
  }, commandName, "The rename cannot be made", "Do Refactor")
  return null
}

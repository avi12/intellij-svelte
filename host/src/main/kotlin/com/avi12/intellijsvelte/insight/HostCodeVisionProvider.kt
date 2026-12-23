package com.avi12.intellijsvelte.insight

import com.avi12.intellijsvelte.PRODUCT_NAME
import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.DocumentAnswers
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.process.onUiThread
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.codeInsight.codeVision.CodeVisionAnchorKind
import com.intellij.codeInsight.codeVision.CodeVisionEntry
import com.intellij.codeInsight.codeVision.CodeVisionRelativeOrdering
import com.intellij.codeInsight.codeVision.ui.model.ClickableTextCodeVisionEntry
import com.intellij.codeInsight.codeVision.ui.model.TextCodeVisionEntry
import com.intellij.codeInsight.hints.codeVision.DaemonBoundCodeVisionProvider
import com.intellij.codeInsight.hints.codeVision.ModificationStampUtil
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.editor.EditorFactory
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.TextRange
import com.intellij.psi.PsiFile

/** The setting of the first code vision entrypoint, which all of them share. */
private fun groupSetting(field: String): String? =
  LanguageKind.CODE_VISION.providers
    .firstOrNull()
    ?.settings
    ?.member(field)
    ?.stringOrNull()

@Service(Service.Level.PROJECT)
internal class CodeVisionAnswers(
  project: Project
) {
  val answers = DocumentAnswers(project, LanguageKind.CODE_VISION, CodeVisionItem::parseAll)
}

/** The IDE keeps its code vision until the file changes, so each editor is told to compute it anew. */
internal fun forgetCodeVision(project: Project) {
  onUiThread(project) {
    EditorFactory
      .getInstance()
      .allEditors
      .filter { it.project == project }
      .forEach(ModificationStampUtil::clearModificationStamp)
  }
}

/** The grey, clickable text of the app's code vision providers, computed in the highlighting pass. */
class HostCodeVisionProvider :
  DaemonBoundCodeVisionProvider,
  HostExtension {
  override val id: String get() = groupSetting(Field.GROUP_ID) ?: PRODUCT_NAME

  override val groupId: String get() = id

  override val name: String get() = groupSetting(Field.GROUP_NAME) ?: PRODUCT_NAME

  override val defaultAnchor: CodeVisionAnchorKind = CodeVisionAnchorKind.Top

  override val relativeOrderings: List<CodeVisionRelativeOrdering> =
    listOf(CodeVisionRelativeOrdering.CodeVisionRelativeOrderingLast)

  override fun computeForEditor(
    editor: Editor,
    file: PsiFile
  ): List<Pair<TextRange, CodeVisionEntry>> {
    val project = editor.project ?: return emptyList()
    val virtualFile = file.virtualFile ?: return emptyList()
    val answers = project.service<CodeVisionAnswers>().answers.of(virtualFile, editor.document)
    return answers.flatMap { answer ->
      answer.items.map { TextRange(it.start, it.end) to entryOf(project, answer.spec.provider, it) }
    }
  }

  private fun entryOf(
    project: Project,
    provider: String,
    item: CodeVisionItem
  ): CodeVisionEntry {
    val tooltip = item.tooltip.orEmpty()
    val clickId =
      item.clickId ?: return TextCodeVisionEntry(item.text, id, null, item.text, tooltip, emptyList())
    return ClickableTextCodeVisionEntry(
      item.text,
      id,
      { _, _ ->
        NodeQuery.request(
          project,
          MessageType.CODE_VISION_CLICK,
          jsonObject(Field.PROVIDER to provider.toJson(), Field.CLICK_ID to clickId.toJson())
        )
      },
      null,
      item.text,
      tooltip,
      emptyList()
    )
  }
}

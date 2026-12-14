package com.avi12.intellijsvelte.hierarchy

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.coveredPath
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile
import com.intellij.psi.PsiManager

private const val ANSWER_TIMEOUT_MS = 10_000L

/** The two hierarchies, as an entrypoint's `kinds` names them. */
internal enum class HierarchyKind(
  val wireName: String
) {
  TYPE("type"),
  CALL("call")
}

/** The first entrypoint that covers the file and has this hierarchy. */
internal fun hierarchyFor(
  file: PsiFile,
  kind: HierarchyKind
): ProviderSpec? =
  LanguageKind.HIERARCHY.covering(file.project, file.coveredPath).firstOrNull {
    kind.wireName in it.settings.member(Field.KINDS).stringsOrEmpty()
  }

/** The element an item opens: the token at its offset, else its file. Needs read access. */
internal fun elementOf(
  project: Project,
  entry: HierarchyEntry
): PsiElement? {
  val virtual = LocalFileSystem.getInstance().findFileByPath(entry.path) ?: return null
  val file = PsiManager.getInstance(project).findFile(virtual) ?: return null
  return file.findElementAt(entry.offset) ?: file
}

/** Asks one hierarchy entrypoint; off the UI thread, under a progress that may cancel. */
internal class HierarchyQueries(
  private val project: Project,
  private val spec: ProviderSpec
) {
  /** The item the app sees at [element]. Needs read access. */
  fun prepare(element: PsiElement): HierarchyEntry? {
    val file = element.containingFile ?: return null
    val virtual = file.originalFile.virtualFile ?: return null
    val document = FileDocumentManager.getInstance().getDocument(virtual) ?: return null
    val step = mapOf(Field.STEP to HierarchyStep.PREPARE.wireName.toJson())
    val request = DocumentSnapshot.of(virtual, document).toRequest(spec.provider, element.textOffset, step)
    return ask(request).firstOrNull()
  }

  fun neighbors(
    entry: HierarchyEntry,
    step: HierarchyStep
  ): List<HierarchyEntry> =
    ask(
      jsonObject(
        Field.PROVIDER to spec.provider.toJson(),
        Field.STEP to step.wireName.toJson(),
        Field.ITEM to entry.raw
      )
    )

  private fun ask(request: JsonValue): List<HierarchyEntry> {
    val answer = NodeQuery.request(project, MessageType.HIERARCHY, request)
    return NodeQuery.await(answer, ANSWER_TIMEOUT_MS)?.let(HierarchyEntry::parseAll).orEmpty()
  }
}

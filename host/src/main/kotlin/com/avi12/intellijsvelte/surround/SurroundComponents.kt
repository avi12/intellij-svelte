package com.avi12.intellijsvelte.surround

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.coveredPath
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.psi.PsiDocumentManager
import com.intellij.psi.PsiFile
import java.util.concurrent.CompletableFuture
import java.util.concurrent.TimeUnit

private const val WAIT_MS = 300L

/**
 * The components the app offers around a selection, one Surround With entry each. The platform asks for the list
 * synchronously when the user presses Surround With, so every provider is asked at once and waited for at most
 * [WAIT_MS] altogether; a provider that is late or fails adds nothing.
 */
internal object SurroundComponents {
  fun offered(
    file: PsiFile,
    startOffset: Int,
    endOffset: Int
  ): List<HostSurrounder> {
    val project = file.project
    val virtualFile = file.virtualFile ?: return emptyList()
    val document = PsiDocumentManager.getInstance(project).getDocument(file) ?: return emptyList()
    val specs = LanguageKind.SURROUND.covering(project, file.coveredPath).filter(::hasComponents)
    if (specs.isEmpty()) {
      return emptyList()
    }
    val snapshot = DocumentSnapshot.of(virtualFile, document)
    val extras =
      mapOf(
        Field.START to startOffset.toJson(),
        Field.EXPRESSION to snapshot.text.substring(startOffset, endOffset).toJson()
      )
    val asked =
      specs.map { spec ->
        val request = snapshot.toRequest(spec.provider, endOffset, extras)
        spec to NodeQuery.request(project, MessageType.SURROUND_COMPONENTS, request)
      }
    val deadline = System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(WAIT_MS)
    return asked.flatMap { (spec, answer) -> surrounders(spec, answerOf(answer, deadline)) }
  }

  private fun hasComponents(spec: ProviderSpec): Boolean =
    spec.settings.member(Field.COMPONENTS).booleanOrNull() == true

  private fun answerOf(
    answer: CompletableFuture<JsonValue>,
    deadline: Long
  ): JsonValue? {
    val remaining = (deadline - System.nanoTime()).coerceAtLeast(0L)
    return runCatching { answer.get(remaining, TimeUnit.NANOSECONDS) }.getOrNull()
  }

  private fun surrounders(
    spec: ProviderSpec,
    answer: JsonValue?
  ): List<HostSurrounder> =
    answer?.itemsOrEmpty().orEmpty().mapNotNull { item ->
      val name = item.member(Field.NAME).stringOrNull()?.takeIf { it.isNotEmpty() } ?: return@mapNotNull null
      HostSurrounder(spec, name, item.member(Field.LABEL).stringOrNull() ?: "Surround with <$name>")
    }
}

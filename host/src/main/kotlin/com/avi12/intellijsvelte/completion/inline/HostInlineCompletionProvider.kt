package com.avi12.intellijsvelte.completion.inline

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.secrets.hostPluginId
import com.avi12.intellijsvelte.secrets.hostPluginName
import com.avi12.intellijsvelte.wire.Field
import com.intellij.codeInsight.inline.completion.InlineCompletionEvent
import com.intellij.codeInsight.inline.completion.InlineCompletionProvider
import com.intellij.codeInsight.inline.completion.InlineCompletionProviderID
import com.intellij.codeInsight.inline.completion.InlineCompletionProviderPresentation
import com.intellij.codeInsight.inline.completion.InlineCompletionRequest
import com.intellij.codeInsight.inline.completion.elements.InlineCompletionGrayTextElement
import com.intellij.codeInsight.inline.completion.suggestion.InlineCompletionSingleSuggestion
import com.intellij.codeInsight.inline.completion.suggestion.InlineCompletionSuggestion
import com.intellij.openapi.application.readAction
import com.intellij.openapi.editor.Editor
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.takeWhile

/**
 * The app's ghost text. The IDE cancels the coroutine on the next keystroke, which ends the wait for the pause in
 * typing or reaches the provider in Node. It holds no state, so an edit of it swaps in the running IDE.
 */
class HostInlineCompletionProvider :
  InlineCompletionProvider,
  HostExtension {
  override val id: InlineCompletionProviderID
    get() = InlineCompletionProviderID("$hostPluginId.inline-completion")

  // The IDE's own presentation names a provider by its id
  override val providerPresentation: InlineCompletionProviderPresentation
    get() = namedPresentation(hostPluginName)

  override fun isEnabled(event: InlineCompletionEvent): Boolean {
    val editor =
      when (event) {
        is InlineCompletionEvent.DocumentChange -> event.editor
        is InlineCompletionEvent.DirectCall -> event.editor
        else -> return false
      }
    return providersFor(editor).isNotEmpty()
  }

  override suspend fun getSuggestion(request: InlineCompletionRequest): InlineCompletionSuggestion {
    val editor = request.editor
    val project = editor.project ?: return InlineCompletionSuggestion.Empty
    val file = editor.virtualFile ?: return InlineCompletionSuggestion.Empty
    val specs = providersFor(editor)
    if (specs.isEmpty()) {
      return InlineCompletionSuggestion.Empty
    }
    val isAskedFor = request.event is InlineCompletionEvent.DirectCall
    if (!isAskedFor) {
      delay(specs.minOf(::debounceOf))
    }
    val document = request.document
    val snapshot = readAction { DocumentSnapshot.of(file, document) }
    val offset = request.endOffset.coerceIn(0, snapshot.text.length)
    val texts =
      specs.map { spec ->
        val requestId = "${request.requestId}:${spec.provider}"
        val data = snapshot.toRequest(spec.provider, offset, requestIdMember(requestId))
        inlineChunks(requestId, data) { type, message -> NodeQuery.request(project, type, message) }
      }
    var isShown = false
    val elements =
      firstWithText(texts)
        // Text for a document that changed before any of it showed belongs nowhere
        .takeWhile { isShown || document.modificationStamp == snapshot.version }
        .map {
          isShown = true
          InlineCompletionGrayTextElement(it)
        }
    return InlineCompletionSingleSuggestion.build(elements = elements)
  }

  private fun providersFor(editor: Editor): List<ProviderSpec> {
    val project = editor.project ?: return emptyList()
    val path = editor.virtualFile?.path ?: return emptyList()
    return LanguageKind.INLINE_COMPLETION.covering(project, path)
  }

  private fun debounceOf(spec: ProviderSpec): Long =
    spec.settings
      .member(Field.DEBOUNCE_MS)
      .intOrNull()
      ?.toLong() ?: DEFAULT_DEBOUNCE_MS

  private companion object {
    const val DEFAULT_DEBOUNCE_MS = 150L
  }
}

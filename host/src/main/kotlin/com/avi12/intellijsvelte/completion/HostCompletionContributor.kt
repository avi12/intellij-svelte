package com.avi12.intellijsvelte.completion

import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.images.ImageIcons
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.Field
import com.intellij.codeInsight.completion.CompletionContributor
import com.intellij.codeInsight.completion.CompletionParameters
import com.intellij.codeInsight.completion.CompletionResultSet
import com.intellij.codeInsight.completion.InsertionContext
import com.intellij.codeInsight.completion.PrioritizedLookupElement
import com.intellij.codeInsight.lookup.LookupElement
import com.intellij.codeInsight.lookup.LookupElementBuilder
import javax.swing.Icon

/**
 * The app's suggestions. Completion already runs off the UI thread and is cancelled by the next keystroke, so this
 * asks every provider that covers the file at once and waits for each no longer than the provider's `timeoutMs`,
 * checking for that cancel as it waits; a provider that is late adds nothing this time.
 */
class HostCompletionContributor : CompletionContributor() {
  override fun fillCompletionVariants(
    parameters: CompletionParameters,
    result: CompletionResultSet
  ) {
    val file = parameters.originalFile.virtualFile ?: return
    val project = parameters.originalFile.project
    val specs = LanguageKind.COMPLETION.covering(project, file.name)
    if (specs.isEmpty()) {
      return
    }
    val snapshot = DocumentSnapshot.of(file, parameters.editor.document)
    val offset = parameters.offset.coerceIn(0, snapshot.text.length)
    val started = System.currentTimeMillis()
    val asked = specs.map { it to NodeQuery.ask(project, LanguageKind.COMPLETION, it, snapshot, offset) }
    val answers =
      asked.map { (spec, answer) ->
        val remaining = timeoutOf(spec) - (System.currentTimeMillis() - started)
        val items = NodeQuery.await(answer, remaining.coerceAtLeast(0))
        items?.let { CompletionItem.parseAll(it, snapshot.text, offset) }.orEmpty()
      }
    for (item in CompletionItem.merge(answers)) {
      result.withPrefixMatcher(item.prefix).addElement(prioritized(item))
    }
  }

  private fun timeoutOf(spec: ProviderSpec): Long =
    spec.settings
      .member(Field.TIMEOUT_MS)
      .intOrNull()
      ?.toLong() ?: DEFAULT_TIMEOUT_MS

  private fun prioritized(item: CompletionItem): LookupElement {
    val element = lookupElementOf(item)
    return item.priority?.let { PrioritizedLookupElement.withPriority(element, it) } ?: element
  }

  private fun lookupElementOf(item: CompletionItem): LookupElement =
    LookupElementBuilder
      .create(item, item.insertText.ifEmpty { item.label })
      .withPresentableText(item.label)
      .withLookupString(item.label)
      .withTypeText(item.detail)
      .withIcon(iconOf(item))
      .withInsertHandler { context, _ -> insert(context, item) }

  private fun iconOf(item: CompletionItem): Icon? =
    item.image?.let { ImageIcons.icon(it, ICON_SIZE, ICON_SIZE) } ?: item.fontFamily?.let(::FontSampleIcon)

  /**
   * By now the platform has put the lookup string where the typed prefix was. That stretch becomes the insert
   * text, and the rest of the replaced range goes too when it is still there (replacing with Tab removes it first).
   */
  private fun insert(
    context: InsertionContext,
    item: CompletionItem
  ) {
    val document = context.document
    val tailEnd = (context.tailOffset + item.tail.length).coerceAtMost(document.textLength)
    val hasTail = document.charsSequence.subSequence(context.tailOffset, tailEnd).toString() == item.tail
    val replacedEnd = tailEnd.takeIf { hasTail } ?: context.tailOffset
    document.replaceString(context.startOffset, replacedEnd, item.insertText)
    context.editor.caretModel.moveToOffset(context.startOffset + item.insertText.length)
    context.commitDocument()
  }

  private companion object {
    const val DEFAULT_TIMEOUT_MS = 150L
    const val ICON_SIZE = 16f
  }
}

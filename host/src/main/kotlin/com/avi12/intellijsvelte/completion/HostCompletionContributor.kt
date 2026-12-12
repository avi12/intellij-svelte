package com.avi12.intellijsvelte.completion

import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.Field
import com.intellij.codeInsight.completion.CompletionContributor
import com.intellij.codeInsight.completion.CompletionParameters
import com.intellij.codeInsight.completion.CompletionResultSet
import com.intellij.codeInsight.completion.InsertionContext
import com.intellij.codeInsight.completion.PrioritizedLookupElement
import com.intellij.codeInsight.lookup.LookupElement
import com.intellij.codeInsight.lookup.LookupElementBuilder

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
    val position = CompletionHostPosition.of(parameters)
    LOG.warn(
      "completion runs (temporary): file=${parameters.originalFile.name} lang=${parameters.originalFile.language} host=${position?.file?.name} offset=${position?.offset}"
    )
    position ?: return
    val file = position.file
    val project = parameters.originalFile.project
    val specs = LanguageKind.COMPLETION.covering(project, file.name)
    if (specs.isEmpty()) {
      return
    }
    val snapshot = DocumentSnapshot.of(file, position.document)
    val offset = position.offset.coerceIn(0, snapshot.text.length)
    val started = System.currentTimeMillis()
    val asked = specs.map { it to NodeQuery.ask(project, LanguageKind.COMPLETION, it, snapshot, offset) }
    val answers =
      asked.map { (spec, answer) ->
        val remaining = timeoutOf(spec) - (System.currentTimeMillis() - started)
        val items = NodeQuery.await(answer, remaining.coerceAtLeast(0))
        items?.let { CompletionItem.parseAll(it, snapshot.text, offset) }.orEmpty()
      }
    val (enriching, adding) = CompletionItem.merge(answers).partition { it.isEnrich }
    LOG.warn(
      "completion ${file.name}@$offset: ${answers.sumOf { it.size }} items from ${specs.size} providers in " +
        "${System.currentTimeMillis() - started} ms (budgets ${specs.map(::timeoutOf)}), ${enriching.size} enrich"
    )
    val priorities = CompletionRanking.priorities(adding + enriching)
    for (item in adding) {
      result.withPrefixMatcher(item.prefix).addElement(prioritize(lookupElementOf(item), item, priorities))
    }
    if (enriching.isNotEmpty()) {
      enrichPlatformRows(parameters, result, enriching, priorities)
    }
  }

  /**
   * Passes the IDE's own rows on with what the app adds to the one of the same name, so no name shows twice. An
   * item the IDE has no row for is shown as a row of its own. Needs this contributor to run first (plugin.xml).
   */
  private fun enrichPlatformRows(
    parameters: CompletionParameters,
    result: CompletionResultSet,
    enriching: List<CompletionItem>,
    priorities: Map<CompletionItem, Double>
  ) {
    val byName = enriching.associateBy { it.label }
    val enriched = mutableSetOf<String>()
    result.runRemainingContributors(parameters) { platform ->
      val row = platform.lookupElement
      val item = byName[row.lookupString]
      val isItemMissing = item == null
      if (isItemMissing) {
        result.passResult(platform)
        return@runRemainingContributors
      }
      enriched += item.label
      result.passResult(platform.withLookupElement(prioritize(EnrichedLookupElement(row, item), item, priorities)))
    }
    LOG.warn("completion enriched ${enriched.size} of ${enriching.size} rows")
    for (item in enriching.filter { it.label !in enriched }) {
      result.withPrefixMatcher(item.prefix).addElement(prioritize(lookupElementOf(item), item, priorities))
    }
  }

  private fun timeoutOf(spec: ProviderSpec): Long =
    spec.settings
      .member(Field.TIMEOUT_MS)
      .intOrNull()
      ?.toLong() ?: DEFAULT_TIMEOUT_MS

  private fun prioritize(
    element: LookupElement,
    item: CompletionItem,
    priorities: Map<CompletionItem, Double>
  ): LookupElement = priorities[item]?.let { PrioritizedLookupElement.withPriority(element, it) } ?: element

  private fun lookupElementOf(item: CompletionItem): LookupElement =
    LookupElementBuilder
      .create(item, item.insertText.ifEmpty { item.label })
      .withPresentableText(item.label)
      .withLookupString(item.label)
      .withTypeText(item.detail)
      .withIcon(item.icon)
      .withInsertHandler { context, _ -> insert(context, item) }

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
    val LOG =
      com.intellij.openapi.diagnostic.Logger
        .getInstance(HostCompletionContributor::class.java)
  }
}

package com.avi12.intellijsvelte.completion

import com.avi12.intellijsvelte.completion.html.HtmlAttributePosition
import com.avi12.intellijsvelte.completion.html.HtmlAttributeTable
import com.avi12.intellijsvelte.completion.html.HtmlPageRow
import com.avi12.intellijsvelte.completion.keywords.CssKeywordDocs
import com.avi12.intellijsvelte.completion.keywords.KeywordLookupElement
import com.avi12.intellijsvelte.extensions.HostExtension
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
import com.intellij.codeInsight.lookup.LookupElement
import com.intellij.codeInsight.lookup.LookupElementBuilder

/**
 * The app's suggestions. Completion already runs off the UI thread and is cancelled by the next keystroke, so this
 * asks every provider that covers the file at once and waits for each no longer than the provider's `timeoutMs`,
 * checking for that cancel as it waits; a provider that is late adds nothing this time.
 */
class HostCompletionContributor :
  CompletionContributor(),
  HostExtension {
  override fun fillCompletionVariants(
    parameters: CompletionParameters,
    result: CompletionResultSet
  ) {
    val position = CompletionHostPosition.of(parameters)
    position ?: return
    val file = position.file
    val project = parameters.originalFile.project
    val specs = LanguageKind.COMPLETION.covering(project, file.path)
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
    LOG.debug(
      "completion ${file.name}@$offset: ${answers.sumOf { it.size }} items from ${specs.size} providers in " +
        "${System.currentTimeMillis() - started} ms (budgets ${specs.map(::timeoutOf)}), ${enriching.size} enrich"
    )
    val priorities = CompletionRanking.priorities(adding + enriching)
    for (item in adding) {
      result.withPrefixMatcher(item.prefix).addElement(prioritize(lookupElementOf(item), item, priorities))
    }
    val property = CssKeywordDocs.propertyBefore(snapshot.text, offset)?.takeIf { CssKeywordDocs.bundled.covers(it) }
    val markup = HtmlAttributePosition.of(snapshot.text, offset)?.takeIf { HtmlAttributeTable.bundled.covers(it.tag) }
    val isPlatformTouched = enriching.isNotEmpty() || property != null || markup != null
    if (isPlatformTouched) {
      enrichPlatformRows(parameters, result, PlatformRows(enriching, priorities, property, markup))
    }
  }

  /**
   * Passes the IDE's own rows on with what the app adds to the one of the same name, so no name shows twice, and
   * with the page of a CSS keyword in a declaration's value. An item the IDE has no row for is shown as a row of its
   * own. Needs this contributor to run first (plugin.xml).
   */
  private fun enrichPlatformRows(
    parameters: CompletionParameters,
    result: CompletionResultSet,
    rows: PlatformRows
  ) {
    val byName = rows.enriching.associateBy { it.label }
    val enriched = mutableSetOf<String>()
    result.runRemainingContributors(parameters) { platform ->
      val row = platform.lookupElement
      val keyword =
        rows.property?.let { CssKeywordDocs.bundled.page(it, row.lookupString) }
          ?: rows.markup?.let { HtmlPageRow.of(it, row.lookupString) }
      // A row the IDE adds that an app has no item for (-webkit-grab) takes the picture of its unprefixed twin
      val item = byName[row.lookupString] ?: byName[VendorPrefix.twin(row.lookupString)]
      val isItemMissing = item == null
      if (isItemMissing) {
        val passed = keyword?.let { platform.withLookupElement(KeywordLookupElement(row, it)) } ?: platform
        result.passResult(passed)
        return@runRemainingContributors
      }
      enriched += item.label
      val element = prioritize(EnrichedLookupElement(row, item, keyword), item, rows.priorities)
      result.passResult(platform.withLookupElement(element))
    }
    for (item in rows.enriching.filter { it.label !in enriched }) {
      result.withPrefixMatcher(item.prefix).addElement(prioritize(lookupElementOf(item), item, rows.priorities))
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
  ): LookupElement = CompletionRanking.prioritized(element, priorities[item])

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

/** What the IDE's own rows get: the app's items of the same name, their ranking, and the property of a CSS value. */
private data class PlatformRows(
  val enriching: List<CompletionItem>,
  val priorities: Map<CompletionItem, Double>,
  val property: String?,
  val markup: HtmlAttributePosition?
)

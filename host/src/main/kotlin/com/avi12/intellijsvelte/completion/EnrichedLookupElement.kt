package com.avi12.intellijsvelte.completion

import com.avi12.intellijsvelte.completion.keywords.KeywordPage
import com.intellij.codeInsight.lookup.LookupElement
import com.intellij.codeInsight.lookup.LookupElementDecorator
import com.intellij.codeInsight.lookup.LookupElementPresentation
import com.intellij.codeInsight.lookup.LookupElementRenderer

/** The IDE's own row with what an app's suggestion of the same name adds: its grey text, icon and documentation. */
internal class EnrichedLookupElement(
  delegate: LookupElement,
  val item: CompletionItem,
  val keyword: KeywordPage? = null
) : LookupElementDecorator<LookupElement>(delegate) {
  /**
   * The app's suggestion, not the IDE row's symbol: the platform asks a row's symbol for documentation before any
   * documentation provider, so a row that kept its symbol showed the IDE's page (often empty) instead of the app's.
   */
  override fun getObject(): Any = item

  override fun renderElement(presentation: LookupElementPresentation) {
    super.renderElement(presentation)
    enrich(presentation)
  }

  /**
   * A row whose language service fills its icon lazily is drawn by that renderer after [renderElement], which would
   * put its own icon back, so the enrichment runs after it too.
   */
  override fun getExpensiveRenderer(): LookupElementRenderer<out LookupElement>? {
    val inner = super.getExpensiveRenderer() ?: return null
    return EnrichingRenderer(inner, ::enrich)
  }

  private fun enrich(presentation: LookupElementPresentation) {
    item.detail?.let { presentation.typeText = it }
    val icon = item.icon ?: keyword?.fontFamily?.let(::FontSampleIcon)
    icon?.let { presentation.icon = it }
  }
}

private class EnrichingRenderer(
  private val inner: LookupElementRenderer<out LookupElement>,
  private val enrich: (LookupElementPresentation) -> Unit
) : LookupElementRenderer<LookupElement>() {
  override fun renderElement(
    element: LookupElement,
    presentation: LookupElementPresentation
  ) {
    (inner as? LookupElementRenderer<LookupElement>)?.renderElement(element, presentation)
    enrich(presentation)
  }
}

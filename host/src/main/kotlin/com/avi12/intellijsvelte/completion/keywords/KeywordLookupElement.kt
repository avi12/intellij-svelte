package com.avi12.intellijsvelte.completion.keywords

import com.avi12.intellijsvelte.completion.FontSampleIcon
import com.intellij.codeInsight.lookup.LookupElement
import com.intellij.codeInsight.lookup.LookupElementDecorator
import com.intellij.codeInsight.lookup.LookupElementPresentation

/** The page of an IDE row's CSS keyword, which the row's own symbol may leave empty; [url] is the page it links. */
internal data class KeywordPage(
  val title: String,
  val html: String,
  val url: String,
  val link: String,
  val fontFamily: String? = null
)

/**
 * The IDE's own row of a CSS keyword with the framework's page of it. Its object is the page, since the platform asks
 * a row's symbol for documentation before any documentation provider; the IDE row still draws and inserts itself.
 */
internal class KeywordLookupElement(
  delegate: LookupElement,
  private val page: KeywordPage
) : LookupElementDecorator<LookupElement>(delegate) {
  override fun getObject(): Any = page

  override fun renderElement(presentation: LookupElementPresentation) {
    super.renderElement(presentation)
    val family = page.fontFamily ?: return
    val hasIcon = presentation.icon != null
    if (!hasIcon) {
      presentation.icon = FontSampleIcon(family)
    }
  }
}

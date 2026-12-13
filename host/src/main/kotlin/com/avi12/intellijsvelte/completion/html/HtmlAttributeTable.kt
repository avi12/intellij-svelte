package com.avi12.intellijsvelte.completion.html

/** The table of the jar, read once. */
internal object HtmlAttributeTable {
  private const val RESOURCE = "/intellij-svelte/html-attributes.json"

  val bundled: HtmlAttributeDocs by lazy {
    val text =
      HtmlAttributeTable::class.java
        .getResource(RESOURCE)
        ?.readText()
        .orEmpty()
    HtmlAttributeDocs.parse(text)
  }
}

package com.avi12.intellijsvelte.completion

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.language.images.ImageSource
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class CompletionItemTest {
  private fun parse(json: String) = CompletionItem.parseAll(JsonReader(json).readDocument(), "say hello world", 7)

  @Test
  fun `the prefix is what was typed of the range and the tail is what follows the caret`() {
    val json =
      """{"items":[{"label":"help","insertText":"help()","replaceStart":4,"replaceEnd":9,"detail":"d",
        "image":{"svg":"<svg/>"},"fontFamily":"Arial","documentation":"<b>h</b>"}],"images":{}}"""
    assertEquals(
      listOf(CompletionItem("help", "help()", "hel", "lo", "d", ImageSource.Svg("<svg/>"), "Arial", "<b>h</b>")),
      parse(json)
    )
  }

  @Test
  fun `a suggestion with only a label inserts it at the caret`() {
    assertEquals(
      listOf(CompletionItem("help", "help", "", "", null, null, null, null)),
      parse("""{"items":[{"label":"help"}],"images":{}}""")
    )
  }

  @Test
  fun `sortText is read as it is written`() {
    assertEquals(
      listOf("0042"),
      parse("""{"items":[{"label":"a","sortText":"0042"}],"images":{}}""").map { it.sortText }
    )
  }

  @Test
  fun `enrich marks a suggestion that decorates the IDE's own row`() {
    val items = parse("""{"items":[{"label":"a","enrich":true},{"label":"b"}],"images":{}}""")
    assertEquals(listOf(true, false), items.map { it.isEnrich })
  }

  @Test
  fun `a range that does not hold the caret or leaves the text is dropped`() {
    val json =
      """{"items":[{"label":"a","replaceStart":8,"replaceEnd":9},{"label":"b","replaceStart":0,"replaceEnd":6},
        {"label":"c","replaceStart":4,"replaceEnd":99},{"label":""}],"images":{}}"""
    assertEquals(emptyList<CompletionItem>(), parse(json))
  }

  @Test
  fun `a suggestion takes the picture its id names from the ones the answer shares`() {
    val json =
      """{"items":[{"label":"a","imageId":"folder"},{"label":"b","imageId":"folder"},{"label":"c","imageId":"gone"}],
        "images":{"folder":{"svg":"<svg id=f/>"}}}"""
    assertEquals(
      listOf(ImageSource.Svg("<svg id=f/>"), ImageSource.Svg("<svg id=f/>"), null),
      parse(json).map { it.image }
    )
  }

  @Test
  fun `several providers give one list, in provider order, with a row two of them offer shown once`() {
    fun items(vararg labels: String): List<CompletionItem> {
      val rows = labels.joinToString(",") { """{"label":"$it"}""" }
      return parse("""{"items":[$rows],"images":{}}""")
    }

    val merged = CompletionItem.merge(listOf(items("a", "b"), items("b", "c")))
    assertEquals(listOf("a", "b", "c"), merged.map { it.label })
  }

  @Test
  fun `a priority is read and left out means none`() {
    val items = parse("""{"items":[{"label":"help","priority":5},{"label":"hello"}],"images":{}}""")
    assertEquals(listOf(5.0, null), items.map { it.priority })
  }
}

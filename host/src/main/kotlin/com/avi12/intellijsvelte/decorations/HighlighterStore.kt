package com.avi12.intellijsvelte.decorations

import com.intellij.openapi.editor.markup.RangeHighlighter

/** The highlighters the app added, by the id each set was given. Used on the UI thread only. */
internal class HighlighterStore {
  private val sets = HashMap<Int, List<RangeHighlighter>>()
  private var nextId = 0

  /** The id the next set will have, so what is drawn for the set can name it before the set exists. */
  fun reserveId(): Int {
    val id = nextId
    nextId += 1
    return id
  }

  fun add(
    id: Int,
    highlighters: List<RangeHighlighter>
  ) {
    sets[id] = highlighters
  }

  fun remove(id: Int) {
    sets.remove(id)?.forEach(RangeHighlighter::dispose)
  }

  fun clear() {
    sets.keys.toList().forEach(::remove)
  }
}

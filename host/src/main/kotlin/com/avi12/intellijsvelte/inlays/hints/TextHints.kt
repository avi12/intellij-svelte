package com.avi12.intellijsvelte.inlays.hints

import com.avi12.intellijsvelte.inlays.InlayItem
import com.intellij.codeInsight.hints.declarative.impl.DeclarativeInlayHintsPassFactory
import com.intellij.openapi.editor.Document
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.editor.RangeMarker
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Key

/** A hint and the marker that keeps its place while the text around it changes, until the next answer. */
private class PlacedHint(
  val marker: RangeMarker,
  val item: InlayItem
)

private val HINTS = Key.create<List<PlacedHint>>("intellij-svelte.textHints")

/** The latest text hints of each document, kept on the document so they go with it. */
internal object TextHints {
  /** The hints of [document] with where each now sits; read in a read action. */
  fun of(document: Document): List<Pair<Int, InlayItem>> =
    document
      .getUserData(HINTS)
      .orEmpty()
      .filter { it.marker.isValid }
      .map { it.marker.startOffset to it.item }

  /**
   * Keeps [items] as the hints of [document], whose text they were asked for, and has the IDE draw them in
   * [editors]; the same answer again changes nothing. Called on the UI thread.
   */
  fun show(
    project: Project,
    document: Document,
    items: List<InlayItem>,
    editors: List<Editor>
  ) {
    val old = document.getUserData(HINTS).orEmpty()
    val isSame = old.map { it.item } == items
    if (isSame) {
      return
    }
    val placed = items.map { PlacedHint(document.createRangeMarker(it.offset, it.offset), it) }
    document.putUserData(HINTS, placed.ifEmpty { null })
    old.forEach { it.marker.dispose() }
    editors.forEach { DeclarativeInlayHintsPassFactory.scheduleRecompute(it, project) }
  }
}

package com.avi12.intellijsvelte.embeds

import com.intellij.openapi.Disposable
import com.intellij.openapi.editor.Inlay
import com.intellij.openapi.util.Disposer

/** The embeds the app placed, by the id each was given. Used on the UI thread only. */
internal class EmbedStore {
  private class Entry(
    var block: Inlay<*>,
    val panel: EmbedPanel,
    val onGone: () -> Unit
  )

  private val embeds = HashMap<Int, Entry>()

  /** The embeds that stay in view, by id. */
  val stickies = HashMap<Int, StickyEmbed>()
  private var nextId = 0

  /** Keeps an embed until it is removed here or goes with its editor, whichever is first. */
  fun add(
    block: Inlay<*>,
    panel: EmbedPanel,
    onGone: () -> Unit
  ): Int {
    val id = nextId
    nextId += 1
    val entry = Entry(block, panel, onGone)
    embeds[id] = entry
    watch(id, entry, block)
    return id
  }

  fun blockOf(id: Int): Inlay<*>? = embeds[id]?.block

  fun panelOf(id: Int): EmbedPanel? = embeds[id]?.panel

  /** Hands an embed to a new block; the old block goes without ending the embed. */
  fun replace(
    id: Int,
    block: Inlay<*>
  ) {
    val entry = embeds[id] ?: return
    val old = entry.block
    entry.block = block
    watch(id, entry, block)
    Disposer.dispose(old)
  }

  fun remove(id: Int) {
    embeds[id]?.block?.let(Disposer::dispose)
  }

  fun clear() {
    embeds.keys.toList().forEach(::remove)
  }

  private fun watch(
    id: Int,
    entry: Entry,
    block: Inlay<*>
  ) {
    val onDispose =
      Disposable {
        val isCurrentBlock = entry.block === block
        if (isCurrentBlock) {
          embeds.remove(id)
          stickies.remove(id)
          entry.onGone()
        }
      }
    Disposer.register(block, onDispose)
  }
}

package com.avi12.intellijsvelte.ui.widgets.canvas.effects

import java.awt.image.BufferedImage

private const val BYTES_PER_PIXEL = 4
private const val BUDGET_BYTES = 16L * 1024 * 1024
private const val LARGEST_SHARE = 4
private const val CAPACITY = 16
private const val LOAD = 0.75f

/** What the pixels of a drawing turned into: the filtered picture and the shadow under it. */
internal class EffectResult(
  val picture: BufferedImage,
  val shadow: BufferedImage?
)

/** A drawing and everything that decides what its effects give. */
internal class EffectKey(
  private val pixels: IntArray,
  private val width: Int,
  private val settings: Any
) {
  private val hash = 31 * (31 * pixels.contentHashCode() + width) + settings.hashCode()

  val bytes: Long get() = pixels.size.toLong() * BYTES_PER_PIXEL

  /** A key that keeps its own pixels, for a drawing buffer that is used again. */
  fun kept() = EffectKey(pixels.copyOf(), width, settings)

  override fun hashCode(): Int = hash

  override fun equals(other: Any?): Boolean {
    val key = other as? EffectKey ?: return false
    val isSameShape = key.width == width && key.settings == settings
    return isSameShape && key.pixels.contentEquals(pixels)
  }
}

/** The latest effects, within a budget of memory: a drawing that repeats is not blurred again. */
internal class EffectCache(
  private val budget: Long = BUDGET_BYTES
) {
  private val entries = LinkedHashMap<EffectKey, EffectResult>(CAPACITY, LOAD, true)
  var size = 0L
    private set

  fun get(
    key: EffectKey,
    make: () -> EffectResult
  ): EffectResult {
    entries[key]?.let { return it }
    val made = make()
    val cost = costOf(key, made)
    val isTooLarge = cost > budget / LARGEST_SHARE
    if (isTooLarge) {
      return made
    }
    entries[key.kept()] = made
    size += cost
    val oldest = entries.entries.iterator()
    var isOver = size > budget
    while (isOver) {
      val entry = oldest.next()
      size -= costOf(entry.key, entry.value)
      oldest.remove()
      isOver = size > budget
    }
    return made
  }

  // The key's pixels, the picture and the shadow are each as large
  private fun costOf(
    key: EffectKey,
    result: EffectResult
  ) = key.bytes * (2 + (1.takeIf { result.shadow != null } ?: 0))
}

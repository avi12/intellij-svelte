package com.avi12.intellijsvelte.ui.style.grid

import com.avi12.intellijsvelte.ui.style.length.Length
import com.avi12.intellijsvelte.ui.style.length.callOrNull
import com.avi12.intellijsvelte.ui.style.length.splitTop

/** How large one side of a track's range is. */
internal sealed interface Breadth {
  data class Sized(
    val length: Length
  ) : Breadth

  /** A share of what the other tracks leave. */
  data class Flexible(
    val share: Double
  ) : Breadth

  /** As large as its content, and `fit-content()` holds it at [limit]. */
  data class Fitted(
    val limit: Length
  ) : Breadth

  data object Automatic : Breadth

  data object LeastContent : Breadth

  data object MostContent : Breadth
}

/** One column or row of a grid, between [least] and [most]. */
internal data class Track(
  val least: Breadth = Breadth.Automatic,
  val most: Breadth = Breadth.Automatic
) {
  val share: Double?
    get() = (most as? Breadth.Flexible)?.share

  companion object {
    fun read(text: String): Track? {
      val call = text.callOrNull()
      return when (call?.name) {
        "minmax" -> range(call.arguments.map(::breadth))
        "fit-content" -> Length.read(call.argument)?.let { Track(Breadth.Automatic, Breadth.Fitted(it)) }
        else -> breadth(text)?.let(::alone)
      }
    }

    private fun range(sides: List<Breadth?>): Track? {
      val least = sides.firstOrNull() ?: return null
      return sides.lastOrNull()?.let { Track(least, it) }
    }

    private fun alone(breadth: Breadth) =
      when (breadth) {
        is Breadth.Flexible -> Track(Breadth.Automatic, breadth)
        else -> Track(breadth, breadth)
      }

    private fun breadth(text: String): Breadth? =
      when (text) {
        "auto" -> {
          Breadth.Automatic
        }

        "min-content" -> {
          Breadth.LeastContent
        }

        "max-content" -> {
          Breadth.MostContent
        }

        else -> {
          text
            .removeSuffix("fr")
            .takeIf { it != text }
            ?.toDoubleOrNull()
            ?.let(Breadth::Flexible)
            ?: Length.read(text)?.let(Breadth::Sized)
        }
      }
  }
}

/** One entry of a track list. */
internal sealed interface TrackEntry {
  data class One(
    val track: Track
  ) : TrackEntry

  /** What the line before the next track is called. */
  data class Names(
    val names: List<String>
  ) : TrackEntry

  /** `repeat(auto-fill, ...)`, whose count the room decides; [isFitted] closes the tracks nothing is in. */
  data class Repeated(
    val entries: List<TrackEntry>,
    val isFitted: Boolean
  ) : TrackEntry
}

/** `grid-template-columns` or `grid-template-rows`; with [isSubgrid] the tracks are the parent grid's. */
internal data class TrackList(
  val entries: List<TrackEntry> = emptyList(),
  val isSubgrid: Boolean = false
) {
  val isEmpty: Boolean
    get() = entries.isEmpty() && !isSubgrid

  companion object {
    /** The engine's list: a track, a `[line name]`, an automatic repeat or `subgrid` in each item. */
    fun read(items: List<String>): TrackList = TrackList(items.mapNotNull(::entry), items.firstOrNull() == "subgrid")

    private fun entry(text: String): TrackEntry? {
      val repeat = text.callOrNull()?.takeIf { it.name == "repeat" }
      return when {
        text.startsWith('[') -> TrackEntry.Names(text.removeSurrounding("[", "]").splitTop(' '))
        repeat != null -> repeated(repeat.argument)
        else -> Track.read(text)?.let(TrackEntry::One)
      }
    }

    // `auto-fit, [a] 100px`
    private fun repeated(argument: String) =
      TrackEntry.Repeated(
        argument.substringAfter(',').splitTop(' ').mapNotNull(::entry),
        isFitted = argument.substringBefore(',') == "auto-fit"
      )
  }
}

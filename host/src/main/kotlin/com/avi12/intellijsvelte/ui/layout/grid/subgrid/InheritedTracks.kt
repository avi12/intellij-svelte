package com.avi12.intellijsvelte.ui.layout.grid.subgrid

import com.avi12.intellijsvelte.ui.layout.grid.tracks.AxisTracks
import java.awt.Component
import javax.swing.JComponent

private const val INHERITED_TRACKS = "intellij-svelte.inheritedTracks"

/** The tracks of a parent grid a subgrid is on, along one axis. */
internal class InheritedAxis(
  val count: Int,
  /** The parent's lines around and between those tracks by name, 0 being where the subgrid starts. */
  val names: Map<String, List<Int>>,
  /** Where the tracks are in the subgrid's own content, once the parent has sized them. */
  val tracks: AxisTracks? = null
)

/** What a grid that is a child of a grid takes of it: the tracks it is on, for each axis that says `subgrid`. */
internal data class InheritedTracks(
  val columns: InheritedAxis? = null,
  val rows: InheritedAxis? = null
)

/** What the grid around this component has handed down to it. */
internal var Component.inheritedTracks: InheritedTracks?
  get() = (this as? JComponent)?.getClientProperty(INHERITED_TRACKS) as? InheritedTracks
  set(value) {
    (this as? JComponent)?.putClientProperty(INHERITED_TRACKS, value)
  }

package com.avi12.intellijsvelte.ui.style.motion.scroll

import com.avi12.intellijsvelte.ui.UiNode
import java.awt.event.ComponentAdapter
import java.awt.event.ComponentEvent
import javax.swing.JComponent
import javax.swing.JViewport
import javax.swing.event.ChangeListener

/**
 * The timelines the animations of [node] ask for, found among the scrollers around it. It listens to each while it is
 * in use, and calls [onMoved] when one scrolls, or changes its size; so a scroll timeline costs nothing between.
 */
internal class NodeTimelines(
  private val node: UiNode,
  private val onMoved: () -> Unit
) : Timelines {
  private val found = HashMap<TimelineSource, LiveTimeline>()
  private val triggers = HashMap<String, Pair<TimelineTrigger, LiveTimeline>>()
  private val ports = LinkedHashSet<JViewport>()
  private val subjects = LinkedHashSet<JComponent>()
  private val scrolling = ChangeListener { onMoved() }
  private val moving =
    object : ComponentAdapter() {
      override fun componentMoved(event: ComponentEvent) = onMoved()

      override fun componentResized(event: ComponentEvent) = onMoved()
    }

  /** Lets go of every scroller; the next question finds them anew. */
  fun release() {
    ports.forEach { it.removeChangeListener(scrolling) }
    subjects.forEach { it.removeComponentListener(moving) }
    ports.clear()
    subjects.clear()
    found.clear()
    triggers.clear()
  }

  override fun geometryOf(source: TimelineSource): ScrollGeometry? {
    val known = found[source] ?: find(node, source)?.also { found[source] = it }
    return known?.geometry()
  }

  override fun isTriggerOn(
    name: String,
    isAlreadyOn: Boolean
  ): Boolean? {
    val (trigger, timeline) = triggers[name] ?: triggerNamed(name)?.also { triggers[name] = it } ?: return null
    return trigger.isOnAt(timeline.geometry() ?: return null, isAlreadyOn)
  }

  private fun find(
    owner: UiNode,
    source: TimelineSource
  ): LiveTimeline? {
    val timeline =
      when (source) {
        is TimelineSource.Named -> {
          giverOf(owner, { it.timeline(source.name) }, { it.isSharing(source.name) })
            ?.let { (giver, named) -> LiveTimeline.of(giver, named) }
        }

        else -> {
          LiveTimeline.of(owner, source)
        }
      }
    return timeline?.also(::listen)
  }

  private fun triggerNamed(name: String): Pair<TimelineTrigger, LiveTimeline>? {
    val (giver, trigger) = giverOf(node, { it.trigger(name) }, { it.isSharingTrigger(name) }) ?: return null
    return find(giver, trigger.source)?.let { trigger to it }
  }

  // The nearest element, up from [from], that gives a name, or shares one that something in it gives
  private fun <T : Any> giverOf(
    from: UiNode,
    read: (NamedTimelines) -> T?,
    isSharing: (NamedTimelines) -> Boolean
  ): Pair<UiNode, T>? {
    fun givenBy(node: UiNode) =
      node.motion
        ?.named
        ?.let(read)
        ?.let { node to it }
    for (above in generateSequence(from) { it.parent }) {
      givenBy(above)?.let { return it }
      val isShared = above.motion?.named?.let(isSharing) == true
      if (isShared) {
        return inside(above).mapNotNull(::givenBy).singleOrNull()
      }
    }
    return null
  }

  private fun inside(node: UiNode): Sequence<UiNode> =
    node.children.asSequence().flatMap { sequenceOf(it) + inside(it) }

  private fun listen(timeline: LiveTimeline) {
    val isNewPort = ports.add(timeline.port)
    if (isNewPort) {
      timeline.port.addChangeListener(scrolling)
    }
    val subject = timeline.subject ?: return
    val isNewSubject = subjects.add(subject)
    if (isNewSubject) {
      subject.addComponentListener(moving)
    }
  }
}

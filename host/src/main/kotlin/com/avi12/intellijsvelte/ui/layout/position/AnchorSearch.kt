package com.avi12.intellijsvelte.ui.layout.position

import com.avi12.intellijsvelte.ui.layout.position.surface.Seat
import com.avi12.intellijsvelte.ui.layout.position.surface.SurfacePanel
import com.avi12.intellijsvelte.ui.style.position.AnchorNames
import com.avi12.intellijsvelte.ui.style.position.DefaultAnchor
import java.awt.Component
import java.awt.Container
import java.awt.Rectangle
import javax.swing.JComponent
import javax.swing.SwingUtilities

private const val ANCHOR_NAMES = "intellij-svelte.anchorNames"
private const val IMPLICIT_ANCHOR = "intellij-svelte.implicitAnchor"

/** What the stylesheets call this component for others to be placed by it. */
internal var JComponent.anchorNames: AnchorNames?
  get() = getClientProperty(ANCHOR_NAMES) as? AnchorNames
  set(value) = putClientProperty(ANCHOR_NAMES, value?.takeUnless { it.isEmpty })

/** The element this one belongs to, which `position-anchor: auto` means: the panel its `::before` is in. */
internal var JComponent.implicitAnchor: JComponent?
  get() = getClientProperty(IMPLICIT_ANCHOR) as? JComponent
  set(value) = putClientProperty(IMPLICIT_ANCHOR, value)

/** This component and what it is in by the app's markup, wherever each is shown. */
internal fun Component.upInMarkup(): Sequence<Component> = generateSequence(this) { (Seat.of(it) ?: it).parent }

/** Finds the element a positioned one names, among those of its surface. */
internal class AnchorSearch(
  private val seeker: Component,
  private val default: DefaultAnchor
) {
  private val found = HashMap<String?, Component?>()

  /** Every element the positioned one was placed by so far. */
  val used: List<Component>
    get() = found.values.filterNotNull().distinct()

  /** The anchor called [name], or the default one for null. */
  fun find(name: String?): Component? =
    found.getOrPut(name) {
      when {
        name != null -> named(name)
        default is DefaultAnchor.Named -> named(default.name)
        default is DefaultAnchor.Implicit -> (seeker as? JComponent)?.implicitAnchor
        else -> null
      }
    }

  // As on the web the last one of the markup that the seeker may use
  private fun named(name: String): Component? {
    val root = seeker.upInMarkup().last()
    val candidates = mutableListOf<Component>()
    collect(root, name, candidates)
    return candidates.lastOrNull { isInScope(it, name) }
  }

  private fun collect(
    component: Component,
    name: String,
    into: MutableList<Component>
  ) {
    val isSeeker = component === seeker
    if (isSeeker) {
      return
    }
    val isNamed = (component as? JComponent)?.anchorNames?.names?.contains(name) == true
    if (isNamed) {
      into += component
    }
    val children = (component as? SurfacePanel)?.inMarkup() ?: (component as? Container)?.components.orEmpty().toList()
    for (child in children) {
      collect((child as? Seat)?.element ?: child, name, into)
    }
  }

  // A name kept to one element is found only from inside it
  private fun isInScope(
    anchor: Component,
    name: String
  ): Boolean {
    val scope =
      anchor
        .upInMarkup()
        .firstOrNull { (it as? JComponent)?.anchorNames?.scopes(name) == true } ?: return true
    return seeker.upInMarkup().any { it === scope }
  }
}

/** Where this component is in [space], another one of its window. */
internal fun Component.boundsIn(space: Component): Rectangle =
  parent?.let { SwingUtilities.convertRectangle(it, bounds, space) } ?: bounds

/** What can be seen of this component from [space]: what the panels and scroll panes between them leave of it. */
internal fun Component.visibleIn(space: Component): Rectangle {
  val chain = generateSequence(this) { it.parent }.takeWhile { !SwingUtilities.isDescendingFrom(space, it) }.toList()
  val isHidden = chain.any { !it.isVisible }
  if (isHidden) {
    return Rectangle()
  }
  return chain.fold(Rectangle(size)) { visible, component ->
    val above = component.parent?.size ?: component.size
    visible.translate(component.x, component.y)
    visible.intersection(Rectangle(above)).takeUnless { it.isEmpty } ?: Rectangle()
  }
}

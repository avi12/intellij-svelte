package com.avi12.intellijsvelte.dev

import java.awt.Component
import java.awt.Container
import javax.swing.JComponent

/**
 * Asks every view under [components] that [isOwn] says is the plugin's, with all that is inside it, for its size and
 * look again. The components stay, with what is typed, selected and scrolled in them.
 */
internal fun redrawViews(
  components: List<Component>,
  isOwn: (Component) -> Boolean
) {
  for (component in components) {
    if (isOwn(component)) {
      invalidateTree(component)
      (component as? JComponent)?.revalidate()
      component.repaint()
      continue
    }
    if (component is Container) {
      redrawViews(component.components.asList(), isOwn)
    }
  }
}

// A layout keeps the sizes it asked its children for until each of them is invalid
private fun invalidateTree(component: Component) {
  if (component is Container) {
    component.components.forEach(::invalidateTree)
  }
  component.invalidate()
}

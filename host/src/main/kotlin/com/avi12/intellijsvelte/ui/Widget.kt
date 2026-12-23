package com.avi12.intellijsvelte.ui

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.ui.interaction.ItemTargets
import com.avi12.intellijsvelte.ui.ops.ChildEdit
import com.avi12.intellijsvelte.ui.style.Style
import com.intellij.openapi.project.Project
import javax.swing.JComponent

/** Applies one attribute; `JsonNull` means the attribute was removed and its default comes back. */
internal typealias AttributeSetter = (JsonValue) -> Unit

/** What a widget can tell the tree: an event happened, or something its parent lays it out by changed. */
internal class WidgetContext(
  /** The project whose app made the widget; the default one for a page of the New Project wizard. */
  val project: Project,
  val emit: (name: String, payload: JsonValue) -> Unit,
  val notifyParent: () -> Unit
)

/** One native component and the attributes it understands. Used on the UI thread only. */
internal abstract class Widget {
  abstract val component: JComponent

  /** The part the user works with, when [component] only wraps it (a list inside its scroll pane). */
  open val control: JComponent
    get() = component

  /** The rows or nodes the pointer can be on, for a list, tree or table. */
  open val items: ItemTargets?
    get() = null

  protected abstract val attributes: Map<String, AttributeSetter>

  fun setAttribute(
    name: String,
    value: JsonValue
  ): Boolean {
    val setter = attributes[name] ?: return false
    setter(value)
    return true
  }

  open fun childrenChanged(
    edits: List<ChildEdit<UiNode>>,
    children: List<UiNode>
  ) = Unit

  open fun childHintsChanged(children: List<UiNode>) = Unit

  /** The stylesheets resolved this component's own style again (a panel lays its children out by it). */
  open fun styleChanged(style: Style) = Unit

  /** Data the app addressed to this one component, outside its attributes (a message for a web view's page). */
  open fun receive(message: JsonValue) = Unit

  /** The app disposed the element: a widget that holds more than Swing components lets go of it here. */
  open fun dispose() = Unit
}

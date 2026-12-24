package com.avi12.intellijsvelte.ui.nodes

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.interaction.ControlEvents
import com.avi12.intellijsvelte.ui.interaction.Interactions
import com.avi12.intellijsvelte.ui.ops.ChildrenDiff
import com.avi12.intellijsvelte.ui.ops.Op
import com.avi12.intellijsvelte.ui.paint.HostStateReporter
import com.avi12.intellijsvelte.ui.style.Showing
import com.avi12.intellijsvelte.ui.style.StyleApplier
import com.avi12.intellijsvelte.ui.style.cursor.DisabledCursor
import com.avi12.intellijsvelte.ui.tooltips.Tooltips
import com.avi12.intellijsvelte.ui.widgets.PressForwarding
import com.avi12.intellijsvelte.ui.widgets.WidgetFactory
import com.intellij.openapi.project.Project

/** Every live node by id, and the one place where parents and children are kept in step. */
internal class NodeRegistry(
  private val project: Project,
  private val emit: (node: UiNode, name: String, payload: JsonValue) -> Unit
) {
  private val nodes = HashMap<Int, UiNode>()
  private val cellOwners = LinkedHashMap<Int, CellOwner>()
  private val stateTellers = HashMap<Int, () -> Unit>()

  operator fun get(id: Int): UiNode? = nodes[id]

  /** Every node that lives, in no order. */
  val all: Collection<UiNode> get() = nodes.values

  fun create(
    id: Int,
    tag: String
  ) {
    val context =
      WidgetContext(
        project = project,
        emit = { name, payload -> nodes[id]?.let { emit(it, name, payload) } },
        notifyParent = { nodes[id]?.let(::hintsChanged) }
      )
    val node = UiNode(id, tag, WidgetFactory.create(tag, context))
    nodes[id] = node
    node.interactions = Interactions(node.widget, context.emit)
    (node.widget as? CellOwner)?.let { cellOwners[id] = it }
    StyleApplier.applyCursor(node)
    stateTellers[id] =
      HostStateReporter.install(node.widget.control, node.component) { name, payload -> emit(node, name, payload) }
    ControlEvents.install(node.widget) { name, payload -> emit(node, name, payload) }
    PressForwarding.install(node.widget.control)
    DisabledCursor.install(node.widget.control)
  }

  /** A commit has applied: the controls drawn from the app's cells measure and paint them again. */
  fun commitApplied() = cellOwners.values.forEach(CellOwner::commitApplied)

  /** Tells the states a component is in to an app that starts to listen: a list can be scrolled before anyone scrolls. */
  fun tellStates(ops: List<Op>) =
    ops
      .filterIsInstance<Op.Listen>()
      .filter { it.event == EventName.STATE }
      .forEach { stateTellers[it.id]?.invoke() }

  fun hintsChanged(node: UiNode) {
    val parent = node.parent ?: return
    parent.widget.childHintsChanged(parent.children)
  }

  fun setChildren(
    node: UiNode,
    next: List<UiNode>
  ) {
    for (child in next) {
      val former = child.parent
      val isAdopted = former != null && former !== node
      if (isAdopted) {
        setChildren(former, former.children - child)
      }
    }
    val edits = ChildrenDiff.diff(node.children, next)
    if (edits.isEmpty()) {
      return
    }
    (node.children - next.toSet()).forEach { it.parent = null }
    next.forEach { it.parent = node }
    node.children = next
    Showing.updateAround(node)
    node.widget.childrenChanged(edits, next)
    // Swing cursors are per component, and a part the widget just adopted has none of its own yet
    StyleApplier.applyCursor(node)
    next.forEach(StyleApplier::applyCursor)
    next.forEach(Tooltips::inherit)
  }

  fun disposeAll() = nodes.keys.toList().forEach(::dispose)

  fun dispose(id: Int) {
    val node = nodes.remove(id) ?: return
    cellOwners.remove(id)
    stateTellers.remove(id)
    node.parent?.let { setChildren(it, it.children - node) }
    node.children.forEach { it.parent = null }
    node.interactions?.dispose()
    node.widget.dispose()
  }
}

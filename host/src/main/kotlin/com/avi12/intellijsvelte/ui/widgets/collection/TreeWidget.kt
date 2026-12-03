package com.avi12.intellijsvelte.ui.widgets.collection

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.CellOwner
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.ops.ChildEdit
import com.avi12.intellijsvelte.wire.Field
import com.intellij.ui.DoubleClickListener
import com.intellij.ui.components.JBScrollPane
import com.intellij.ui.treeStructure.Tree
import java.awt.event.KeyEvent
import java.awt.event.MouseEvent
import javax.swing.JComponent
import javax.swing.KeyStroke
import javax.swing.tree.DefaultMutableTreeNode
import javax.swing.tree.DefaultTreeModel
import javax.swing.tree.TreePath
import javax.swing.tree.TreeSelectionModel

/**
 * The IDE's tree: the `nodes` attribute is its structure, and each node is drawn from the cell the app keyed by the
 * node's id, or as its label when the app drew none. Selecting reports the node's id.
 */
internal class TreeWidget(
  private val context: WidgetContext
) : Widget(),
  CellOwner {
  private val cells = CellStore()
  private val frame = CellFrame()
  private val model = DefaultTreeModel(DefaultMutableTreeNode())
  private val tree = Tree(model)
  private val pane = JBScrollPane(tree)
  private val byId = HashMap<String, DefaultMutableTreeNode>()
  private val seenIds = HashSet<String>()
  private var wantedId: String? = null
  private var reportedId: String? = null
  private val defaultRowHeight = tree.rowHeight

  override val component: JComponent = pane
  override val control: JComponent
    get() = tree

  override val attributes: Map<String, AttributeSetter> =
    mapOf(
      Attribute.NODES to { rebuild(TreeSpec.parse(it)) },
      Attribute.SELECTED_ID to {
        wantedId = it.stringOrNull()
        select()
      }
    )

  init {
    tree.isRootVisible = false
    tree.showsRootHandles = true
    tree.selectionModel.selectionMode = TreeSelectionModel.SINGLE_TREE_SELECTION
    tree.cellRenderer = TreeNodeRenderer(cells, frame)
    tree.addTreeSelectionListener { report(selectedId()) }
    tree.registerKeyboardAction({ activate() }, KeyStroke.getKeyStroke(KeyEvent.VK_ENTER, 0), JComponent.WHEN_FOCUSED)
    object : DoubleClickListener() {
      override fun onDoubleClick(event: MouseEvent): Boolean {
        activate()
        return true
      }
    }.installOn(tree)
  }

  override fun childrenChanged(
    edits: List<ChildEdit<UiNode>>,
    children: List<UiNode>
  ) = adopt(children)

  override fun childHintsChanged(children: List<UiNode>) = adopt(children)

  override fun commitApplied() {
    if (cells.hasChanged()) {
      tree.rowHeight =
        when {
          cells.isEmpty -> defaultRowHeight
          else -> 0
        }
      byId.values.forEach { model.nodeChanged(it) }
    }
    tree.repaint()
  }

  private fun adopt(children: List<UiNode>) {
    cells.adopt(children)
    tree.repaint()
  }

  private fun rebuild(specs: List<TreeSpecNode>) {
    val kept = expandedIds()
    val root = DefaultMutableTreeNode()
    byId.clear()
    specs.forEach { root.add(swingNodeOf(it, byId)) }
    model.setRoot(root)
    for ((id, node) in byId) {
      val isFresh = seenIds.add(id)
      val isOpened = id in kept || (isFresh && treeSpecOf(node)?.isExpanded == true)
      if (isOpened) {
        tree.expandPath(TreePath(node.path))
      }
    }
    select()
  }

  private fun expandedIds(): Set<String> {
    val root = model.root as? DefaultMutableTreeNode ?: return emptySet()
    val opened = tree.getExpandedDescendants(TreePath(root.path)) ?: return emptySet()
    return opened.toList().mapNotNull { treeSpecOf(it.lastPathComponent)?.id }.toSet()
  }

  private fun select() {
    val node = wantedId?.let(byId::get)
    node?.let { tree.selectionPath = TreePath(it.path) } ?: tree.clearSelection()
    report(selectedId())
  }

  private fun selectedId(): String? = treeSpecOf(tree.lastSelectedPathComponent)?.id

  private fun report(id: String?) {
    val isUnchanged = id == reportedId
    if (isUnchanged) {
      return
    }
    reportedId = id
    context.emit(EventName.SELECT, idPayload(id))
  }

  private fun activate() {
    val id = selectedId() ?: return
    context.emit(EventName.ACTIVATE, idPayload(id))
  }
}

private fun idPayload(id: String?): JsonValue = jsonObject(Field.ID to id.toJson())

private fun swingNodeOf(
  spec: TreeSpecNode,
  byId: MutableMap<String, DefaultMutableTreeNode>
): DefaultMutableTreeNode {
  val node = DefaultMutableTreeNode(spec)
  byId[spec.id] = node
  spec.children.forEach { node.add(swingNodeOf(it, byId)) }
  return node
}

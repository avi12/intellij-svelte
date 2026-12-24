package com.avi12.intellijsvelte.ui.widgets.collection.tree

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.interaction.scroll.ScrollArea
import com.avi12.intellijsvelte.ui.nodes.CellOwner
import com.avi12.intellijsvelte.ui.ops.ChildEdit
import com.avi12.intellijsvelte.ui.widgets.collection.CellFrame
import com.avi12.intellijsvelte.ui.widgets.collection.CellStore
import com.avi12.intellijsvelte.ui.widgets.collection.TreeItems
import com.avi12.intellijsvelte.wire.Field
import com.intellij.ui.ClickListener
import com.intellij.ui.ClientProperty
import com.intellij.ui.DoubleClickListener
import com.intellij.ui.tree.ui.Control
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
  private val pane = ScrollArea(tree)
  private val byId = HashMap<String, DefaultMutableTreeNode>()
  private val seenIds = HashSet<String>()
  private var wantedId: String? = null
  private var isSingleClickActivated = false
  private var wantedIds: List<String> = emptyList()
  private var reported = null as String? to emptyList<String>()
  private val defaultRowHeight = tree.rowHeight

  override val component: JComponent = pane
  override val items = TreeItems(tree)
  override val control: JComponent
    get() = tree

  override val attributes: Map<String, AttributeSetter>
    get() =
      mapOf(
        Attribute.NODES to { rebuild(TreeSpec.parse(it)) },
        Attribute.SELECTED_ID to {
          wantedId = it.stringOrNull()
          select()
        },
        Attribute.MULTIPLE to {
          val isMultiple = it.booleanOrNull() == true
          tree.selectionModel.selectionMode =
            if (isMultiple) {
              TreeSelectionModel.DISCONTIGUOUS_TREE_SELECTION
            } else {
              TreeSelectionModel.SINGLE_TREE_SELECTION
            }
          select()
        },
        Attribute.IS_SINGLE_CLICK_ACTIVATED to { isSingleClickActivated = it.booleanOrNull() == true },
        Attribute.IS_LEAF_UNINDENTED to {
          val painter = UnindentedLeaves.takeIf { _ -> it.booleanOrNull() == true }
          ClientProperty.put(tree, Control.Painter.KEY, painter)
          tree.updateUI()
        },
        Attribute.SELECTED_IDS to {
          wantedIds = it.stringsOrEmpty()
          select()
        }
      )

  init {
    tree.isRootVisible = false
    tree.showsRootHandles = true
    tree.selectionModel.selectionMode = TreeSelectionModel.SINGLE_TREE_SELECTION
    tree.cellRenderer = TreeNodeRenderer(cells, frame)
    tree.addTreeSelectionListener { report() }
    tree.registerKeyboardAction(
      { selectedId()?.let(::activate) },
      KeyStroke.getKeyStroke(KeyEvent.VK_ENTER, 0),
      JComponent.WHEN_FOCUSED
    )
    object : DoubleClickListener() {
      override fun onDoubleClick(event: MouseEvent): Boolean {
        if (!isSingleClickActivated) {
          treeSpecOf(tree.pathAt(event)?.lastPathComponent)?.id?.let(::activate)
        }
        return true
      }
    }.installOn(tree)
    object : ClickListener() {
      override fun onClick(
        event: MouseEvent,
        clickCount: Int
      ) = isSingleClickActivated && clickCount == 1 && tree.pressRow(event, ::activate)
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
    val isMultiple = tree.selectionModel.selectionMode != TreeSelectionModel.SINGLE_TREE_SELECTION
    val wanted =
      if (isMultiple) {
        wantedIds
      } else {
        listOfNotNull(wantedId)
      }
    val paths = wanted.mapNotNull(byId::get).map { TreePath(it.path) }
    tree.selectionPaths = paths.toTypedArray()
    report()
  }

  private fun selectedId(): String? = treeSpecOf(tree.lastSelectedPathComponent)?.id

  private fun report() {
    val current = selectedId() to items.selectedItems().ids
    val isUnchanged = current == reported
    if (isUnchanged) {
      return
    }
    reported = current
    context.emit(EventName.SELECT, nodesPayload(current.first, current.second))
  }

  private fun activate(id: String) = context.emit(EventName.ACTIVATE, nodesPayload(id, items.selectedItems().ids))
}

private fun nodesPayload(
  id: String?,
  selected: List<String>
): JsonValue = jsonObject(Field.ID to id.toJson(), Field.SELECTED_IDS to JsonArray(selected.map { it.toJson() }))

private fun swingNodeOf(
  spec: TreeSpecNode,
  byId: MutableMap<String, DefaultMutableTreeNode>
): DefaultMutableTreeNode {
  val node = DefaultMutableTreeNode(spec)
  byId[spec.id] = node
  spec.children.forEach { node.add(swingNodeOf(it, byId)) }
  return node
}

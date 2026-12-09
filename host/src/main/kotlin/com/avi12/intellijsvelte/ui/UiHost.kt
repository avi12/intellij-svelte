package com.avi12.intellijsvelte.ui

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.surface.SurfaceRegistry
import com.avi12.intellijsvelte.ui.nodes.NodeRegistry
import com.avi12.intellijsvelte.ui.nodes.RESIZE_EVENT
import com.avi12.intellijsvelte.ui.nodes.SurfaceSizeReporter
import com.avi12.intellijsvelte.ui.ops.Commit
import com.avi12.intellijsvelte.ui.ops.Op
import com.avi12.intellijsvelte.ui.ops.OpApplier
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType

/**
 * The component tree of one project. Everything here runs on the UI thread. While a commit is being applied no
 * event leaves, so a value the app sets never comes back to it as if the user had typed it.
 */
internal class UiHost(
  private val surfaces: SurfaceRegistry,
  private val send: (type: String, data: JsonValue) -> Unit,
  log: (String) -> Unit
) {
  private val nodes = NodeRegistry(::emit)
  private val applier = OpApplier(nodes, log)
  private val sizes = SurfaceSizeReporter(::emit)
  private var isApplying = false

  /** Hands data the app addressed to one component (a message for a web view's page) to its widget. */
  fun deliver(
    id: Int,
    message: JsonValue
  ) {
    val node = nodes[id] ?: error("No component has the id $id: it was disposed, or never created")
    node.widget.receive(message)
  }

  /** The Swing component of one element, for a message that only one kind of widget answers. */
  fun component(id: Int) = nodes[id]?.component

  /** Gives the keyboard to the part of one component that takes it. */
  fun focus(id: Int) {
    val node = nodes[id] ?: error("No component has the id $id: it was disposed, or never created")
    node.widget.control.requestFocusInWindow()
  }

  /** The app that made the components is gone, and the next one numbers its own from the start. */
  fun reset() = nodes.disposeAll()

  fun apply(commit: Commit) {
    isApplying = true
    try {
      applier.apply(commit.ops)
    } finally {
      isApplying = false
    }
    nodes.commitApplied()
    watchSized(commit.ops)
    val root = commit.root ?: return
    surfaces.mountSoon(root.surface, root.id?.let(nodes::get)?.component)
  }

  // A surface's root and every container the app styles listen to `resize`: each gets its size reported.
  private fun watchSized(ops: List<Op>) {
    ops
      .filterIsInstance<Op.Listen>()
      .filter { it.event == RESIZE_EVENT }
      .forEach { listen -> nodes[listen.id]?.let(sizes::watch) }
  }

  private fun emit(
    node: UiNode,
    name: String,
    payload: JsonValue
  ) {
    val isWanted = !isApplying && name in node.listenedEvents
    if (!isWanted) {
      return
    }
    val event = jsonObject(Field.ID to node.id.toJson(), Field.NAME to name.toJson(), Field.PAYLOAD to payload)
    send(MessageType.EVENT, event)
  }
}

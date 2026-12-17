package com.avi12.intellijsvelte.ui

import com.avi12.intellijsvelte.dev.isDevelopmentRun
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.surface.SurfaceRegistry
import com.avi12.intellijsvelte.ui.interaction.ControlEvents
import com.avi12.intellijsvelte.ui.nodes.NodeRegistry
import com.avi12.intellijsvelte.ui.nodes.RESIZE_EVENT
import com.avi12.intellijsvelte.ui.nodes.SurfaceSizeReporter
import com.avi12.intellijsvelte.ui.ops.Commit
import com.avi12.intellijsvelte.ui.ops.Op
import com.avi12.intellijsvelte.ui.ops.OpApplier
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import javax.swing.Timer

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
  private var retriesLeft = 0
  private val retrying = Timer(RETRY_MILLISECONDS) { retryPending() }

  /** Hands data the app addressed to one component (a message for a web view's page) to its widget. */
  fun deliver(
    id: Int,
    message: JsonValue
  ) {
    val node = nodes[id] ?: error("No component has the id $id: it was disposed, or never created")
    ControlEvents.receive(node.widget, message)
  }

  /** The Swing component of one element, for a message that only one kind of widget answers. */
  fun component(id: Int) = nodes[id]?.component

  /** Gives the keyboard to the part of one component that takes it. */
  fun focus(id: Int) {
    val node = nodes[id] ?: error("No component has the id $id: it was disposed, or never created")
    node.widget.control.requestFocusInWindow()
  }

  /** The app that made the components is gone, and the next one numbers its own from the start. */
  fun reset() {
    retrying.stop()
    applier.forgetPending()
    nodes.disposeAll()
  }

  fun apply(commit: Commit) {
    quietly { applier.apply(commit.ops) }
    nodes.commitApplied()
    repaintTouched(commit.ops, nodes::get)
    awaitSwap()
    watchSized(commit.ops)
    val root = commit.root ?: return
    surfaces.mountSoon(root.surface, root.id?.let(nodes::get)?.component)
  }

  /** In a development run, tries what no widget took again for a while: its class may still be on the way. */
  private fun awaitSwap() {
    val shouldWait = applier.hasPending && isDevelopmentRun
    if (!shouldWait) {
      return
    }
    retriesLeft = RETRIES
    retrying.start()
  }

  private fun retryPending() {
    quietly { applier.retryPending() }
    nodes.commitApplied()
    retriesLeft--
    val isDone = !applier.hasPending || retriesLeft <= 0
    if (isDone) {
      retrying.stop()
    }
  }

  private fun quietly(change: () -> Unit) {
    isApplying = true
    try {
      change()
    } finally {
      isApplying = false
    }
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

  private companion object {
    const val RETRY_MILLISECONDS = 500

    /** Five minutes: a slow build of the host takes less. */
    const val RETRIES = 600
  }
}

// Swing repaints a component for some changes alone (a UI that is swapped, a size that changes): one whose look changed
// otherwise would show its first paint until something else, a hover, drew it again
private fun repaintTouched(
  ops: List<Op>,
  nodeOf: (Int) -> UiNode?
) {
  ops
    .mapTo(HashSet()) { it.id }
    .mapNotNull(nodeOf)
    .forEach { it.widget.component.repaint() }
}

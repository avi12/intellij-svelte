package com.avi12.intellijsvelte.ui.ops

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.access.Accessibility
import com.avi12.intellijsvelte.ui.nodes.CommonAttributes
import com.avi12.intellijsvelte.ui.nodes.NodeRegistry
import com.avi12.intellijsvelte.wire.describeFailure

/** Applies operations to the tree, in order. One that fails is logged and the rest still apply. */
internal class OpApplier(
  private val nodes: NodeRegistry,
  private val log: (String) -> Unit
) {
  private val common = CommonAttributes(nodes::hintsChanged)
  private val reportedAttributes = mutableSetOf<String>()
  private val pending = PendingAttributes()

  val hasPending: Boolean
    get() = !pending.isEmpty

  /** Offers the widgets the values none of them took, which a class swapped in since may read. */
  fun retryPending() =
    pending.retry { id, name, value ->
      val node = nodes[id]
      node == null || runCatching { take(node, name, value) }.getOrDefault(true)
    }

  fun forgetPending() = pending.clear()

  /**
   * Gives every widget its attributes and style again, as Svelte's hot update renders a swapped component with the
   * state it kept: a field a swap added to a widget or a style is filled from what the node already holds.
   */
  fun renewAll() {
    for (node in nodes.all.toList()) {
      runCatching { renew(node) }
        .onFailure { log("Could not renew ${node.tag} ${node.id}: ${describeFailure(it)}") }
    }
  }

  fun apply(ops: List<Op>) {
    for (op in ops) {
      runCatching { applyOne(op) }.onFailure { log("Could not apply $op: ${describeFailure(it)}") }
    }
  }

  private fun applyOne(op: Op) {
    when (op) {
      is Op.Create -> nodes.create(op.id, op.tag)
      is Op.Dispose -> nodes.dispose(op.id)
      is Op.SetAttribute -> onNode(op) { setAttribute(it, op.name, op.value) }
      is Op.UnsetAttribute -> onNode(op) { setAttribute(it, op.name, JsonNull) }
      is Op.SetChildren -> onNode(op) { nodes.setChildren(it, op.children.distinct().mapNotNull(nodes::get)) }
      is Op.Listen -> onNode(op) { it.listenedEvents += op.event }
      is Op.Unlisten -> onNode(op) { it.listenedEvents -= op.event }
    }
  }

  private fun onNode(
    op: Op,
    action: (UiNode) -> Unit
  ) {
    val node = nodes[op.id]
    val isUnknownNode = node == null
    if (isUnknownNode) {
      log("An operation names node ${op.id}, which does not exist: $op")
      return
    }
    action(node)
  }

  // The style is painted from the node's own, without the transition setting it again would start
  private fun renew(node: UiNode) {
    node.attributes
      .filterKeys { it != Attribute.STYLE }
      .forEach { (name, value) -> take(node, name, value) }
    common.paint(node)
  }

  private fun setAttribute(
    node: UiNode,
    name: String,
    value: JsonValue
  ) {
    val isUnset = value == JsonNull
    if (isUnset) {
      node.attributes.remove(name)
    } else {
      node.attributes[name] = value
    }
    val isKnown = take(node, name, value)
    pending.note(node.id, name, value, isKnown)
    val isFirstReport = !isKnown && reportedAttributes.add("${node.tag}.$name")
    if (isFirstReport) {
      log("Ignored the unknown attribute '$name' of <${node.tag}>")
    }
  }

  private fun take(
    node: UiNode,
    name: String,
    value: JsonValue
  ): Boolean {
    val isKnown = common.set(node, name, value) || node.widget.setAttribute(name, value)
    if (isKnown) {
      Accessibility.update(node, name, value)
    }
    return isKnown
  }
}

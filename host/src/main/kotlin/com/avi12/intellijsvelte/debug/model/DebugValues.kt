package com.avi12.intellijsvelte.debug.model

import com.avi12.intellijsvelte.debug.process.DebugChannel
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.describeFailure
import com.intellij.icons.AllIcons
import com.intellij.openapi.editor.Document
import com.intellij.openapi.editor.EditorFactory
import com.intellij.openapi.fileTypes.FileType
import com.intellij.openapi.fileTypes.PlainTextFileType
import com.intellij.openapi.project.Project
import com.intellij.xdebugger.XExpression
import com.intellij.xdebugger.XSourcePosition
import com.intellij.xdebugger.evaluation.EvaluationMode
import com.intellij.xdebugger.evaluation.XDebuggerEditorsProvider
import com.intellij.xdebugger.evaluation.XDebuggerEvaluator
import com.intellij.xdebugger.frame.XCompositeNode
import com.intellij.xdebugger.frame.XNamedValue
import com.intellij.xdebugger.frame.XValueChildrenList
import com.intellij.xdebugger.frame.XValueGroup
import com.intellij.xdebugger.frame.XValueNode
import com.intellij.xdebugger.frame.XValuePlace

/** Fills a node with the variables behind a reference of the adapter's. */
private fun DebugChannel.loadVariables(
  reference: Int,
  node: XCompositeNode
) {
  ask(MessageType.READ_DEBUG_VARIABLES, mapOf(Field.REFERENCE to reference.toJson())).whenComplete { answer, failure ->
    val hasVariables = failure == null
    if (!hasVariables) {
      node.setErrorMessage(describeFailure(failure.cause ?: failure))
      return@whenComplete
    }
    val children = XValueChildrenList()
    DebugVariable.listFrom(answer).forEach { children.add(HostValue(this, it)) }
    node.addChildren(children, true)
  }
}

internal class HostScope(
  private val channel: DebugChannel,
  private val scope: DebugScope,
  private val isOpen: Boolean
) : XValueGroup(scope.name) {
  override fun isAutoExpand(): Boolean = isOpen

  override fun computeChildren(node: XCompositeNode) = channel.loadVariables(scope.reference, node)
}

internal class HostValue(
  private val channel: DebugChannel,
  private val variable: DebugVariable
) : XNamedValue(variable.name) {
  override fun computePresentation(
    node: XValueNode,
    place: XValuePlace
  ) = node.setPresentation(AllIcons.Debugger.Value, variable.type, variable.value, variable.hasParts)

  override fun computeChildren(node: XCompositeNode) = channel.loadVariables(variable.reference, node)
}

/** Watches, "Evaluate Expression" and hovering, in the frame the user chose. */
internal class HostEvaluator(
  private val channel: DebugChannel,
  private val frameId: Int
) : XDebuggerEvaluator() {
  override fun evaluate(
    expression: String,
    callback: XEvaluationCallback,
    expressionPosition: XSourcePosition?
  ) {
    val evaluation = mapOf(Field.FRAME_ID to frameId.toJson(), Field.EXPRESSION to expression.toJson())
    channel
      .ask(MessageType.EVALUATE_IN_DEBUG_SESSION, evaluation)
      .whenComplete { answer, failure ->
        val hasValue = failure == null
        if (hasValue) {
          callback.evaluated(HostValue(channel, DebugVariable.from(answer)))
        } else {
          callback.errorOccurred(describeFailure(failure.cause ?: failure))
        }
      }
  }
}

/** The fields an expression is typed into: plain text, as the language is the adapter's. */
internal class HostEditorsProvider : XDebuggerEditorsProvider() {
  override fun getFileType(): FileType = PlainTextFileType.INSTANCE

  override fun createDocument(
    project: Project,
    expression: XExpression,
    sourcePosition: XSourcePosition?,
    mode: EvaluationMode
  ): Document = EditorFactory.getInstance().createDocument(expression.expression)
}

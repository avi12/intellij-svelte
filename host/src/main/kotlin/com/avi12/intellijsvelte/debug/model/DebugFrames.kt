package com.avi12.intellijsvelte.debug.model

import com.avi12.intellijsvelte.debug.process.DebugChannel
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.describeFailure
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.ui.ColoredTextContainer
import com.intellij.ui.SimpleTextAttributes
import com.intellij.xdebugger.XDebuggerUtil
import com.intellij.xdebugger.XSourcePosition
import com.intellij.xdebugger.evaluation.XDebuggerEvaluator
import com.intellij.xdebugger.frame.XCompositeNode
import com.intellij.xdebugger.frame.XExecutionStack
import com.intellij.xdebugger.frame.XStackFrame
import com.intellij.xdebugger.frame.XSuspendContext
import com.intellij.xdebugger.frame.XValueChildrenList

/** Where the program stopped: a stack per thread, the one that stopped first in view. */
internal class HostSuspendContext(
  channel: DebugChannel,
  stop: DebugStop
) : XSuspendContext() {
  private val stacks =
    stop.threads.map { thread ->
      val isStopped = thread.id == stop.threadId
      HostExecutionStack(channel, thread, stop.frames.takeIf { isStopped })
    }
  private val active = stacks.firstOrNull { it.threadId == stop.threadId }

  override fun getActiveExecutionStack(): XExecutionStack? = active

  override fun getExecutionStacks(): Array<XExecutionStack> = stacks.toTypedArray()
}

/** One thread: the frames of the one that stopped are known, another's are asked for when it is chosen. */
internal class HostExecutionStack(
  private val channel: DebugChannel,
  thread: DebugThread,
  private val known: List<DebugFrame>?
) : XExecutionStack(thread.name) {
  val threadId = thread.id
  private val top = known?.firstOrNull()?.let { HostStackFrame(channel, it) }

  override fun getTopFrame(): XStackFrame? = top

  override fun computeStackFrames(
    firstFrameIndex: Int,
    container: XStackFrameContainer
  ) {
    val isKnown = known != null
    if (isKnown) {
      addFrames(known, firstFrameIndex, container)
      return
    }
    channel
      .ask(MessageType.READ_DEBUG_FRAMES, mapOf(Field.THREAD_ID to threadId.toJson()))
      .whenComplete { answer, failure ->
        val hasFrames = failure == null
        if (hasFrames) {
          addFrames(DebugFrame.listFrom(answer), firstFrameIndex, container)
        } else {
          container.errorOccurred(describeFailure(failure.cause ?: failure))
        }
      }
  }

  private fun addFrames(
    frames: List<DebugFrame>,
    first: Int,
    container: XStackFrameContainer
  ) {
    // The IDE compares the first frame it is given with the top one, which must be the same object
    val shown = frames.mapIndexed { i, frame -> top?.takeIf { i == 0 } ?: HostStackFrame(channel, frame) }
    container.addStackFrames(shown.drop(first), true)
  }
}

internal class HostStackFrame(
  private val channel: DebugChannel,
  private val frame: DebugFrame
) : XStackFrame() {
  private val position by lazy(::findPosition)

  override fun getSourcePosition(): XSourcePosition? = position

  private fun findPosition(): XSourcePosition? {
    val file = frame.path?.let { LocalFileSystem.getInstance().findFileByPath(it.replace('\\', '/')) }
    return file?.let { XDebuggerUtil.getInstance().createPosition(it, frame.line, frame.column) }
  }

  override fun getEvaluator(): XDebuggerEvaluator = HostEvaluator(channel, frame.id)

  override fun customizePresentation(component: ColoredTextContainer) {
    component.append(frame.name, SimpleTextAttributes.REGULAR_ATTRIBUTES)
    val file = frame.path?.replace('\\', '/')?.substringAfterLast('/') ?: return
    component.append(" $file:${frame.line + 1}", SimpleTextAttributes.GRAYED_ATTRIBUTES)
  }

  override fun computeChildren(node: XCompositeNode) {
    val scopesOf = mapOf(Field.FRAME_ID to frame.id.toJson())
    channel.ask(MessageType.READ_DEBUG_SCOPES, scopesOf).whenComplete { answer, failure ->
      val hasScopes = failure == null
      if (!hasScopes) {
        node.setErrorMessage(describeFailure(failure.cause ?: failure))
        return@whenComplete
      }
      val groups = XValueChildrenList()
      // The first scope is the innermost, which is what a user stopped here wants to see
      DebugScope.listFrom(answer).forEachIndexed { i, scope ->
        groups.addBottomGroup(HostScope(channel, scope, isOpen = i == 0))
      }
      node.addChildren(groups, true)
    }
  }
}

package com.avi12.intellijsvelte.debug.process

import com.avi12.intellijsvelte.debug.model.DebugStop
import com.avi12.intellijsvelte.debug.model.OutputCategory
import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.application.EDT
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.xdebugger.XDebugProcess
import com.intellij.xdebugger.XDebugProcessStarter
import com.intellij.xdebugger.XDebugSession
import com.intellij.xdebugger.XDebuggerManager
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger

/** The debug sessions the app may speak of. */
@Service(Service.Level.PROJECT)
internal class DebugSessions {
  private val processes = ConcurrentHashMap<String, HostDebugProcess>()
  private val numbers = AtomicInteger()

  // The app keeps sessions across its own development runs, so a number is never used twice in a project
  fun nextId(): String = numbers.getAndIncrement().toString()

  fun add(
    sessionId: String,
    process: HostDebugProcess
  ) {
    processes[sessionId] = process
  }

  fun remove(sessionId: String) {
    processes.remove(sessionId)
  }

  fun find(sessionId: String): HostDebugProcess? = processes[sessionId]
}

/** What the app tells of the programs being debugged; news of a session the IDE already closed is dropped. */
internal fun debugHandlers(context: IdeContext): Map<String, IdeHandler> {
  fun forSession(handle: HostDebugProcess.(JsonValue) -> Unit): IdeHandler =
    { data ->
      val sessionId = data.requireString(Field.SESSION_ID)
      context.project
        .service<DebugSessions>()
        .find(sessionId)
        ?.handle(data)
      JsonNull
    }
  return mapOf(
    MessageType.DEBUG_OUTPUT to
      forSession { console.print(it.requireString(Field.TEXT), OutputCategory.from(it.requireString(Field.CATEGORY))) },
    MessageType.DEBUG_STOPPED to forSession { stopped(DebugStop.from(it)) },
    MessageType.DEBUG_CONTINUED to forSession { session.sessionResumed() },
    MessageType.DEBUG_ENDED to forSession { ended(it.requireInt(Field.EXIT_CODE)) },
    MessageType.START_CHILD_DEBUG_SESSION to { data -> startChild(context.project, data) }
  )
}

/** A session an adapter's `startDebugging` asked for: a tab of its own, debugged with its parent's configuration. */
private suspend fun startChild(
  project: Project,
  data: JsonValue
): JsonValue {
  val parentId = data.requireString(Field.PARENT_SESSION_ID)
  val parent =
    project.service<DebugSessions>().find(parentId) ?: error("the parent debug session $parentId has ended")
  val childToken = data.requireString(Field.CHILD_TOKEN)
  val starter =
    object : XDebugProcessStarter() {
      override fun start(session: XDebugSession): XDebugProcess =
        HostDebugProcess(session, parent.configuration, childToken)
    }
  withContext(Dispatchers.EDT) {
    XDebuggerManager
      .getInstance(project)
      .newSessionBuilder(starter)
      .sessionName(data.requireString(Field.NAME))
      .startSession()
  }
  return JsonNull
}

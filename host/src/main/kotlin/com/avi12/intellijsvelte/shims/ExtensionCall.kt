package com.avi12.intellijsvelte.shims

import com.avi12.intellijsvelte.bridge.session.BridgeSession
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.service
import com.intellij.openapi.diagnostic.logger
import com.intellij.openapi.progress.ProgressManager
import com.intellij.openapi.project.Project
import kotlinx.coroutines.CancellationException
import java.util.concurrent.CompletableFuture
import kotlin.coroutines.resume
import kotlin.coroutines.suspendCoroutine

private const val EDT_BOUND_MS = 50L

/**
 * How a generated extension class reaches the plugin's app: one request per call, answered under the method's
 * [Waiting]. Nothing here throws into the platform: an app that fails or is late gives the method's default answer,
 * and the first failure of each extension goes to the IDE log.
 */
internal object ExtensionCall {
  private val log = logger<ExtensionCall>()
  private val failures = ExtensionFailures(log::warn)

  /** For a method whose answer has no default: the IDE reports this as the extension's error. */
  fun unanswered(): Nothing =
    error("the plugin's app gave no answer and this method has no default; the IDE log says why")

  /** Tells the app a `void` method was called; it does not wait and no answer comes back. */
  fun tell(
    extensionId: String,
    method: String,
    arguments: List<Any?>
  ) {
    val target = ProjectChoice.of(arguments) ?: return
    val host = target.service<HostService>()
    host.ensureStarted()
    host.messenger.send(MessageType.EXTENSION_NOTIFY, marshalFor(target).payload(extensionId, method, arguments))
  }

  /** Asks the app and waits as [waiting] says; null when it gave no usable answer. */
  fun <Value : Any> ask(
    extensionId: String,
    method: String,
    arguments: List<Any?>,
    waiting: Waiting,
    kind: ValueKind<Value>
  ): Value? {
    val target = ProjectChoice.of(arguments) ?: return null
    if (waiting is Waiting.Cached) {
      return cached(extensionId, method, arguments, target, kind)
    }

    val session = target.service<BridgeSession>()
    val invocation = session.invocations.open()
    val asked = request(extensionId, method, arguments, target, invocation.id)
    val answer = invocation.await(held(asked, session.handles), limitOf(waiting), ProgressManager::checkCanceled)
    val isUnanswered = answer == null
    if (isUnanswered) {
      asked.cancel(false)
      return null
    }

    return read(extensionId, method, kind, answer)
  }

  private fun <Value : Any> read(
    extensionId: String,
    method: String,
    kind: ValueKind<Value>,
    answer: Answer
  ): Value? =
    runCatching { kind.resolve(answer) }
      .onFailure { failures.report(extensionId, method, it) }
      .getOrNull()

  /** Suspends until the app answers; null when it gave no usable answer. */
  suspend fun <Value : Any> suspending(
    extensionId: String,
    method: String,
    arguments: List<Any?>,
    kind: ValueKind<Value>
  ): Value? {
    val target = ProjectChoice.of(arguments) ?: return null
    val asked = request(extensionId, method, arguments, target)
    val answer = held(asked, target.service<BridgeSession>().handles)
    val failure = awaited(answer.handle { _, error -> error })
    val hasFailed = failure != null
    if (hasFailed) {
      reportOrRethrow(extensionId, method, failure)
      return null
    }

    return answer.getNow(null)?.let { read(extensionId, method, kind, it) }
  }

  // Written on the stdlib's suspendCoroutine because detekt, resolving only the stdlib, cannot see that the library's
  // `await` suspends; the failure comes back as a value, so nothing here throws
  private suspend fun awaited(stage: CompletableFuture<Throwable?>): Throwable? =
    suspendCoroutine { continuation -> stage.whenComplete { failure, _ -> continuation.resume(failure) } }

  private fun reportOrRethrow(
    extensionId: String,
    method: String,
    failure: Throwable
  ) {
    if (failure is CancellationException) {
      throw failure
    }

    failures.report(extensionId, method, failure)
  }

  private fun limitOf(waiting: Waiting): Long =
    when (waiting) {
      is Waiting.EdtBounded -> waiting.timeoutMs
      is Waiting.Cancellable -> boundedOnEdt(waiting.timeoutMs)
      Waiting.Cached -> 0L
    }

  private fun <Value : Any> cached(
    extensionId: String,
    method: String,
    arguments: List<Any?>,
    project: Project,
    kind: ValueKind<Value>
  ): Value? {
    val key = AnswerKey(extensionId, method, ArgumentKey.of(arguments))
    val cache = project.service<ExtensionAnswers>().cache
    val handles = project.service<BridgeSession>().handles
    cache.refresh(key) { held(request(extensionId, method, arguments, project), handles) }
    return cache.get(key)?.let { read(extensionId, method, kind, it) }
  }

  private fun request(
    extensionId: String,
    method: String,
    arguments: List<Any?>,
    project: Project,
    invocationId: Int? = null
  ): CompletableFuture<JsonValue> {
    val host = project.service<HostService>()
    host.ensureStarted()
    val data = marshalFor(project).payload(extensionId, method, arguments, invocationId)
    val answer = host.messenger.request(MessageType.EXTENSION_CALL, data)
    answer.whenComplete { _, failure -> failure?.let { failures.report(extensionId, method, it) } }
    return answer
  }
}

private fun marshalFor(project: Project) = ExtensionMarshal(project.service<BridgeSession>().handles)

private fun boundedOnEdt(timeoutMs: Long): Long {
  if (ApplicationManager.getApplication().isDispatchThread) {
    return minOf(timeoutMs, EDT_BOUND_MS)
  }

  return timeoutMs
}

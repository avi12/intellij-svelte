package com.avi12.intellijsvelte.web.downloads

import com.avi12.intellijsvelte.ide.HostSender
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.wire.web.DownloadsMessage
import com.avi12.intellijsvelte.wire.web.data.DownloadsField
import com.intellij.openapi.progress.ProgressIndicator
import com.intellij.util.io.HttpRequests
import java.io.InputStream
import java.io.OutputStream
import java.net.HttpURLConnection
import java.nio.file.Files
import java.nio.file.StandardOpenOption

private const val BUFFER_SIZE = 64 * 1024
private const val REPORT_MILLISECONDS = 250L

/** How a transfer that did not fail ended. */
private data class Outcome(
  val phase: TransferPhase,
  val received: Long
)

/**
 * One request of the IDE's HTTP client (its proxy, certificates and authentication), written into a file on the
 * thread of a background task. It says one last thing: done, failed, stopped or canceled.
 */
internal class Transfer(
  private val request: TransferRequest,
  private val send: HostSender
) {
  @Volatile private var isStopped = false

  @Volatile private var isAbandoned = false

  fun stop() {
    isStopped = true
  }

  /** Stops without a word: the app that asked is gone, and its successor numbers its transfers anew. */
  fun abandon() {
    isAbandoned = true
    stop()
  }

  fun run(indicator: ProgressIndicator) {
    val result = runCatching { fetch(indicator) }
    val last = result.fold(::endOf, ::failureEvent)
    report(last)
  }

  private fun report(event: JsonValue) {
    if (!isAbandoned) {
      send(DownloadsMessage.TRANSFER_EVENT, event)
    }
  }

  private fun endOf(outcome: Outcome): JsonValue =
    transferEvent(request.transferId, outcome.phase, DownloadsField.BYTES_RECEIVED to outcome.received.toJson())

  private fun failureEvent(failure: Throwable): JsonValue {
    val status = (failure as? HttpRequests.HttpStatusException)?.statusCode
    return status?.let { failedEvent(request.transferId, TransferFailure.HTTP, it) }
      ?: failedEvent(request.transferId, failureOf(failure), 0)
  }

  private fun fetch(indicator: ProgressIndicator): Outcome {
    if (isStopped) {
      return Outcome(TransferPhase.STOPPED, request.offset)
    }

    return builderFor(request).connect { open ->
      if (request.isPost) {
        open.write(request.body.orEmpty().toByteArray())
      }

      val connection = open.connection as HttpURLConnection
      // `HttpRequests` checks the status of a GET only
      val status = connection.responseCode
      val isRefused = status >= HttpURLConnection.HTTP_BAD_REQUEST
      if (isRefused) {
        throw HttpRequests.HttpStatusException("HTTP $status", status, request.url)
      }

      receive(connection, open.inputStream, indicator)
    }
  }

  private fun receive(
    connection: HttpURLConnection,
    input: InputStream,
    indicator: ProgressIndicator
  ): Outcome {
    val isContinued = connection.responseCode == HttpURLConnection.HTTP_PARTIAL
    val kept =
      if (isContinued) {
        request.offset
      } else {
        0
      }
    val length = connection.contentLengthLong
    report(responseEvent(request.transferId, connection, length))
    val mode =
      if (isContinued) {
        StandardOpenOption.APPEND
      } else {
        StandardOpenOption.TRUNCATE_EXISTING
      }
    val output = writing { Files.newOutputStream(request.path, StandardOpenOption.CREATE, mode) }
    val total = (kept + length).takeIf { length >= 0 }
    indicator.isIndeterminate = total == null
    return output.use { copy(input, it, kept, total, indicator) }
  }

  private fun copy(
    input: InputStream,
    output: OutputStream,
    kept: Long,
    total: Long?,
    indicator: ProgressIndicator
  ): Outcome {
    val buffer = ByteArray(BUFFER_SIZE)
    var received = kept
    var reportedAt = 0L
    var count = input.read(buffer)
    var isWanted = count >= 0
    while (isWanted) {
      writing { output.write(buffer, 0, count) }
      received += count
      val now = System.currentTimeMillis()
      val isDue = now - reportedAt >= REPORT_MILLISECONDS
      if (isDue) {
        reportedAt = now
        report(endOf(Outcome(TransferPhase.PROGRESS, received)))
        total?.takeIf { it > 0 }?.let { indicator.fraction = received.toDouble() / it }
      }

      count = input.read(buffer)
      val isHalted = isStopped || indicator.isCanceled
      isWanted = count >= 0 && !isHalted
    }

    val phase =
      when {
        indicator.isCanceled -> TransferPhase.CANCELED
        isStopped -> TransferPhase.STOPPED
        else -> TransferPhase.DONE
      }
    return Outcome(phase, received)
  }
}

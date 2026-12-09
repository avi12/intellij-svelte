package com.avi12.intellijsvelte.web.downloads

import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.data.DownloadsField
import java.io.IOException
import java.net.HttpURLConnection
import java.net.SocketTimeoutException
import java.nio.file.AccessDeniedException

/** What happened to a transfer, as `TransferPhase` of the app spells it. */
internal enum class TransferPhase(
  val wire: String
) {
  RESPONSE("response"),
  PROGRESS("progress"),
  DONE("done"),
  FAILED("failed"),
  STOPPED("stopped"),
  CANCELED("canceled")
}

/** Why a transfer failed, as `TransferFailure` of the app spells it. */
internal enum class TransferFailure(
  val wire: String
) {
  HTTP("http"),
  TIMEOUT("timeout"),
  NETWORK("network"),
  FILE("file"),
  ACCESS_DENIED("accessDenied")
}

/** Writing the file failed, told apart from reading the server. */
internal class FileWriteException(
  cause: IOException
) : IOException(cause)

internal fun failureOf(failure: Throwable): TransferFailure =
  when {
    failure is FileWriteException && failure.cause is AccessDeniedException -> TransferFailure.ACCESS_DENIED
    failure is FileWriteException -> TransferFailure.FILE
    failure is SocketTimeoutException -> TransferFailure.TIMEOUT
    else -> TransferFailure.NETWORK
  }

internal fun Long.toJson(): JsonValue = JsonNumber(toDouble())

internal fun transferEvent(
  transferId: Int,
  phase: TransferPhase,
  vararg members: Pair<String, JsonValue>
): JsonObject =
  jsonObject(
    DownloadsField.TRANSFER_ID to transferId.toJson(),
    DownloadsField.PHASE to phase.wire.toJson(),
    *members
  )

internal fun failedEvent(
  transferId: Int,
  failure: TransferFailure,
  status: Int
): JsonObject =
  transferEvent(
    transferId,
    TransferPhase.FAILED,
    Field.FAILURE to failure.wire.toJson(),
    Field.STATUS to status.toJson()
  )

internal fun responseEvent(
  transferId: Int,
  connection: HttpURLConnection,
  length: Long
): JsonObject {
  val entityTag = connection.getHeaderField("ETag")?.takeUnless { it.startsWith("W/") }
  return transferEvent(
    transferId,
    TransferPhase.RESPONSE,
    Field.STATUS to connection.responseCode.toJson(),
    DownloadsField.FINAL_URL to connection.url.toString().toJson(),
    DownloadsField.MIME to
      connection.contentType
        ?.substringBefore(';')
        ?.trim()
        .toJson(),
    DownloadsField.CONTENT_DISPOSITION to connection.getHeaderField("Content-Disposition").toJson(),
    DownloadsField.CONTENT_LENGTH to length.toJson(),
    DownloadsField.ACCEPTS_RANGES to (connection.getHeaderField("Accept-Ranges") == "bytes").toJson(),
    DownloadsField.VALIDATOR to (entityTag ?: connection.getHeaderField("Last-Modified")).toJson()
  )
}

internal fun <Result> writing(block: () -> Result): Result =
  try {
    block()
  } catch (failure: IOException) {
    throw FileWriteException(failure)
  }

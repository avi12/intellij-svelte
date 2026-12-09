package com.avi12.intellijsvelte.web.downloads

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.data.DownloadsField
import java.nio.file.Path

/** One request to write into a file, as the app asked for it. A `null` option keeps `HttpRequests`' own default. */
internal data class TransferRequest(
  val transferId: Int,
  val title: String,
  val url: String,
  val path: Path,
  val isPost: Boolean,
  val headers: List<Pair<String, String>>,
  val body: String?,
  val offset: Long,
  val connectTimeout: Int?,
  val readTimeout: Int?,
  val redirectLimit: Int?,
  val isProxyUsed: Boolean?,
  val isHttpsForced: Boolean?
) {
  companion object {
    fun from(data: JsonValue) =
      TransferRequest(
        transferId = data.requireInt(DownloadsField.TRANSFER_ID),
        title = data.requireString(Field.TITLE),
        url = data.requireString(Field.URL),
        path = Path.of(data.requireString(Field.PATH)),
        isPost = data.requireString(Field.METHOD) == "POST",
        headers =
          data.member(DownloadsField.HEADERS).itemsOrEmpty().map {
            it.requireString(Field.NAME) to it.requireString(Field.VALUE)
          },
        body = data.member(DownloadsField.BODY).stringOrNull(),
        offset = data.member(Field.OFFSET).doubleOrNull()?.toLong() ?: 0,
        connectTimeout = data.member(DownloadsField.CONNECT_TIMEOUT).intOrNull(),
        readTimeout = data.member(DownloadsField.READ_TIMEOUT).intOrNull(),
        redirectLimit = data.member(DownloadsField.REDIRECT_LIMIT).intOrNull(),
        isProxyUsed = data.member(DownloadsField.USE_PROXY).booleanOrNull(),
        isHttpsForced = data.member(DownloadsField.FORCE_HTTPS).booleanOrNull()
      )
  }
}

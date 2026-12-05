package com.avi12.intellijsvelte.webview.assets

import org.cef.callback.CefCallback
import org.cef.callback.CefResourceReadCallback
import org.cef.callback.CefResourceSkipCallback
import org.cef.handler.CefResourceHandler
import org.cef.misc.BoolRef
import org.cef.misc.IntRef
import org.cef.misc.LongRef
import org.cef.misc.StringRef
import org.cef.network.CefRequest
import org.cef.network.CefResponse
import kotlin.math.min

/** Hands one answer of the [AssetServer] to the browser, in the pieces it asks for. */
internal class AssetResourceHandler(
  private val answer: AssetResponse
) : CefResourceHandler {
  private var sent = 0

  override fun open(
    request: CefRequest?,
    handleRequest: BoolRef,
    callback: CefCallback?
  ): Boolean {
    handleRequest.set(true)
    return true
  }

  @Deprecated("CefResourceHandler still declares it; JCEF calls open instead")
  override fun processRequest(
    request: CefRequest?,
    callback: CefCallback
  ): Boolean {
    callback.Continue()
    return true
  }

  override fun getResponseHeaders(
    response: CefResponse,
    responseLength: IntRef,
    redirectUrl: StringRef?
  ) {
    response.status = answer.status
    response.mimeType = answer.mimeType
    response.setHeaderByName("Cache-Control", "no-store", true)
    responseLength.set(answer.body.size)
  }

  override fun read(
    dataOut: ByteArray,
    bytesToRead: Int,
    bytesRead: IntRef,
    callback: CefResourceReadCallback?
  ): Boolean = copy(dataOut, bytesToRead, bytesRead)

  @Deprecated("CefResourceHandler still declares it; JCEF calls read instead")
  override fun readResponse(
    dataOut: ByteArray,
    bytesToRead: Int,
    bytesRead: IntRef,
    callback: CefCallback?
  ): Boolean = copy(dataOut, bytesToRead, bytesRead)

  override fun skip(
    bytesToSkip: Long,
    bytesSkipped: LongRef,
    callback: CefResourceSkipCallback?
  ): Boolean {
    val count = min(bytesToSkip, (answer.body.size - sent).toLong())
    sent += count.toInt()
    bytesSkipped.set(count)
    return true
  }

  override fun cancel() = Unit

  private fun copy(
    dataOut: ByteArray,
    bytesToRead: Int,
    bytesRead: IntRef
  ): Boolean {
    val count = min(bytesToRead, answer.body.size - sent)
    val isExhausted = count <= 0
    if (isExhausted) {
      bytesRead.set(0)
      return false
    }
    answer.body.copyInto(dataOut, 0, sent, sent + count)
    sent += count
    bytesRead.set(count)
    return true
  }
}

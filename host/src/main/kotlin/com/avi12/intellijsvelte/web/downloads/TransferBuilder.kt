package com.avi12.intellijsvelte.web.downloads

import com.intellij.util.io.HttpRequests
import com.intellij.util.io.RequestBuilder

/** The `HttpRequests` builder of a transfer: only the options the app gave differ from the platform's defaults. */
internal fun builderFor(request: TransferRequest): RequestBuilder {
  val start =
    when {
      request.isPost -> HttpRequests.post(request.url, null)
      else -> HttpRequests.request(request.url)
    }
  return start
    .productNameAsUserAgent()
    // A compressed body would not match the ranges a resume asks for
    .gzip(false)
    .tuner { connection ->
      request.headers.forEach { (name, value) -> connection.setRequestProperty(name, value) }
      val isResumed = request.offset > 0
      if (isResumed) {
        connection.setRequestProperty("Range", "bytes=${request.offset}-")
      }
    }.also { builder ->
      request.connectTimeout?.let(builder::connectTimeout)
      request.readTimeout?.let(builder::readTimeout)
      request.redirectLimit?.let(builder::redirectLimit)
      request.isProxyUsed?.let(builder::useProxy)
      request.isHttpsForced?.let(builder::forceHttps)
    }
}

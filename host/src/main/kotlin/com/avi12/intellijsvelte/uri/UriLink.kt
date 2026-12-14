package com.avi12.intellijsvelte.uri

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import java.net.URLEncoder
import java.nio.charset.StandardCharsets

/**
 * A `jetbrains://` link as the IDE took it apart, put back together for the app's `run`: the IDE gives the command
 * the part after its name, the decoded query and the fragment.
 */
internal data class UriLink(
  val product: String,
  val command: String,
  val target: String?,
  val parameters: Map<String, String>,
  val fragment: String?
) {
  /** The link as one URL, its query encoded again as a form encodes it, with `%20` for a space. */
  val url: String
    get() {
      val path =
        target
          ?.trim('/')
          ?.takeIf { it.isNotEmpty() }
          ?.let { "/$it" }
          .orEmpty()
      val query =
        parameters.entries
          .joinToString("&") { (name, value) -> "${encode(name)}=${encode(value)}" }
          .takeIf { it.isNotEmpty() }
          ?.let { "?$it" }
          .orEmpty()
      val hash = fragment?.takeIf { it.isNotEmpty() }?.let { "#$it" }.orEmpty()
      return "$SCHEME://${product.lowercase()}/$command$path$query$hash"
    }

  fun toRequest(): JsonValue = jsonObject(Field.URL to url.toJson())

  private fun encode(text: String) = URLEncoder.encode(text, StandardCharsets.UTF_8).replace("+", "%20")

  private companion object {
    const val SCHEME = "jetbrains"
  }
}

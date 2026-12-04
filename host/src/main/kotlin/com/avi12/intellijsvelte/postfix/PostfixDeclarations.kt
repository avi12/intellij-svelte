package com.avi12.intellijsvelte.postfix

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.wire.Field

/** One template an entrypoint declares, as the build listed it. */
internal data class PostfixDeclaration(
  val key: String,
  val example: String,
  val description: String?
) {
  companion object {
    /** The templates of a provider's settings; one without a key or an example is skipped. */
    fun parseAll(settings: JsonValue): List<PostfixDeclaration> =
      settings.member(Field.TEMPLATES).itemsOrEmpty().mapNotNull { item ->
        val key = item.member(Field.KEY).stringOrNull()?.takeIf { it.isNotEmpty() } ?: return@mapNotNull null
        val example = item.member(Field.EXAMPLE).stringOrNull() ?: return@mapNotNull null
        PostfixDeclaration(key, example, item.member(Field.DESCRIPTION).stringOrNull())
      }

    fun languagesOf(settings: JsonValue): Set<String> = settings.member(Field.LANGUAGES).stringsOrEmpty().toSet()
  }
}

/** What takes the expression's place, and where in it the caret goes. */
internal data class PostfixExpansion(
  val text: String,
  val caret: Int
) {
  companion object {
    /** The app's answer to `expandPostfix`; null for no answer or a malformed one. */
    fun parse(answer: JsonValue): PostfixExpansion? {
      val raw = answer.member(Field.TEXT).stringOrNull() ?: return null
      val text = raw.replace("\r\n", "\n").replace('\r', '\n')
      val caret = answer.member(Field.CARET).intOrNull() ?: text.length
      return PostfixExpansion(text, caret.coerceIn(0, text.length))
    }
  }
}

package com.avi12.intellijsvelte.banners

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/** The colour of a banner, as `BannerStatus` of `src/protocol/areas/editor/markers/banner.ts` spells it. */
internal enum class BannerStatus(
  val wireName: String
) {
  INFO("info"),
  SUCCESS("success"),
  WARNING("warning"),
  ERROR("error"),
  PROMO("promo")
}

/** The banner of a file as the app gave it; [id] names this answer, and [actions] are the links' titles. */
internal data class Banner(
  val id: String,
  val message: String,
  val status: BannerStatus,
  val icon: JsonValue,
  val actions: List<String>,
  val isDismissible: Boolean
) {
  companion object {
    /** Reads the answer to `banner`: none or one; one with no message is dropped. */
    fun parseAll(answer: JsonValue): List<Banner> = answer.itemsOrEmpty().mapNotNull(::parse)

    private fun parse(value: JsonValue): Banner? {
      val id = value.member(Field.BANNER_ID).stringOrNull() ?: return null
      val message = value.member(Field.MESSAGE).stringOrNull()?.takeIf { it.isNotEmpty() } ?: return null
      val status = value.member(Field.STATUS).stringOrNull()
      // An index is what a click sends back, so a malformed action keeps its place
      val actions =
        value.member(Field.ACTIONS).itemsOrEmpty().map { it.member(Field.TITLE).stringOrNull().orEmpty() }
      return Banner(
        id,
        message,
        BannerStatus.entries.firstOrNull { it.wireName == status } ?: BannerStatus.INFO,
        value.member(Field.ICON),
        actions,
        value.member(Field.IS_DISMISSIBLE).booleanOrNull() == true
      )
    }
  }
}
